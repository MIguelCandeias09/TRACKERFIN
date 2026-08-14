# Dívida técnica registada

Coisas identificadas e **deliberadamente não corrigidas**, com a razão. Não é a
lista de tudo o que falta ao projeto — é a lista do que foi visto de perto,
avaliado, e adiado por uma razão concreta.

Última atualização: verificação pós-arrumação (2026-08-14).

---

## Bloqueada por hardware / firmware

### Autenticação M2M por dispositivo
**Hoje:** todas as quilhas partilham a mesma `M2M_API_KEY`
(`backend/src/middleware/apiKey.js`), e a identidade do surfista vem só do
`finUid` no corpo do pedido. Quem obtiver a chave pode publicar posições para
qualquer `finUid`.

**Mitigação atual:** o controller recusa `finUid` desconhecido e recusa quilhas
sem sessão ativa; uma sessão exige sempre um utilizador, portanto uma quilha sem
dono não consegue ingerir nada. A comparação da chave é em tempo constante.

**Alvo:** HMAC do corpo com chave por dispositivo, guardada na tabela `fins`.
Resolve ao mesmo tempo a forja de tramas LoRa (§ F5 da auditoria de segurança).

**Porque não agora:** o firmware das quilhas não está neste repositório. Qualquer
contrato inventado do lado do servidor teria de ser reescrito quando o
dispositivo for definido. **Desbloqueia quando o firmware existir.**

### `pairFin` sem prova de posse
**Hoje:** qualquer utilizador autenticado reclama uma quilha sem dono se souber
o `finUid` (`backend/src/controllers/finController.js`).

**Mitigação feita na Vaga 2:** as respostas de "não existe" e "é de outra pessoa"
foram uniformizadas (mesmo corpo, mesmo 404), o que fecha a enumeração de
`finUid` — já não dá para descobrir quais existem sondando o endpoint.

**Alvo:** código de ativação impresso na quilha, ou botão físico de
emparelhamento.

**Porque não agora:** é decisão de produto e de hardware. Um mecanismo
provisório implicaria schema novo e um fluxo de UI que seria deitado fora
quando o formato do código for decidido. **Desbloqueia quando o hardware
estiver definido.**

---

## Consequências assumidas de decisões da Vaga 2

### ~~Registo já não cria pedidos de nadador-salvador pendentes~~ — resolvido na Vaga 4
O registo deixou de criar um pedido de nadador-salvador pendente, portanto o
admin perdeu a fila de aprovações e a promoção passou a ser feita fora de banda.

**As duas pontas foram fechadas na Vaga 4:** o selector de papel saiu do
`Register.jsx` (com uma nota a explicar como se chega a nadador-salvador), e o
painel de admin ganhou os controlos de promoção/despromoção que faltavam. O
`PUT /api/admin/users/:id` com `{ "role": "lifeguard" }` já existia desde a
Vaga 2 — só não tinha interface.

---

## Consequências assumidas de decisões da Vaga 3

### Eliminação de conta e RGPD ficam bloqueados
A Vaga 3 trocou `ON DELETE CASCADE` por `RESTRICT` em `sessions.user_id`,
`sessions.fin_id` e `alerts.user_id` (migration `20260813000100`), para que
apagar uma linha de `users` deixasse de levar à frente, em silêncio, o histórico
inteiro de sessões, pontos de GPS e alertas dessa pessoa.

**Apagar um utilizador passa a ser impossível sem apagar antes as sessões dele,
e não existe hoje nenhum caminho na aplicação que o faça.** Isto bloqueia
qualquer funcionalidade futura de eliminação de conta, incluindo pedidos de
RGPD, que numa app que guarda localização de pessoas é matéria de *quando* e não
de *se*.

**Alvo:** um fluxo explícito de eliminação de conta que decida, por tipo de
dado, entre apagar, anonimizar (dissociar as sessões de um utilizador do
titular) e reter. É uma decisão de produto e jurídica antes de ser técnica —
por isso não foi inventada aqui.

**Porque não agora:** escolher a semântica errada seria pior do que não ter
nenhuma. `RESTRICT` deixa o problema visível e bloqueado; `CASCADE` deixava-o
invisível e já a acontecer.

### A migration `20260813000100` exige janela de manutenção com dados a sério
Esta migration revalida `sessions` e `alerts` por inteiro ao recriar as chaves
estrangeiras — no PostgreSQL não há `ALTER CONSTRAINT ... ON DELETE`, a única
forma é `DROP` + `ADD`, e o `ADD` valida a tabela toda sob `ACCESS EXCLUSIVE`
lock. Instantâneo com as bases atuais, mas com histórico a sério exige janela de
manutenção.

---

## Achados registados e não corrigidos (Vaga 3)

