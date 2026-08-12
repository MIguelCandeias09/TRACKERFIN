# Decisões técnicas

Registo do **porquê** das decisões que não se leem no código. As mensagens de
commit apontam para aqui em vez de carregarem o raciocínio completo — o `git
log` serve para varrer, este ficheiro para perceber.

---

## Vaga 1 — schema versionado e testes dos caminhos críticos

### Porque se abandonou o `sequelize.sync()`

O schema vivia do `sequelize.sync({ alter: true })` no arranque. Três problemas,
por ordem de gravidade:

1. **Não versionado.** Não havia histórico do schema nem forma de saber, olhando
   para o repositório, o que a base de dados tinha em determinado momento.
2. **Não reversível.** O `alter` não tem rollback. Uma alteração má só se desfaz
   à mão, em produção, com a aplicação em baixo.
3. **Não fiável com PostGIS.** Com colunas `GEOMETRY` o `alter` chega a falhar ou
   a duplicar índices, porque o Sequelize tenta inferir a intenção a partir da
   diferença entre modelo e tabela — e com tipos espaciais infere mal.

Em produção o `sync()` deixou de correr de todo, nem sequer sem `alter`, e o
arranque é **recusado** contra uma base sem migrations aplicadas. É deliberado
falhar cedo e alto: o alternativa era arrancar contra uma base vazia e só
rebentar mais tarde, na primeira query, com um erro que não diz o que fazer.

### Porque umzug e não sequelize-cli

O backend é ESM (`"type": "module"`). O `sequelize-cli` espera CommonJS e uma
configuração de credenciais própria (`config/config.json`), que seria uma
segunda fonte de verdade a divergir da `src/config/database.js`. O umzug carrega
as migrations por `import()` dinâmico e aceita a instância Sequelize já
construída, portanto há um só sítio onde as credenciais são lidas. O estado fica
na tabela `SequelizeMeta` — a mesma que o sequelize-cli usaria, o que mantém a
porta aberta para trocar de ferramenta.

### Porque a migration inicial não traz melhorias

A migration inicial é uma **fotografia fiel** do que o `sync()` produzia: mesmos
tipos, mesmos ENUM, mesmas chaves estrangeiras, e apenas os quatro índices que
já existiam. Os índices GiST em falta, os índices compostos e as constraints
novas eram tentadores de incluir logo — e teriam sido um erro.

Se a migration inicial trouxesse melhorias, deixaria de ser possível distinguir
"o que já era" de "o que mudámos", e uma regressão em produção não teria
suspeito óbvio. A fidelidade foi verificada por diff de `pg_dump --schema-only`
entre uma base criada por `sync()` e outra criada pela migration.

### Porque os testes correm contra migrations e não contra sync()

A base de dados de teste é criada do zero e recebe **as migrations**, não um
`sync()`. Custa alguns segundos por corrida e paga-se sozinho: valida em cada
`npm test` que o caminho de deploy real produz um schema utilizável. Um teste
que corresse contra `sync()` estaria a testar um schema que produção nunca vê.

O nome da base alvo tem de terminar em `_test`, com uma guarda que aborta antes
de qualquer operação destrutiva. O `globalSetup` faz `DROP DATABASE` e o
`beforeEach` faz `TRUNCATE` — um `.env` mal carregado apontado a `trackerfin`
destruiria os dados de desenvolvimento sem aviso.

### Porque há testes em `it.skip`

Alguns casos documentam comportamento **errado** que a Vaga 1 não corrigiu, com
o comportamento pretendido escrito ao lado, em `it.skip`. É deliberado: um bug
conhecido e registado num teste que não corre é infinitamente melhor do que um
bug conhecido e não escrito em lado nenhum. O `skip` é uma dívida com endereço.

---

## Vaga 2 — cadeia de falha da ingestão e segurança

### O bug do rate limit: `req.path` vs `req.baseUrl`

A isenção do endpoint M2M ao limitador geral era
`skip: (req) => req.path.startsWith('/api/m2m')`. Nunca funcionou, nem uma vez.

