# Auditoria Técnica — FASE 1: Base de Dados (PostgreSQL + PostGIS)

**Projeto:** TrackerFin — quilha de surf inteligente
**Data:** 2026-08-11
**Âmbito:** Camada de dados (schema, índices, geoespacial/time-series, migrations, integridade/concorrência, operacional)
**Regra desta fase:** análise apenas — nenhum código foi alterado.

> Nota de método: analisei o código do diretório principal `TRACKERFIN_APP/` (atualizado até Jul/Ago 2026), não a *worktree* `friendly-mahavira-daa6bf` (estagnada em Maio). Sempre que aponto um achado cito ficheiro e linha. Onde não tenho certeza absoluta (ex.: estado real da BD em execução vs. o que o código declara), digo-o explicitamente.

---

## 0. Mapa da camada de dados (o que existe, como comunica)

**Stack de dados**
- **PostgreSQL 15 + PostGIS 3.3** via container `postgis/postgis:15-3.3` ([docker-compose.yaml:4](../docker-compose.yaml)).
- **ORM:** Sequelize 6 com driver `pg` ([backend/package.json](../backend/package.json), [backend/src/config/database.js:1](../backend/src/config/database.js)).
- **Criação do schema:** feita em runtime por `sequelize.sync({ alter })` no arranque ([backend/src/config/database.js:34-37](../backend/src/config/database.js)). **Não há migrations.**
- **Bootstrap SQL:** [backend/db/init.sql](../backend/db/init.sql) só executa `CREATE EXTENSION IF NOT EXISTS postgis`. Mais nada.
- **Ingestão de dados:** endpoint M2M em batch ([backend/src/controllers/trackingController.js](../backend/src/controllers/trackingController.js)), autenticado por API key.
- **Geoespacial:** SQL cru com `ST_Contains` / `ST_DistanceSphere` ([backend/src/utils/geofencing.js](../backend/src/utils/geofencing.js)).

**Modelo (6 tabelas)**
| Tabela | Ficheiro | Papel | Colunas PostGIS |
|---|---|---|---|
| `users` | [User.js](../backend/src/models/User.js) | contas (user/lifeguard/admin) | — |
| `fins` | [Fin.js](../backend/src/models/Fin.js) | quilhas físicas (finUid hardware) | — |
| `sessions` | [Session.js](../backend/src/models/Session.js) | sessão de surf + métricas agregadas + meteo | `startLocation` POINT 4326 |
| `tracking_points` | [TrackingPoint.js](../backend/src/models/TrackingPoint.js) | série temporal GPS (1 linha/ponto) | `location` POINT 4326 |
| `safe_zones` | [SafeZone.js](../backend/src/models/SafeZone.js) | zonas de perigo (polígonos) | `geometry` POLYGON 4326 |
| `alerts` | [Alert.js](../backend/src/models/Alert.js) | alertas (zona, bateria, sos…) | `location` POINT 4326 |

**Relações** ([backend/src/models/index.js](../backend/src/models/index.js)): User 1—N Fin/Session/SafeZone/Alert; Fin 1—N Session; SafeZone 1—N Session/Alert; Session 1—N TrackingPoint/Alert. As associações **não definem `onDelete`/`onUpdate`**.

**Avaliação geral:** o desenho relacional é razoável e apropriado (PostGIS é a escolha certa para geofencing por polígono; `tracking_points` como tabela separada com PK `BIGINT` é acertado). O problema **não é o desenho das tabelas — é tudo à volta**: praticamente não há índices onde interessa, não há migrations, não há transações, não há particionamento/retenção para o que é essencialmente *time-series*, e não há backups. A documentação da BD descreve outra base de dados (MongoDB).

---

## O QUE FALTA
*(não existe e devia existir)*

### F1 — Índices espaciais GiST: **inexistentes** — `Crítico`
Nenhum dos 4 campos geométricos declara índice GiST:
- `sessions.start_location` ([Session.js:34](../backend/src/models/Session.js))
- `tracking_points.location` ([TrackingPoint.js:14](../backend/src/models/TrackingPoint.js))
- `safe_zones.geometry` ([SafeZone.js:22](../backend/src/models/SafeZone.js))
- `alerts.location` ([Alert.js:28](../backend/src/models/Alert.js))