Encontrados durante a Vaga 3, fora do âmbito dela:

- **Código morto em `backend/src/utils/geofencing.js`:** `isPointInZone` está
  definida e nunca é chamada por ninguém — já era assim antes desta vaga.
  `calculateDistance` ficou órfã por consequência do D1/D2 e **foi removida**;
  a `isPointInZone` ficou por decidir se há intenção de a usar.
- **`endSession` carrega todos os pontos da sessão para contar ondas** (§ M3 da
  auditoria de base de dados). Deixou de trazer a geometria — só `speed` e
  `recorded_at` — mas continua a ser O(n) em memória. Numa sessão de duas horas
  são 7 200 linhas de duas colunas, o que é tolerável; numa sessão de um dia
  inteiro não seria.
- **`getSession` continua a devolver todos os `trackingPoints`** sem paginação
  nem simplificação de geometria (§ M3). Não foi tocado nesta vaga.
- **Erro de lint pré-existente** em `src/middleware/errorHandler.js`: o
  parâmetro `next` não é usado, mas é exigido pela assinatura de quatro
  argumentos que o Express usa para reconhecer um middleware de erro. É a regra
  de lint que está errada, não o código — falta um `argsIgnorePattern` ou um
  `eslint-disable` com a explicação.

## Infraestrutura

### Não existe configuração de deploy de produção
Não existe configuração de deploy de produção (compose próprio,
`NODE_ENV=production`, TLS).

O `docker-compose.yaml` da raiz é assumidamente de desenvolvimento: monta o
código como volume e corre `npm run dev` (`backend/Dockerfile`). O
`NODE_ENV=${NODE_ENV:-development}` está certo *para este ficheiro* — o que
falta é o outro ficheiro, o de produção, e a terminação TLS à frente da API e do
Socket.io (§ F1 da auditoria de segurança, que continua por resolver).

### O compose corrigido não chega aos contentores que já existem

*Encontrado a 2026-08-14, ao verificar a arrumação de estrutura. **Já
corrigido** — fica registado pela lição, não pelo defeito.*

O `docker-compose.yaml` restringe a base de dados ao loopback desde a Vaga 2
(§ M9 da auditoria de segurança):

```yaml
- "127.0.0.1:5432:5432"
```

O contentor que estava a correr dizia outra coisa:

```
$ docker port trackerfin_db
5432/tcp -> 0.0.0.0:5432
```

O contentor tinha sido criado a **2026-03-24**, antes da correção, e desde então
só tinha sido reiniciado. **O `docker compose up` reutiliza contentores
existentes**, portanto a correção esteve cinco meses no ficheiro sem nunca
existir na máquina — com a base de dados acessível a partir da rede local, que
era exatamente o que a correção fechava.

Não havia sinal nenhum: o ficheiro estava certo, o `git log` mostrava a correção
feita, e o contentor arrancava sem se queixar.

**A lição, que é geral e não é sobre esta linha:** uma alteração ao compose só
existe depois de `docker compose up -d --force-recreate`. Verificar com
`docker port` ou `docker inspect`, e não pelo ficheiro. É a mesma família de
erro do `node_modules` desatualizado na imagem do frontend, registado mais
abaixo: o que está declarado e o que está a correr divergem em silêncio.

**Armadilha ao recriar, se algum dia a `DB_PASSWORD` mudar:** o
`POSTGRES_PASSWORD` só é aplicado quando o PostgreSQL inicializa um `PGDATA`
vazio. Com o volume `trackerfin_app_pgdata` já inicializado, recriar o contentor
com uma password nova **não muda a password da base de dados** — o `up` corre
sem erro, a base de dados continua a aceitar só a antiga, e é o `backend` que
falha a autenticar. Rodar a password exige `ALTER USER postgres WITH PASSWORD`
dentro da base de dados, não uma linha no `.env`.

### A password da base de dados de desenvolvimento é fraca e pública

`password123`. Está no repositório público como valor por omissão em
`backend/tests/setup/testEnv.js`, e é a password real do volume de
desenvolvimento desde março.

**Não foi rodada, deliberadamente**, e não ao mesmo tempo que a correção do
binding acima: duas mudanças no mesmo passo e uma falha não se atribui a
nenhuma. Com a porta agora só no loopback, a exposição real está fechada.

**Custo conhecido de a rodar**, para quem o fizer não ser apanhado de surpresa:
o `testEnv.js` só cai no valor por omissão quando `DB_PASSWORD` não está no
ambiente, e o vitest não lê o `.env`. Rodar a password obriga a exportar
`DB_PASSWORD` antes de cada `npm test` no backend, ou a arranjar outra forma de
o carregar. É por isso que é uma mudança própria, e não um detalhe.

---