Dentro de `app.use('/api', middleware)` o Express **reescreve `req.path` para o
caminho relativo ao ponto de montagem** e guarda o prefixo em `req.baseUrl`.
Para um pedido a `/api/m2m/tracking`, o middleware montado em `/api` vê:

```
req.path       === '/m2m/tracking'     ← não '/api/m2m/tracking'
req.baseUrl    === '/api'
req.originalUrl === '/api/m2m/tracking'
```

A condição era portanto sempre falsa, e a ingestão ficou sujeita aos 300
pedidos/15min **por IP** do limitador geral. Como todas as quilhas de uma praia
entram pelo mesmo recetor LoRa, partilhavam o mesmo balde: com batches de 10s,
seis pedidos por minuto por quilha, bastavam três surfistas para o saturar e o
quarto apanhava 429.

A verificação passou a usar `req.originalUrl`, que é absoluto e não depende do
ponto de montagem — precisamente a propriedade que faltava à versão anterior.

### Porque o limitador da ingestão fica ATRÁS da autenticação

A chave do limitador da ingestão é o `finUid`, que vem no **corpo do pedido**.
É portanto um valor escolhido por quem faz o pedido, e isso decide onde o
middleware pode estar montado.

Montado antes do `authenticateApiKey` — como esteve —, qualquer pessoa sem
credencial nenhuma podia enviar pedidos com um `finUid` alheio e esgotar-lhe a
quota. O dispositivo verdadeiro passava a receber 429 e o rasto daquele surfista
desligava-se. Numa aplicação de segurança isto não é um incómodo de caudal: é
uma negação de serviço dirigida a uma pessoa, escolhida pelo atacante.

A regra geral: **um limitador cuja chave venha do pedido só pode correr depois
de a identidade estar verificada.** Um limitador por IP não tem este problema
porque a chave vem da ligação, não do conteúdo.

Inverter a ordem sozinho abria um segundo buraco — os pedidos com chave inválida
deixavam de ter teto nenhum, porque o limitador geral isenta este caminho.
Daí a segunda camada, por IP, com `skipSuccessfulRequests`: só conta o que
devolve ≥ 400, portanto a ingestão legítima nunca lhe toca por muito volumosa
que seja, e apanha a sondagem de `finUid` e os corpos malformados.

### De dedup por cursor para dedup por identidade

A deduplicação era um cursor monotónico: só se gravavam pontos com
`ts > lastRecordedMs`. É correto enquanto a rede entregar tudo por ordem — e a
rede aqui é LoRa com retransmissões.

Um batch atrasado era descartado **por inteiro, em silêncio, com HTTP 200**. O
recetor não tinha como saber que os pontos se perderam. E se o ponto de entrada
na zona de perigo estivesse nesse batch, o alerta nunca disparava: o cursor
tinha avançado para lá dele.

A correção dá ao ponto uma **identidade** — a sessão mais o instante do GPS —
imposta por `UNIQUE (session_id, recorded_at)`. Um batch atrasado deixa de ser
"antigo" e passa a ser simplesmente "pontos que ainda não temos".

Nota de implementação: `bulkCreate({ ignoreDuplicates: true, returning: true })`
do Sequelize **não serve para contar** o que foi inserido. Devolve sempre o array
de entrada inteiro, com `id: null` nas linhas que o Postgres saltou, e cola as
linhas do `RETURNING` a partir do índice 0 — desalinhadas. Daí o pré-filtro
explícito antes do insert, com o `ignoreDuplicates` a ficar apenas como rede de
segurança contra corridas.

### Porque o geofencing usa o antecessor cronológico

Detetar a entrada numa zona exige saber se o ponto anterior estava dentro ou
fora. Com batches ordenados, "o último ponto gravado da sessão" é esse ponto
anterior. Com batches fora de ordem, deixa de ser: um batch atrasado seria
avaliado contra uma posição que só acontece **depois** dele.

Passou a procurar-se o ponto imediatamente anterior ao início do batch
(`recorded_at < primeiro ts`). Custa a mesma query, é servida pelo índice da
constraint nova, e para batches sequenciais dá exatamente o mesmo resultado.

A alternativa considerada era reavaliar toda a janela temporal afetada. É mais
correto e bastante mais caro, e o ganho sobre o antecessor cronológico é
marginal para o padrão de tráfego real.