`sequelize.sync()` **não cria índices espaciais automaticamente** — só cria os que forem declarados no array `indexes`, e nenhum modelo declara um GiST. Consequência: qualquer `ST_Contains`/`ST_DWithin` faz *sequential scan* + teste geométrico linha-a-linha.

> Ressalva honesta: hoje o impacto direto é atenuado porque `checkZoneViolations` filtra primeiro por `sessions.id` → uma única zona ([geofencing.js:28-45](../backend/src/utils/geofencing.js)), pelo que o `ST_Contains` corre sobre 1 linha. Mas isto é uma fundação em falta: assim que a tabela de zonas crescer, ou que se queira "que sessões passaram por este polígono", ou pesquisa por proximidade, a ausência do GiST torna-se um travão duro.

**Prioridade Crítica** porque é infraestrutura base de uma app geoespacial e o custo de a introduzir é mínimo.
**Recomendação:** declarar índice GiST pelo menos em `safe_zones.geometry` e `tracking_points.location`, ex. no modelo `indexes: [{ fields: ['geometry'], using: 'GIST' }]` (ou `CREATE INDEX ... USING GIST` numa migration). Confirmar depois com `\di+` / `EXPLAIN` que o índice é usado.

### F2 — Índice composto para as queries de série temporal mais quentes: **em falta** — `Crítico`
`tracking_points` tem índices **separados** em `session_id` e em `recorded_at` ([TrackingPoint.js:36-39](../backend/src/models/TrackingPoint.js)), mas **falta o composto `(session_id, recorded_at DESC)`**, que é exatamente o padrão das 3 queries mais frequentes:
- "último ponto gravado da sessão" — corre **a cada batch de GPS de cada quilha** ([trackingController.js:49-52](../backend/src/controllers/trackingController.js)).
- ordenação dos pontos em `getSession` ([sessionController.js:245](../backend/src/controllers/sessionController.js)).
- última posição de cada sessão ativa no painel do nadador-salvador ([lifeguardController.js:39-43](../backend/src/controllers/lifeguardController.js)).

Com só `(session_id)`, o `ORDER BY recorded_at DESC LIMIT 1` obriga a ler todas as linhas da sessão e ordenar. Numa sessão de 2h a ~1 ponto/s são ~7200 linhas lidas para obter 1 — repetido a cada batch.
**Recomendação:** `CREATE INDEX ON tracking_points (session_id, recorded_at DESC)`. Torna as três queries em *index scan* O(log n). O índice solto em `recorded_at` isolado é pouco útil e pode ser removido (ver M5).

### F3 — Tabela `sessions` **sem qualquer índice** — `Crítico`
[Session.js](../backend/src/models/Session.js) não declara `indexes`, logo só existe o índice da PK. Mas a ingestão faz, **por cada batch de cada quilha**:
```js
Session.findOne({ where: { finId: fin.id, status: 'active' } })  // trackingController.js:33
```
→ *seq scan* em `sessions` no caminho mais quente do sistema. O mesmo padrão em `getMySessions` (filtro `user_id`, [sessionController.js:184](../backend/src/controllers/sessionController.js)), `lifeguard`/`admin` (filtro `status='active'`, [lifeguardController.js:17](../backend/src/controllers/lifeguardController.js), [adminController.js:11](../backend/src/controllers/adminController.js)).
**Recomendação:** índices em `(fin_id, status)`, `(user_id)`, e `(status)` (ou parcial `WHERE status='active'`).