## Fora do âmbito das vagas até agora

Achados reais, atribuídos a vagas seguintes ou ainda sem dono:

- ~~**Desempenho** (Vaga 3)~~ — **feito**. O N+1 do `checkZoneViolations`, os
  índices GiST e o índice redundante em `tracking_points.recorded_at` foram
  todos resolvidos nas migrations `20260813000000`/`20260813000100` e no
  D1/D2 da Vaga 3.
- **Particionamento e retenção de `tracking_points`** (§ F9): a tabela continua
  a crescer sem limite (~720k linhas/dia a 100 sessões). Sem partições, sem
  política de retenção, sem downsampling. Foi o argumento que quase salvou o
  índice solto em `recorded_at` — quando isto for feito, revisitar essa decisão.
- **Backups** (§ F10): continuam a não existir.
- **Revogação de tokens** (§ F6): trocar a password não invalida os JWT já
  emitidos; não há logout do lado do servidor.
- **Observabilidade** (§ F9 / § F4 do backend): sem log de auditoria de eventos
  sensíveis e sem métricas — numa app de segurança, um incidente é hoje
  invisível.
- **Documentação divergente**: `docs/API.md` e `docs/ARCHITECTURE.md` descrevem
  outra aplicação (MongoDB, endpoints inexistentes). **A extensão real foi
  medida na arrumação de 2026-08-13 e é muito maior — ver a secção final.**

---

## Achados registados e não corrigidos (Vaga 4 — frontend)

### Fornecedores de mapa são serviços de demonstração
Os tiles vêm de `tile.openstreetmap.org` e, desde esta vaga, as glyphs vêm de
`demotiles.maplibre.org` (`frontend/src/config/mapConfig.js`). **Nenhum dos dois
é para produção**: a *Tile Usage Policy* da OSM proíbe uso pesado, e o
`demotiles` é assumidamente uma demo do MapLibre.

Ficam os dois declarados lado a lado no mesmo ficheiro, em constantes próprias
(`GLYPHS_URL`, `MAP_FONT`), precisamente para saírem juntos. Trocar de
fornecedor implica **verificar que o novo servidor serve o fontstack pedido** —
foi o que faltou fazer da primeira vez e o que deixou os rótulos das zonas
invisíveis durante todo o projeto (o `Open Sans Regular` que o código pedia dá
404 no `demotiles`; o `Noto Sans Regular` dá 200).

**Alvo:** MapTiler / Stadia / Protomaps self-hosted, com glyphs do mesmo
fornecedor.

### Não há endpoint de estatísticas agregadas
O `Statistics` continua a trazer 100 sessões e a agregá-las no cliente. A Vaga 4
tornou os rótulos honestos — "últimas 100 de 247 sessões" quando há truncatura,
usando o `total` que o backend já devolvia — mas **os números continuam a ser
sobre uma amostra**, não sobre o histórico.

**Alvo:** `GET /api/sessions/stats` a devolver os agregados calculados em SQL.
É trabalho de backend e ficou fora do âmbito desta vaga.

**Porque não se paginou no cliente entretanto:** acumular N páginas no load de
uma página que já agrega tudo no cliente torna a arquitetura errada mais cara
sem a tornar certa. Um rótulo honesto custa uma linha; o endpoint custa o que
custa e resolve de vez.

### Dois erros de lint pré-existentes no frontend
`npm run lint` sai com 2 erros e 3 avisos, **nenhum introduzido pela Vaga 4**:

- `src/hooks/useCountUp.js:14` e `src/components/common/NotificationToast.jsx:16`
  — `react-hooks/set-state-in-effect`. Ambos chamam `setState` no corpo de um
  efeito. Nos dois casos é sincronização com uma fonte externa (uma animação por
  `requestAnimationFrame`, uma fila de alertas vinda do socket), portanto o
  padrão não é gratuito — mas a regra do `eslint-plugin-react-hooks` v7 é nova e
  estes ficheiros são anteriores a ela.
- Três avisos de `exhaustive-deps` (`ZoneMapEditor`, `MainLayout` ×2), todos em
  efeitos deliberadamente presos a uma identidade (`activeSession?.id`,
  `user?.id`) para não reconstruírem sockets e mapas a cada render.

Não foram tocados por estarem fora do âmbito e por nenhum ser um defeito
observável. Ficam registados porque **o lint não passa**, e um lint que não passa
deixa de ser sinal ao fim de duas semanas.

### O `node_modules` da imagem Docker do frontend está desatualizado
O `trackerfin_frontend` corre com um `node_modules` de um build anterior ao
`eslint-plugin-react` ter entrado no `package.json`, portanto
`docker exec trackerfin_frontend npm run lint` falha com "couldn't find the
plugin". O mesmo se aplica ao `vitest` acrescentado nesta vaga.