**Aceita-se alertar a mais.** Se a ponta do trajeto já alertou para uma zona e um
batch atrasado traz outra entrada na mesma zona, saem dois alertas. Numa
aplicação de segurança de vidas, um alerta a mais custa uma verificação ao
nadador-salvador; um alerta a menos custa outra coisa. E um alerta atrasado dois
minutos vale incomparavelmente mais do que um alerta que não existe.

### Segurança: o papel não pode vir do pedido

O registo aceitava `role` do corpo — bastava enviar `"role":"lifeguard"`. O
impacto real era menor do que parece, porque a conta nascia com `isApproved:
false` e a rota de nadador-salvador exige aprovação; mas é uma escalada latente,
e o sítio errado para a confiança estar depositada.

O papel passa a ser sempre `'user'`. A promoção faz-se por
`PUT /api/admin/users/:id`, restrita a `'user'` e `'lifeguard'` — `'admin'` fica
deliberadamente fora, e só se atribui pelo seed ou na base de dados.

Consequência assumida: o frontend continua a oferecer "nadador-salvador" no
registo e a prometer uma aprovação que já não acontece. Está registado em
`DIVIDA_TECNICA.md`.

### Sobre a auditoria de segurança

Cinco achados do relatório de segurança (F2, F7, F8, M4 e a nota de timing do
M2) foram verificados contra o código e **não existiam** — o relatório tinha
sido corrido contra uma worktree desatualizada. O relatório leva um aviso no
topo em vez de ser apagado: o erro de método vale mais registado do que
escondido, e uma auditoria deve sempre declarar contra que árvore foi corrida.

---

## Vaga 3 — integridade de dados e desempenho

### Três achados da auditoria que já não se aplicavam

Esta vaga começou por medir em vez de acreditar, e três coisas do relatório da
Fase 1 caíram por terra. Ficam aqui porque o padrão importa mais do que os casos.

**O índice composto que faltava já existia.** O § F2 pedia
`(session_id, recorded_at)` em `tracking_points`. A constraint UNIQUE da Vaga 2
já o criava por baixo, e o `EXPLAIN` contra 600 mil linhas mostra as três
queries quentes dessa tabela a usá-lo (`Index Scan Backward`, `Index Only Scan`
com `Heap Fetches: 0`). Não havia nada a fazer.

**O `ON DELETE` já era explícito.** O § M4 dizia que as associações não o
definiam e que o comportamento ficava ao critério do Sequelize. É verdade em
`models/index.js` — e irrelevante, porque a migration inicial gravou `ON DELETE`
explícito nas nove chaves estrangeiras. Em particular, `tracking_points` e
`alerts` face a `sessions` **já eram CASCADE**, que era exatamente o que se
queria. A parte da Vaga 3 com mais potencial de perda de dados era, afinal, um
não-problema.

**Os índices GiST não dão ganho nenhum hoje.** Foram criados, mas o `EXPLAIN`
não melhora e não era suposto melhorar: o geofencing resolve a zona pela chave
estrangeira da sessão e testa `ST_Contains` sobre **uma** linha. Entram como
fundação para quando a tabela de zonas crescer ou quando se quiser pesquisar por
proximidade — não como otimização do caminho atual.

A lição de método é a mesma que a Vaga 2 registou sobre a auditoria de
segurança, e agora com outra origem: um relatório escrito a partir do código
**assume** o estado da base de dados. Duas das três coisas acima só se veem com
`\di` e `EXPLAIN` contra dados a sério. Uma auditoria de base de dados que não
abre a base de dados está a adivinhar.

### Porque saíram dois índices de `tracking_points`

`tracking_points_session_id` é prefixo estrito do composto que a constraint
UNIQUE cria: não serve nenhuma query que o mais largo não sirva.
`tracking_points_recorded_at` não serve query nenhuma — nada nesta aplicação
filtra pontos só por tempo global, é sempre no contexto de uma sessão.

Manter um índice inútil não é neutro. Esta é a tabela mais quente do sistema,
uma linha por segundo por surfista, e cada índice é uma escrita a mais em cada
INSERT. Foram largados.

