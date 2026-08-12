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