**Resolve-se com `docker compose build frontend`** (o compose monta
`./frontend:/app` mas o `node_modules` é um volume anónimo da imagem). Fica
registado porque é uma armadilha silenciosa: o código no contentor está sempre
actualizado, as dependências não.

### O `MapContainer` legado foi apagado
`MapContainer.jsx` usava `mapbox://styles/...` e um token Mapbox falso
hardcoded, incompatíveis com o alias MapLibre, e não era importado por ninguém.
Foi removido com o resto do código morto (`StatsCard`, `Skeleton`,
`hooks/useAuth`, e os `Alert`/`Badge` duplicados do `SharedComponents`).

As dependências `react-hook-form` e `react-map-gl` saíram do `package.json` e do
`optimizeDeps` do `vite.config.js` ao mesmo tempo — **tirar de um sem tirar do
outro parte o `npm run dev`**, porque o Vite tenta pré-empacotar um pacote que
já não está instalado.

### Coisas vistas e deixadas como estavam

- **`getSession` continua a devolver todos os `trackingPoints`** sem paginação
  (§ M3 da auditoria de base de dados, já registado na Vaga 3). O
  `SessionRouteMap` desenha-os todos numa `LineString`, o que uma sessão longa
  aguenta; o problema é a resposta HTTP, não o mapa.
- **O `SpeedChart` faz downsampling por média de buckets** para 120 pontos.
  Está certo e ficou como estava — é uma das poucas coisas que o relatório
  elogiou com razão.
- **Contraste de `text-gray-400` sobre branco** (usado em muitas legendas) está
  provavelmente abaixo de 4.5:1. Não foi medido nesta vaga; a acessibilidade
  tratada foi a funcional (rótulos, focus trap, live regions), não a cromática.
- **As abas "Infraestrutura" e "Alertas" do painel admin** continuam
  placeholders "Em desenvolvimento". Ficaram: estão honestamente rotuladas, que
  era o problema real das ações que só faziam `console.log`.

---

## Achados registados e não corrigidos (arrumação de estrutura, 2026-08-13)

Encontrados ao arrumar a estrutura de ficheiros. A arrumação era deliberadamente
de baixo âmbito — mover, apagar o que está morto, agrupar — portanto nada disto
foi corrigido nela.

### O `.claude/launch.json` esteve num repositório público

O `.claude/launch.json` esteve versionado num repositório público com caminhos
absolutos locais e nomes de oito projetos de clientes. O `.gitignore` impede
daqui para a frente; o histórico público mantém-nos. Decidir se justifica
reescrever histórico com `git filter-repo`.

O mesmo se aplica ao `.claude/settings.local.json`, despistado ao mesmo tempo,
que continha um caminho para outro projeto (`_FOOTAR/PD_FOOTAR`).

### A documentação divergente é maior do que esta lista dizia

A entrada anterior nomeava dois ficheiros. Medido: **12 ficheiros markdown
mencionam MongoDB 59 vezes**, incluindo o `README.md`, o `docs/QUICKSTART.md` e
o `docs/DATABASE.md`, cujo título é literalmente `# Database Schema - MongoDB`.
A stack real é PostgreSQL + PostGIS + Sequelize desde o início.

Também não foi tocado, e é da mesma família: a árvore de `## Estrutura do
Projeto` do `README.md` descreve `models/` como "Mongoose schemas" e lista um
`docs/` com quatro ficheiros quando tem onze.

**Porque não se corrigiu na arrumação:** reescrever documentação é trabalho de
conteúdo, não de arrumação. Um ficheiro mudado de pasta continua a dizer a
verdade sobre o sítio onde está; um ficheiro reescrito é uma afirmação nova
sobre o sistema, e essa precisa de ser verificada contra o código, ficheiro a
ficheiro. É uma vaga própria.

### Quatro worktrees paradas em `85be021`

```
happy-cohen-1c746b         85be021 [claude/happy-cohen-1c746b]
hardcore-ptolemy-0ba20b    85be021 (detached HEAD)
vibrant-chatelet-1ea2bb    85be021 (detached HEAD)
zealous-kowalevski-562c65  85be021 (detached HEAD)
```

São a causa documentada de **três auditorias terem corrido contra a árvore
errada** (ver `docs/decisoes.md`, Vagas 2, 3 e 4): uma análise aberta numa destas
pastas parece perfeitamente saudável — os ficheiros existem, o código lê-se, os
números de linha até são plausíveis — e descreve um estado do projeto com meses.

Limpam-se com `git worktree remove`. Não foram tocadas por estarem fora do
âmbito da arrumação, que era a estrutura de ficheiros versionados, e
`.claude/worktrees/` está no `.gitignore`.