O argumento para manter o de `recorded_at` era uma futura purga por tempo
(§ F9, retenção). Mas essa purga far-se-á com particionamento por
`RANGE (recorded_at)`, que traz os seus próprios índices — e se um dia for
preciso, volta na migration que precisar dele. Pelo mesmo raciocínio não se
criaram índices soltos em `sessions.fin_id` nem em `alerts.session_id`, apesar
de a auditoria os listar: ficam cobertos como prefixo esquerdo dos compostos.

### A corrida das sessões ativas, e porque a constraint tem de ser parcial

O `startSession` fazia *check-then-create*: verificava se havia sessão ativa e
só depois criava. Entre a leitura de um pedido e a escrita do outro cabe um
pedido inteiro, e o teste reproduz a corrida de forma determinística — dois
pedidos simultâneos devolviam **201 e 201**.

O estrago não é uma linha a mais. A ingestão faz
`Session.findOne({ finId, status: 'active' })` e passa a escrever numa das duas,
arbitrariamente; a outra nunca recebe pontos e nunca fecha. O surfista tem meia
sessão gravada e não há erro em lado nenhum.

A invariante passou para a base de dados, que é o único sítio onde pode ser
imposta sem serializar pedidos. O índice é **parcial**
(`WHERE status = 'active'`) porque a restrição é sobre o presente: uma quilha
tem centenas de sessões terminadas ao longo da vida e todas são legítimas. O que
não pode ter é duas ativas ao mesmo tempo.

A verificação prévia no controller **ficou**. Não garante nada, mas dá a
mensagem útil no caso normal, que é o sequencial. A constraint apanha o resto, e
o `catch` traduz a violação no mesmo 409 com a mesma mensagem — distinguindo-a
de qualquer outra violação de unicidade, para não responder "já existe uma
sessão ativa" a um erro que é outra coisa.

### `RESTRICT` em vez de `CASCADE`: falhar alto em vez de apagar em silêncio

Quatro chaves estrangeiras apagavam histórico de pessoas.

A pior era `alerts.safe_zone_id`, e não era teórica: o `deleteZone` é um
endpoint que a aplicação executa hoje, e apagar uma zona de perigo apagava o
registo de **toda a gente que alguma vez lá entrou**. Numa aplicação cujo
propósito é a segurança de pessoas na água, isso é destruir o registo de
incidentes porque alguém arrumou o mapa. Passou a `SET NULL`: o alerta perde a
referência à zona, não perde o facto de ter havido uma entrada.

As outras três (`sessions.user_id`, `sessions.fin_id`, `alerts.user_id`) são
`NOT NULL`, portanto `SET NULL` estava fora de questão — ou `CASCADE` ou
`RESTRICT`. Com `CASCADE`, um `DELETE` numa única linha de `users` levava à
frente as sessões e, com elas, todos os `tracking_points` e `alerts`: centenas
de milhares de linhas, sem aviso e sem rasto.

Escolheu-se `RESTRICT` sabendo o que custa, e o custo está registado em
`DIVIDA_TECNICA.md`: apagar um utilizador passa a ser impossível sem tratar
antes o histórico dele, e não existe hoje código que o faça. Prefere-se um
`DELETE` que falha alto a um `DELETE` que apaga o histórico de segurança de uma
pessoa sem ninguém dar por isso.

As associações em `models/index.js` passaram a declarar `onDelete` não por
simetria estética: em desenvolvimento o `sequelize.sync({ alter })` recria as
chaves estrangeiras a partir delas a cada arranque, e sem isso reverteria a
migration em silêncio.

### `use_spheroid => false`: escolher a continuidade em vez da exatidão

O `endSession` somava a distância com uma query PostGIS por cada par de pontos
consecutivos — 7 200 idas à base de dados numa sessão de duas horas, medidas em
**7 602 ms**. Passou a uma query agregada: **9 ms**.

O detalhe que interessa é o `use_spheroid => false`. O `ST_Length` sobre
`geography` mede por omissão no esferoide WGS84; o `ST_DistanceSphere` que se
usava media numa esfera. A diferença é de 0,0026 % — 0,82 m numa sessão de
32 km. É pequena, mas é **sistemática**, e criaria uma descontinuidade entre as
sessões gravadas antes e depois da mudança.