### F4 — Índices em chaves estrangeiras: **quase todos ausentes** — `Alto`
O PostgreSQL **não** cria índice automaticamente em colunas FK (só em PK e UNIQUE). Sequelize cria a *constraint* mas não o índice. Ficam sem índice: `fins.user_id`, `sessions.user_id`, `sessions.fin_id`, `sessions.safe_zone_id`, `alerts.session_id`, `alerts.user_id`, `alerts.safe_zone_id`, `safe_zones.user_id`. O único FK indexado é `tracking_points.session_id` ([TrackingPoint.js:37](../backend/src/models/TrackingPoint.js)).
Impacto: JOINs (ex.: `getOverview`, `getAllFins`, `getAllZones`) e os `DELETE`/`destroy` em cascata fazem *seq scan*; além disso um `DELETE` numa tabela-pai faz *scan* da tabela-filha para validar a FK.
**Recomendação:** indexar todas as colunas FK usadas em filtros/joins (várias coincidem com F2/F3).

### F5 — `alerts` sem índices — `Alto`
A verificação de *cooldown* de bateria corre **por batch**:
```js
Alert.findOne({ where: { sessionId, type:'low_battery', createdAt:{ [Op.gte]: ... } } })  // trackingController.js:141-147
```
Sem índice → *seq scan* de `alerts` a cada envio com bateria fraca. Também `createdAt >= today` no lifeguard/admin.
**Recomendação:** `(session_id, type, created_at)` e `(created_at)`.

### F6 — Sistema de migrations: **inexistente** — `Crítico`
Não há `sequelize-cli`, pasta `migrations/`, nem `.sequelizerc` (confirmado: [package.json](../backend/package.json) só tem `seed:admin`; não existe diretório de migrations). O schema é materializado por `sync({ alter })` só em desenvolvimento ([database.js:34-37](../backend/src/config/database.js)).

Contradição concreta: [.env.example:19](../.env.example) diz *"Desliga o ALTER TABLE automático… usa migrations em prod"* e [.env.example:13-14](../.env.example) documenta `DB_SYNC_ALTER=false` em produção — **mas migrations não existem**. Ou seja, em produção não há **nenhuma** forma de criar ou evoluir o schema de forma versionada; o estado da BD **não é reproduzível do zero** (o `init.sql` só instala o PostGIS).
**Prioridade Crítica** — é o que separa "corre no meu portátil" de "operável". **Recomendação:** adotar Umzug/sequelize-cli, gerar a migration inicial a partir do estado atual, e passar a criar índices/constraints por migration (resolve F1–F5 de forma reproduzível). O próprio comentário em [database.js:32](../backend/src/config/database.js) já reconhece que "em produção usar migrations".

### F7 — Ausência de transações na ingestão e no delete — `Alto`
- **Ingestão:** `bulkCreate` dos pontos + `Alert.create` (em loop) + `fin.update` correm **sem transação** ([trackingController.js:117-136](../backend/src/controllers/trackingController.js)). Uma falha a meio deixa estado parcial (pontos gravados sem o alerta correspondente, ou `lastSeenAt`/bateria dessincronizados).
- **Delete:** `deleteSession` faz 3 `destroy` sequenciais soltos ([sessionController.js:223-225](../backend/src/controllers/sessionController.js)); se rebentar entre eles, ficam `tracking_points`/`alerts` **órfãos** apontando para uma sessão inexistente (ou vice-versa).
**Recomendação:** envolver ambos os fluxos em `sequelize.transaction()`. Para o delete, alternativamente confiar em `ON DELETE CASCADE` (ver F8/M7) e apagar só a sessão.

### F8 — Sem índice único para "uma sessão ativa por quilha" (race condition) — `Alto`
`startSession` faz *check-then-create*: verifica se há sessão ativa e depois cria ([sessionController.js:17-42](../backend/src/controllers/sessionController.js)), sem *lock* nem constraint. Dois pedidos concorrentes passam ambos a verificação e criam **duas sessões ativas para a mesma quilha**. A ingestão assume exatamente uma (`findOne`, [trackingController.js:33](../backend/src/controllers/trackingController.js)) → passa a escrever numa sessão arbitrária; a outra fica "fantasma" e nunca fecha.
**Recomendação:** índice único **parcial** `CREATE UNIQUE INDEX ON sessions (fin_id) WHERE status='active'`. A BD garante a invariante e o segundo `INSERT` falha limpo (traduzível para 409), eliminando a race.

### F9 — Séries temporais sem particionamento, retenção ou agregação — `Alto` (escala) / `Médio` (hoje)
`tracking_points` é, na prática, uma tabela *time-series geoespacial* e cresce **sem limite**: a ~1 ponto/s, cada sessão de 2h ≈ 7.200 linhas; 100 sessões/dia ≈ 720k linhas/dia. Não há:
- **Particionamento** por tempo (a tabela vira um monólito; `VACUUM`/índices degradam).
- **Política de retenção** (nada é arquivado nem apagado).
- **Agregação/downsampling** (as métricas finais são recalculadas a partir do detalhe bruto — ver M2/M3).

O próprio [docs/DATABASE.md:322-325](../docs/DATABASE.md) menciona "compressão/archiving após X dias" e "sharding" como intenção, mas nada foi implementado.
**Recomendação:** particionar `tracking_points` por `RANGE (recorded_at)` (mensal), ou adotar **TimescaleDB** (hypertable + *continuous aggregates* + *retention policy*) — encaixa perfeitamente neste padrão. Definir retenção do detalhe (ex.: 90 dias) mantendo os agregados por sessão indefinidamente.

### F10 — Backups e recuperação: **inexistentes** — `Alto` (operacional)
O `docker-compose.yaml` só tem o volume `pgdata` ([docker-compose.yaml:14,61-62](../docker-compose.yaml)). Não há `pg_dump` agendado, WAL archiving/PITR, nem procedimento de restauro documentado. Corrupção ou perda do volume = perda total do histórico de sessões (dados que, num contexto de segurança de surfistas, têm valor probatório).
**Recomendação:** `pg_dump`/`pg_basebackup` agendado + retenção externa ao host; documentar e **testar** o restauro. Em produção, ativar `archive_mode`/WAL para PITR.

---

## O QUE PODE MELHORAR
*(existe mas está fraco, frágil ou mal feito)*

### M1 — Documentação da BD descreve **MongoDB** (base de dados errada) — `Alto`
[docs/DATABASE.md:1](../docs/DATABASE.md) intitula-se *"Database Schema - MongoDB"* e descreve *collections*, `ObjectId`, índices `2dsphere`, zonas por `center + radius`, `trackingPoints` **embebidos** no documento da sessão. [docs/ARCHITECTURE.md](../docs/ARCHITECTURE.md) reforça: "MongoDB (Local ou Atlas)", "Mongoose ODM", "MongoDB Compass" ([linhas 7, 32, 36, 310](../docs/ARCHITECTURE.md)). **Nada disto corresponde à realidade** — a app é PostgreSQL + PostGIS + Sequelize, com zonas em **polígono** (não center+radius) e pontos em **tabela separada** (não embebidos). Quem operar a BD com base nestes docs será ativamente induzido em erro.
**Prioridade Alta** (não é código, mas é risco operacional real). **Recomendação:** reescrever ambos para o modelo relacional real, ou removê-los enquanto não forem refeitos.

### M2 — `endSession` faz **N round-trips à BD** para calcular distância — `Alto` (performance)
Para cada par de pontos consecutivos chama `calculateDistance`, que é **uma query SQL** ([sessionController.js:82-86](../backend/src/controllers/sessionController.js) → [geofencing.js:51-63](../backend/src/utils/geofencing.js)). Uma sessão de 7.200 pontos → ~7.199 idas à BD só para somar distância, ao fechar a sessão. É desperdício grave e escala mal.
**Recomendação:** calcular tudo numa **única** query com PostGIS, ex. `ST_Length(ST_MakeLine(location ORDER BY recorded_at)::geography)` para a distância total; velocidades máx/média por agregação SQL. Passa de O(n) queries para O(1).

### M3 — `getSession` carrega **todos** os tracking points sem limite — `Médio`/`Alto`
[sessionController.js:240](../backend/src/controllers/sessionController.js) inclui `trackingPoints` inteiros, serializados para JSON. Numa sessão longa isto é um payload enorme e picos de memória no backend.
**Recomendação:** paginar, ou **simplificar** a geometria para visualização (`ST_Simplify`/Douglas-Peucker ou LTTB) devolvendo um trail com N pontos-alvo. Combina com F9 (agregação).