Escolheu-se a esfera. Com ela o valor novo bate certo com o antigo até à vírgula
flutuante (delta de 2e-7 m em 95 km), e a "exatidão" que se perde não significa
nada ao lado do erro de um GPS de consumo, que é de metros por ponto. Quando a
alternativa é um histórico onde a mesma distância vale duas coisas conforme a
data, a continuidade vale mais.

### O bug que a substituição destapou: `speed = 0` não é velocidade desconhecida

O cálculo antigo acumulava as velocidades **dentro** do loop das distâncias:

```js
for (let i = 1; i < points.length; i++) { ...  if (curr.speed) { ... } }
```

Duas coisas erradas de uma vez. O loop começa em `i = 1` porque uma distância
precisa de dois pontos — mas uma velocidade não, e o primeiro ponto nunca era
contado (se o pico da sessão calhasse aí, desaparecia do resumo). E
`if (curr.speed)` é falso para `speed === 0`, portanto os pontos parados eram
tratados como leitura em falta.

O segundo é o que interessa, e não é um erro técnico — é um erro sobre o
domínio. `NULL` significa "não sabemos"; `0` significa "parado". São coisas
diferentes, e num tracker de surf **estar parado à espera de uma onda é o estado
mais comum de todos**. Descartá-lo da média inflacionava sistematicamente a
velocidade média de toda a gente, em 4 a 5 % nas sessões medidas.

Corrigiu-se em vez de se replicar. A semântica passa a ser a do SQL, que aqui é
a correta: `avg`/`max` ignoram `NULL` e incluem `0`. As tabelas estavam vazias,
portanto não havia histórico para ficar inconsistente — foi o momento mais
barato que este bug alguma vez teria.

### Transações: o que fica dentro, e porque o socket fica fora

A ingestão escrevia pontos, alertas e metadados da quilha em três passos soltos.
O caso mau é concreto: os pontos que atravessam a zona de perigo ficam gravados,
o alerta que os acompanha não, e ninguém é avisado — mas o rasto no mapa mostra
o surfista lá dentro, como se estivesse tudo bem.

Ficam **dentro** da transação só as escritas. As leituras (dedup, antecessor
cronológico, geofencing) já aconteceram antes e ficam fora de propósito: uma
transação aberta segura uma ligação de um pool de 10, e este é o endpoint mais
chamado do sistema.

O socket ficou **depois do commit**. Emitir de dentro da transação seria
anunciar posições que ainda podem não ser gravadas: o frontend desenharia um
trajeto que a base de dados nunca teve, e um nadador-salvador podia ser mandado
a um sítio por causa de um alerta desfeito no rollback. Um evento tardio é
recuperável; um evento falso não é.

O teste não verifica a ordem lendo o código — verifica-a pelo efeito. No
instante de cada `emit`, conta os pontos a partir de **outra ligação do pool**;
se o `emit` corresse dentro da transação, essa contagem daria zero.

### Porque o `endSession` não levou transação nenhuma

O `endSession` gravava métricas num `update` e meteorologia noutro, com duas
chamadas HTTP ao IPMA pelo meio. A correção óbvia — envolver os dois numa
transação — seria pior do que o problema: a transação passaria a atravessar as
chamadas ao IPMA, segurando uma ligação do pool durante uma dependência externa
que não controlamos.

Buscou-se a meteorologia primeiro e escreve-se uma vez. Um único `UPDATE` é
atómico por definição, e não é preciso transação nenhuma para o garantir. A
melhor transação é a que não é precisa.

Isto obrigou a pôr um timeout no `fetch` ao IPMA, que o Node não tem por
omissão. O bloqueio já existia — com a ordem antiga, um IPMA pendurado também
prendia a resposta HTTP para sempre (o teste esgota os 20 s contra o código
antigo) — mas com a ordem nova passaria também a impedir a sessão de fechar,
deixando a quilha presa sem poder abrir outra. É um acrescento para lá da letra
do enunciado da vaga, feito por ser condição para a reordenação ser segura.