### M4 — Ausência de constraints `ON DELETE` explícitas — `Médio`
As associações em [index.js](../backend/src/models/index.js) não definem `onDelete`/`onUpdate`, deixando o comportamento ao *default* do Sequelize (ambíguo e dependente da versão) — é provavelmente por isso que `deleteSession` apaga filhos à mão. Fica frágil e implícito.
**Recomendação:** declarar explicitamente: `ON DELETE CASCADE` para `tracking_points` e `alerts` face a `sessions`; decidir conscientemente `SET NULL` vs `RESTRICT` para `sessions.safe_zone_id`/`sessions.fin_id`. Depois o delete manual torna-se desnecessário (liga a F7).

### M5 — Índice solto em `recorded_at` é pouco útil — `Baixo`
[TrackingPoint.js:38](../backend/src/models/TrackingPoint.js) declara `(recorded_at)` isolado. Nenhuma query filtra `tracking_points` só por tempo global (sempre no contexto de uma sessão). Depois de criar o composto `(session_id, recorded_at DESC)` (F2), este índice fica redundante e só custa espaço/escrita.
**Recomendação:** substituir pelo composto; remover o solto (a menos que se venha a fazer retenção por tempo global, caso em que se mantém como índice de purga).

### M6 — `email` sem case-insensitivity — `Médio`
`users.email` é UNIQUE + `isEmail` ([User.js:15-19,58](../backend/src/models/User.js)) mas sem normalização nem `citext`. `Joao@x.com` e `joao@x.com` são tratados como contas distintas → duplicação e confusão no login.
**Recomendação:** coluna `CITEXT`, ou índice único sobre `lower(email)` + normalizar no registo/login.

### M7 — Constraints de domínio (CHECK) ausentes — `Médio`/`Baixo`
Validações vivem só na app (zod/Sequelize), não na BD: `batteryLevel` 0–100 ([Fin.js:28](../backend/src/models/Fin.js)), `role`/`status`/`type` são ENUM (bom), mas `total_distance`/`max_speed`/`avg_speed` não têm `CHECK (>= 0)`, nem há garantia de `end_time >= start_time`. Qualquer escrita fora da app (script, correção manual) pode inserir lixo.
**Recomendação:** adicionar `CHECK` para os invariantes de domínio essenciais.

### M8 — Configuração do container Postgres sem *tuning* nem *healthcheck* — `Médio`
[docker-compose.yaml](../docker-compose.yaml): imagem com *minor* fixada `postgis/postgis:15-3.3` (bom), volume nomeado (bom). Mas: sem `healthcheck` (o backend compensa com retry próprio em [database.js:24-47](../backend/src/config/database.js) — aceitável), sem *tuning* (`shared_buffers`, `work_mem`, `maintenance_work_mem`) para carga espacial/time-series, sem limites de recursos. Password default `password123` está no compose ([linhas 9,31](../docker-compose.yaml)) — só dev, e o backend **recusa arrancar em produção com defaults** ([validateSecrets](../backend/src/config/validateSecrets.js) referenciado em [server.js:32-38](../backend/src/server.js)), o que é bom.
**Recomendação:** `healthcheck` no serviço `db` + `depends_on: condition: service_healthy`; parâmetros de *tuning* via `command`/`postgresql.conf` quando o volume de dados justificar.

### M9 — `init.sql` mínimo — `Baixo`
[backend/db/init.sql](../backend/db/init.sql) só garante o PostGIS. Nada mais reproduzível a partir dele. Depois de F6 (migrations), considerar ativar aqui também `pg_stat_statements` para diagnóstico de performance de queries.

### M10 — Pool de conexões possivelmente apertado — `Baixo`
`max: 10` ([database.js:12-17](../backend/src/config/database.js)). Com muitas quilhas a enviar batches + WebSockets a puxar posições, 10 pode saturar. Não é problema hoje; **monitorizar** e dimensionar com dados reais.

### M11 — Denormalizações menores (aceitáveis, registar) — `Baixo`
`sessions.start_location` duplica o 1.º `tracking_point`; as 5 colunas `weather*` em `sessions` ([Session.js:60-79](../backend/src/models/Session.js)) são *snapshot* denormalizado. Ambas são escolhas legítimas de leitura rápida — só ficam aqui documentadas para não serem confundidas com erro.

---

## Resumo por prioridade

| # | Achado | Categoria | Prioridade |
|---|---|---|---|
| F1 | Sem índices espaciais GiST | Falta | **Crítico** |
| F2 | Sem composto `(session_id, recorded_at DESC)` | Falta | **Crítico** |
| F3 | `sessions` sem qualquer índice (hot-path ingestão) | Falta | **Crítico** |
| F6 | Sem sistema de migrations (schema não reproduzível) | Falta | **Crítico** |
| F4 | FKs sem índice | Falta | Alto |
| F5 | `alerts` sem índices | Falta | Alto |
| F7 | Sem transações (ingestão + delete) | Falta | Alto |
| F8 | Race de sessão ativa duplicada (sem unique parcial) | Falta | Alto |
| F9 | Sem particionamento/retenção/agregação (time-series) | Falta | Alto/Médio |
| F10 | Sem backups nem plano de recuperação | Falta | Alto |
| M1 | Docs descrevem MongoDB (BD errada) | Melhorar | Alto |
| M2 | `endSession`: N round-trips para distância | Melhorar | Alto |
| M3 | `getSession` carrega todos os pontos | Melhorar | Médio/Alto |
| M4 | Sem `ON DELETE` explícito | Melhorar | Médio |
| M6 | `email` sem case-insensitivity | Melhorar | Médio |
| M7 | Sem constraints CHECK de domínio | Melhorar | Médio/Baixo |
| M8 | Container Postgres sem tuning/healthcheck | Melhorar | Médio |
| M5 | Índice `recorded_at` solto redundante | Melhorar | Baixo |
| M9 | `init.sql` mínimo | Melhorar | Baixo |
| M10 | Pool de 10 conexões | Melhorar | Baixo |
| M11 | Denormalizações menores (aceitáveis) | Nota | Baixo |

## Sequência recomendada (maior retorno primeiro)
1. **F6 (migrations)** — é o veículo para tudo o resto de forma reproduzível.
2. Via migration: **F2, F3, F4, F5, F1** (índices) e **F8** (unique parcial). Baixo custo, elimina os *seq scans* do caminho quente e a race.
3. **F7** (transações) e **M4** (`ON DELETE CASCADE`) — integridade.
4. **M2/M3** (agregação/downsampling em SQL) — corta o custo de fechar e ler sessões.
5. **F10** (backups) e **F9** (retenção/particionamento) — operacional e escala.
6. **M1** (reescrever docs) — parar de induzir em erro quem opera a BD.

---

### Pontos que confirmei diretamente no código
- Ausência total de GiST, transações e migrations — confirmado por pesquisa em `backend/src` e `backend/db` (nenhuma ocorrência de `GIST`/`using`/`transaction`/`addIndex`; único `bulkCreate` sem transação em [trackingController.js:117](../backend/src/controllers/trackingController.js)).
- Índices declarados existentes: `users.email` (unique), `fins.fin_uid` (unique), `tracking_points.session_id`, `tracking_points.recorded_at`. Mais nenhum.

### Ponto que NÃO pude confirmar (sem certeza)
- Não inspecionei a **BD em execução** (`\d`, `\di`, `EXPLAIN ANALYZE`). Toda a análise de índices assenta no que os modelos declaram + no facto de `sequelize.sync()` não criar índices não declarados. Se alguém tiver criado índices manualmente na instância real, parte de F1–F5 poderá já estar mitigada — recomendo validar com `EXPLAIN (ANALYZE, BUFFERS)` nas queries de [trackingController.js:33](../backend/src/controllers/trackingController.js) e [:49](../backend/src/controllers/trackingController.js).
