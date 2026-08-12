# Auditoria Técnica — FASE 2: Backend (Node.js + Express + Sequelize)

**Projeto:** TrackerFin — quilha de surf inteligente
**Data:** 2026-08-11
**Âmbito:** Camada de aplicação (arquitetura, API, ingestão de dispositivos, validação/erros, ligações à BD, observabilidade, testes, dependências)
**Regra desta fase:** análise apenas — nenhum código foi alterado.

> Nota de método: analisei o código do diretório principal `TRACKERFIN_APP/backend/` (atualizado até Jul/Ago 2026), **não** a *worktree* `friendly-mahavira-daa6bf` (estagnada em Maio). Sempre que aponto um achado cito ficheiro e linha. Onde não tenho a certeza (ex.: comportamento em runtime que não executei), digo-o explicitamente.

---

## 0. Mapa da camada de aplicação (o que existe, como comunica)

**Stack**
- **Runtime:** Node.js ≥18, ES Modules (`"type": "module"`), [backend/package.json:4,36](../backend/package.json).
- **Framework HTTP:** Express 4.22 ([backend/src/server.js:40](../backend/src/server.js)).
- **Tempo real:** Socket.io 4.8, com autenticação JWT no handshake ([backend/src/server.js:106-122](../backend/src/server.js)).
- **ORM:** Sequelize 6.37 + `pg` 8.21 (PostgreSQL/PostGIS).
- **Validação:** Zod 3.25 via middleware `validate` ([backend/src/middleware/validate.js](../backend/src/middleware/validate.js)).
- **Auth:** JWT (`jsonwebtoken` 9) para utilizadores; API key estática (`x-api-key`) para M2M.
- **Segurança HTTP:** `helmet`, `cors`, `express-rate-limit`.
- **Email:** `nodemailer` 8.0.11 (opcional).

**Camadas e fluxo**
```
Rotas (routes/*.js)  →  validação Zod  →  Controllers (controllers/*.js)  →  Models Sequelize + SQL cru (utils/geofencing.js)  →  PostgreSQL
                                                    ↓
                                         Socket.io (salas user:/session:/lifeguards) + Nodemailer
```

**Pontos de entrada**
- `src/server.js` — arranca Express + HTTP server + Socket.io, valida segredos, monta middleware e rotas, liga à BD, faz seed das zonas globais.
- 8 grupos de rotas montados em `/api/*` ([server.js:91-98](../backend/src/server.js)).

**Superfície da API (18 endpoints)**
| Grupo | Ficheiro | Endpoints | Auth |
|---|---|---|---|
| auth | [routes/auth.js](../backend/src/routes/auth.js) | POST /register, POST /login, GET /me | JWT (só /me) |
| users | [routes/users.js](../backend/src/routes/users.js) | PUT /profile, PUT /password | JWT |
| fins | [routes/fins.js](../backend/src/routes/fins.js) | GET /, POST /register, POST /pair, PUT /:id, DELETE /:id/unpair | JWT |
| sessions | [routes/sessions.js](../backend/src/routes/sessions.js) | GET /, GET /:id, POST /, PUT /:id/end, DELETE /:id | JWT |
| tracking (M2M) | [routes/tracking.js](../backend/src/routes/tracking.js) | POST / | API key |
| zones | [routes/zones.js](../backend/src/routes/zones.js) | GET /templates, GET /, GET /:id, POST /, PUT /:id, DELETE /:id | JWT |
| admin | [routes/admin.js](../backend/src/routes/admin.js) | GET /stats, GET /users, PUT /users/:id, GET /fins, GET /zones | JWT + role admin |
| lifeguard | [routes/lifeguard.js](../backend/src/routes/lifeguard.js) | GET /overview | JWT + role lifeguard/admin aprovado |

**Avaliação geral:** para um projeto de estudante, o backend está **acima da média** — envelope de resposta consistente, validação Zod na maioria das fronteiras, autenticação de sockets bem pensada, geofencing correto em PostGIS, deduplicação por cursor temporal, e comentários que explicam o *porquê*. Os problemas sérios concentram-se em quatro sítios: **(1) ausência total de testes**, **(2) ingestão de dispositivos frágil sob rede real** (out-of-order de batches, chave M2M única, sem rate limit na ingestão), **(3) observabilidade inexistente para uma app de segurança**, e **(4) N+1 de queries geoespaciais nos caminhos quentes**. A documentação (`docs/API.md`, `docs/ARCHITECTURE.md`) descreve **outra aplicação** (MongoDB, endpoints que não existem).

---

# O QUE FALTA
*(não existe e devia existir)*

## F1 — Zero testes automatizados · **CRÍTICO**
Não existe nenhum teste, nem *runner* de testes: não há `test` em [package.json:7-14](../backend/package.json), nem `jest`/`vitest`/`supertest` nas dependências, nem ficheiros `*.test.js`/`*.spec.js` em todo o repositório (confirmado por varrimento).

Isto é **crítico** porque esta é uma app de **segurança de vidas** e a lógica mais delicada é precisamente a que não tem rede de proteção:
- deduplicação/ordenação de pontos ([trackingController.js:42-64](../backend/src/controllers/trackingController.js));
- transição fora→dentro da zona de perigo ([trackingController.js:102-110](../backend/src/controllers/trackingController.js));
- cooldown do alerta de bateria ([trackingController.js:140-157](../backend/src/controllers/trackingController.js));
- estimativa de ondas por picos de velocidade ([sessionController.js:95-117](../backend/src/controllers/sessionController.js)).
Qualquer refactor futuro parte às cegas.

**Recomendação:** adicionar `vitest` + `supertest`. Prioridade absoluta a **testes de integração** dos caminhos críticos: (a) batch com pontos fora de ordem/duplicados → nº correto de pontos gravados; (b) travessia de fronteira de zona → exatamente 1 alerta `zone_enter`; (c) bateria ≤15% duas vezes seguidas → 1 só alerta (cooldown); (d) contagem de ondas num trajeto conhecido. Usar uma BD PostGIS efémera (o `simulate-session.js` já prova que o fluxo é testável ponta-a-ponta).

## F2 — Sem camada de serviços/repositórios; lógica de negócio dentro dos controllers · **MÉDIO**
Não há separação entre HTTP e domínio: os controllers falam diretamente com os modelos Sequelize e com SQL cru. O caso extremo é [`receiveTrackingData`](../backend/src/controllers/trackingController.js) (226 linhas) que faz, numa só função: pós-validação, dedup, cálculo de velocidade, geofencing, persistência, criação de alertas, emissão de sockets e envio de email. `endSession` ([sessionController.js:57-178](../backend/src/controllers/sessionController.js)) mistura cálculo de métricas + deteção de ondas + *fetch* externo ao IPMA + sockets.

**Porquê importa:** funções assim são exatamente as que F1 não consegue testar unitariamente (tudo está acoplado ao Express `req`/`res` e à BD). Não é preciso arquitetura hexagonal — basta extrair funções **puras** (`computeSpeed`, `detectWaves(points)`, `dedupeAndSort(points, lastTs)`, `fetchWeather()`) para `services/` e testá-las isoladamente.

**Recomendação:** extrair pelo menos a lógica pura de `trackingController` e `endSession` para módulos sem `req`/`res`. Ganho duplo: testabilidade + controllers legíveis.

## F3 — Sem framework de migrations · **ALTO** *(fronteira com Fase 1, mas afeta o deploy do backend)*
O schema é criado por `sequelize.sync({ alter })` no arranque ([database.js:34-37](../backend/src/config/database.js)); o `alter` só corre em desenvolvimento. Em produção não existe caminho versionado para evoluir o schema — `init.sql` só cria a extensão PostGIS.

**Porquê importa:** o primeiro `sync` sem `alter` cria as tabelas, mas qualquer alteração futura de coluna em produção não tem mecanismo. Não há histórico nem rollback.

**Recomendação:** adotar `umzug` ou `sequelize-cli` e gerar a migração inicial a partir do schema atual. Congelar `sync()` em produção.

## F4 — Observabilidade praticamente inexistente · **ALTO**
Toda a "telemetria" é `console.log`/`console.error` com emojis (ex.: [server.js:126](../backend/src/server.js), [errorHandler.js:2](../backend/src/middleware/errorHandler.js)). Não há:
- **logging estruturado** (sem `pino`/`winston`, sem níveis, sem request-id/correlação);
- **middleware de log de pedidos** (sem `morgan` — não se sabe quem chamou o quê);
- **métricas** (sem contadores de pontos ingeridos, alertas disparados, latência);
- **handlers de processo** — não há `process.on('unhandledRejection')` nem `'uncaughtException')` em [server.js](../backend/src/server.js); uma rejeição não tratada mata o processo **em silêncio**.

**Porquê importa (ALTO, não crítico):** numa app onde "falhar em silêncio" pode significar um surfista sem monitorização, o operador precisa de saber *quando* e *porquê* a ingestão parou. Hoje, em produção, um erro é uma linha de stack no stdout e um 500 genérico.

**Recomendação:** `pino` + `pino-http` com request-id; um handler `unhandledRejection`/`uncaughtException` que loga e (opcionalmente) reinicia; contadores mínimos (pontos/min, alertas/min, batches rejeitados) expostos num `/api/metrics` ou enviados para um coletor.

## F5 — *Health check* não verifica a base de dados · **MÉDIO**
[server.js:86-88](../backend/src/server.js) devolve sempre `{ status: 'OK' }` — não faz `sequelize.authenticate()`. Um orquestrador (Docker/Render/K8s) considera o serviço saudável mesmo com a BD em baixo, e continua a encaminhar tráfego que vai falhar.

**Recomendação:** *readiness probe* que faz `SELECT 1` com timeout curto e devolve 503 se a BD não responder. Manter o `/health` atual como *liveness* simples.

## F6 — Não existe caminho de ingestão BLE (telemóvel do surfista) · **MÉDIO** *(depende do âmbito pretendido)*
O único caminho de ingestão é o M2M LoRa ([routes/tracking.js:43](../backend/src/routes/tracking.js)); confirmei que o frontend **não** contém `navigator.geolocation`/`watchPosition` nem POST para tracking (varrimento a `frontend/src`). O modelo mental de "dados entram por LoRa (gateway do nadador-salvador) **e** por BLE (telemóvel do surfista)" **não está implementado** — só existe o LoRa.

> Incerteza assumida: pode ser decisão deliberada (a quilha fala LoRa, não BLE, na fase atual). Não tenho documento de requisitos que exija BLE. Registo como "falta" **caso o BLE faça parte do âmbito**; se não fizer, ignorar F6 e corrigir a narrativa do projeto.

**Recomendação:** decidir explicitamente. Se o BLE entra no âmbito, precisa de endpoint próprio autenticado por JWT do surfista (não pela chave M2M) e do mesmo pipeline de dedup/geofencing — o que reforça F2 (extrair o pipeline para um serviço partilhável).

## F7 — Sem validação de `:id` nos parâmetros de rota · **MÉDIO**
Nenhuma rota valida que `:id` é inteiro antes de chamar `findByPk`/`findOne` (ex.: [sessions.js:18](../backend/src/routes/sessions.js), [zones.js:23](../backend/src/routes/zones.js), [admin.js:12](../backend/src/routes/admin.js)). Como as PK são `INTEGER`, `GET /api/sessions/abc` faz o Postgres rejeitar com *invalid input syntax for integer* → cai no `errorHandler` como **500**, quando devia ser **400/404**.

**Recomendação:** um `z.coerce.number().int().positive()` num validador de `params` reutilizável, ou um `param('id')` regex no router.

---

# O QUE PODE MELHORAR
*(existe mas está frágil / mal feito)*

## M1 — Ingestão: batches fora de ordem causam **perda permanente** de pontos · **ALTO**
A dedup usa um cursor monotónico: só se gravam pontos com `ts > lastRecordedMs` ([trackingController.js:53-57](../backend/src/controllers/trackingController.js)), onde `lastRecordedMs` é o `recordedAt` do último ponto já gravado. Isto tolera **duplicados** e reenvios, mas **não** tolera reordenação de *batches*:

> Se o batch B (mais recente) chegar antes do batch A (mais antigo) — reordenação de rede, retransmissão LoRa, ou o recetor a esvaziar buffers por ordem inversa — depois de B ser gravado, **todos** os pontos de A ficam `< lastRecordedMs` e são **descartados em silêncio** ([linha 57](../backend/src/controllers/trackingController.js)). O comentário promete "tolerância a pacotes fora de ordem", mas o algoritmo só tolera duplicados.

**Porquê ALTO:** perde-se trajeto real de forma invisível — e pior, pode-se perder o *ponto exato* em que o surfista entrou na zona de perigo (o alerta nunca dispara porque o ponto foi descartado).

**Recomendação:** deduplicar por **identidade do ponto** (ex.: `UNIQUE(session_id, recorded_at)` no schema + `bulkCreate(..., { ignoreDuplicates: true })`) em vez de por cursor `>`. Assim, um batch antigo que chega tarde ainda insere os seus pontos; o geofencing deve então reavaliar a janela afetada, não só a "ponta".

## M2 — Ingestão: chave M2M única e estática para todos os dispositivos · **ALTO**
Toda a autenticação de dispositivos é uma só `M2M_API_KEY` partilhada ([apiKey.js:19](../backend/src/middleware/apiKey.js)). Quem tiver a chave pode publicar dados para **qualquer** `finUid` — o corpo do pedido é que decide a quilha ([trackingController.js:24-27](../backend/src/controllers/trackingController.js)), sem qualquer ligação criptográfica entre a chave e a quilha.

**Porquê ALTO:** um gateway de praia comprometido (ou a chave vazada de um `.env`) permite **falsificar a posição de qualquer surfista** ou inundar a BD. Não há rotação por dispositivo nem revogação individual.

*Mitigação existente (boa):* a comparação é em tempo constante com `timingSafeEqual` ([apiKey.js:5-10](../backend/src/middleware/apiKey.js)), e `validateSecrets` recusa arrancar em produção com chave fraca ([validateSecrets.js:55](../backend/src/config/validateSecrets.js)).

**Recomendação:** segredo **por gateway/quilha** (coluna `deviceSecret` ou HMAC do corpo com chave por dispositivo). No mínimo, associar a chave a um conjunto de `finUid` autorizados.

## M3 — Ingestão: endpoint M2M **sem rate limit** · **ALTO**
O `generalLimiter` isenta explicitamente `/api/m2m` ([server.js:78](../backend/src/server.js)). A justificação (a quilha envia GPS frequentemente) é válida, mas o resultado é que a ingestão **não tem qualquer limite superior**.

**Porquê ALTO:** combinado com M2 (chave partilhada), uma chave vazada dá escrita ilimitada → DoS por enchimento de `tracking_points`/`alerts` e exaustão do pool de ligações.

**Recomendação:** limite generoso mas presente, com chave por `finUid` (ex.: 60 pedidos/min por quilha). Um limite global por chave também protege sem afetar o ritmo normal (batch de ~10s).

## M4 — Caminhos quentes: N+1 de queries geoespaciais · **ALTO**
Três locais fazem *round-trips* SQL sequenciais dentro de laços:

1. **Ingestão** — por cada ponto do batch: `calculateDistance` (1 query PostGIS, [linha 88](../backend/src/controllers/trackingController.js)) + `checkZoneViolations` (1 query, [linha 104](../backend/src/controllers/trackingController.js)). Um batch de 120 pontos ([tracking.js:37](../backend/src/routes/tracking.js)) = **até ~240 queries sequenciais** num só pedido, mais a de `prevPoint` e uma `Alert.create` por violação.
2. **Fim de sessão** — `calculateDistance` para cada par consecutivo de pontos ([sessionController.js:82-85](../backend/src/controllers/sessionController.js)); uma sessão de 500 pontos = ~499 queries só para somar distância.
3. **Overview de nadador-salvador** — `TrackingPoint.findOne` por sessão ativa ([lifeguardController.js:37-56](../backend/src/controllers/lifeguardController.js)) (N+1, mas em paralelo e limitado ao nº de sessões ativas — o menos grave dos três).

**Porquê ALTO:** a ingestão é o caminho de maior frequência de toda a app; cada `await` sequencial soma latência de ida-e-volta e prende uma ligação do pool (max 10, [database.js:13-14](../backend/src/config/database.js)). Com vários dispositivos em simultâneo, o pool esgota-se depressa.

**Recomendação:**
- Distância no fim de sessão: **uma** query `ST_Length(ST_MakeLine(location ORDER BY recorded_at)::geography)`.
- Geofencing do batch: avaliar todos os pontos de uma vez (`ST_Contains` contra um `ST_Collect`/`unnest` dos pontos) em vez de ponto-a-ponto.
- Cálculo de velocidade: pode ser feito em JS (Haversine) sem ir à BD — o próprio `simulate-gps.js` já o faz.

## M5 — Escrita de ingestão **não é transacional** · **MÉDIO**
No fim da ingestão fazem-se, em sequência e sem transação: `bulkCreate` dos pontos ([linha 117](../backend/src/controllers/trackingController.js)), laço de `Alert.create` ([linha 121-130](../backend/src/controllers/trackingController.js)), e `fin.update` ([linha 136](../backend/src/controllers/trackingController.js)). Um crash a meio deixa estado parcial (pontos sem alertas, ou vice-versa). O mesmo padrão em `deleteSession` — três `destroy` separados ([sessionController.js:223-225](../backend/src/controllers/sessionController.js)) — e em `endSession` (duas escritas: métricas + meteo).

**Recomendação:** envolver a escrita da ingestão e o `deleteSession` em `sequelize.transaction()`. Para o delete, alternativa mais limpa: definir `onDelete: 'CASCADE'` nas associações e apagar só a sessão (ver Fase 1).

## M6 — `endSession` faz *fetch* ao IPMA **sem timeout** · **MÉDIO**
`endSession` chama três `fetch` à API do IPMA ([sessionController.js:137-147](../backend/src/controllers/sessionController.js)) sem `AbortController`/timeout. O `fetch` do Node não tem timeout por omissão.

**Porquê importa:** se o IPMA estiver lento, o pedido de "terminar sessão" fica pendurado até a socket TCP desistir (potencialmente minutos), com o utilizador à espera. O `try/catch` só apanha *erros*, não *lentidão*.

**Recomendação:** `AbortController` com ~3–5s de timeout; falha de meteo já é tolerada (a sessão grava na mesma). Idealmente, mover o *enriquecimento* meteo para fora do caminho de resposta (job assíncrono).

## M7 — Validação ausente/fraca em três mutações · **MÉDIO**
Nem todas as fronteiras têm schema Zod:
- **`updateZone`** ([zoneController.js:111-152](../backend/src/controllers/zoneController.js)) — lê `req.body` diretamente, **sem validação**. `coordinates` não é verificado; um polígono malformado chega ao PostGIS e rebenta como **500** (não 400). É a mais fraca porque a rota [zones.js:25](../backend/src/routes/zones.js) não tem `validate(...)`.
- **`updateFin`** ([finController.js:76-95](../backend/src/controllers/finController.js)) — `status` vem de `req.body` sem validar contra o ENUM; valor inválido → `SequelizeValidationError` → 400 (aceitável, mas devia ser barrado antes).
- **`updateProfile`** ([userController.js:1-22](../backend/src/controllers/userController.js)) — mitigado por *whitelist* de campos, mas os valores não são validados (ex.: `emergencyContactEmail` aceita qualquer string).

**Recomendação:** schema Zod para `updateZone` (reutilizar `createZoneSchema` com `.partial()`) e para o `updateFin`/`updateProfile`. Regra: **toda** rota de escrita passa por `validate`.

## M8 — Paginação sem limites nem sanitização · **MÉDIO**
`getMySessions` faz `parseInt(limit)`/`parseInt(offset)` de `req.query` sem *cap* nem validação ([sessionController.js:182,194-195](../backend/src/controllers/sessionController.js)). `limit=999999` é aceite; `limit=abc` → `parseInt`=NaN passado ao Sequelize. Além disso, `getSession` ([sessionController.js:233-248](../backend/src/controllers/sessionController.js)) e `endSession` carregam **todos** os `trackingPoints` da sessão sem limite — uma sessão longa (milhares de pontos) é uma resposta/consumo de memória grande.

**Recomendação:** validar `limit`/`offset` com Zod (`.max(100)`), e para o detalhe de sessão devolver os pontos paginados ou já simplificados (ex.: `ST_Simplify` para o mapa).

## M9 — Documentação da API descreve **outra aplicação** · **MÉDIO**
[docs/API.md](../docs/API.md) e [docs/ARCHITECTURE.md](../docs/ARCHITECTURE.md) estão gravemente desatualizados ("Última Actualização: Março 2024"):
- descrevem **MongoDB/Mongoose/Mapbox** ([ARCHITECTURE.md:7,32,274-276](../docs/ARCHITECTURE.md)) — a stack real é PostgreSQL/PostGIS/Sequelize;
- IDs `_id` estilo Mongo ([API.md:39](../docs/API.md));
- endpoints que **não existem**: `POST /api/sessions/:id/tracking` ([API.md:217-238](../docs/API.md)), `GET/PUT /api/users/me` (o real é `GET /api/auth/me` + `PUT /api/users/profile`), zonas por `radius`/`latitude` ([API.md:244-261](../docs/API.md)) quando o real é polígono GeoJSON;
- eventos Socket errados: `join_session`/`location_updated`/`alert` ([API.md:360-381](../docs/API.md)) vs. os reais `session:join`/`tracking:update`/`alert:zone_enter`.

**Porquê importa:** documentação que mente é pior que documentação nenhuma — quem integrar o dispositivo ou o frontend perde horas. Contrasta com os comentários *inline* do código, que são excelentes.

**Recomendação:** reescrever `API.md` a partir dos routers reais (ou gerar OpenAPI a partir dos schemas Zod com `zod-to-openapi`) e corrigir `ARCHITECTURE.md`.

## M10 — Duplicação de código pontual · **BAIXO**
- Fecho do anel do polígono repetido em 3 sítios: [zoneController.js:59-64](../backend/src/controllers/zoneController.js), [zoneController.js:124-135](../backend/src/controllers/zoneController.js), [seedZones.js:19-24](../backend/src/data/seedZones.js).
- "Hoje à meia-noite" duplicado: [adminController.js:7-8](../backend/src/controllers/adminController.js) e [lifeguardController.js:12-13](../backend/src/controllers/lifeguardController.js).

**Recomendação:** `utils/geo.js` com `closePolygonRing(coords)` e `utils/time.js` com `startOfToday()`.

## M11 — `authenticate` carrega a linha inteira do User (com hash) a cada pedido · **BAIXO**
[auth.js:14](../backend/src/middleware/auth.js) faz `findByPk(decoded.id)` sem `attributes`, trazendo o hash da password para memória em **todos** os pedidos autenticados. O `toSafeJSON` remove-o na resposta, mas o objeto `req.user` transporta-o. O handshake do socket, esse, já faz certo (só traz `id, role, isActive, isApproved`, [server.js:112-114](../backend/src/server.js)).

**Recomendação:** `attributes: { exclude: ['password'] }` no middleware de auth.

## M12 — Inconsistências REST menores · **BAIXO**
- Sem **versionamento** de API (`/api`, não `/api/v1`) — dificulta evolução com clientes de hardware no terreno.
- Verbos-ação no path: `DELETE /:id/unpair`, `POST /pair`, `PUT /:id/end`, `PUT /users/:id` (aprovar lifeguard) — funcionam, mas fogem ao REST. Aceitável; registar como dívida.
- `getMe` vive em `/api/auth/me` mas a atualização de perfil em `/api/users/profile` — recurso "utilizador" espalhado por dois grupos.

**Recomendação:** introduzir `/api/v1` antes de haver dispositivos em produção; consolidar as operações de utilizador.

## M13 — `startSession` aceita zona de **qualquer** utilizador · **BAIXO**
[sessionController.js:25-30](../backend/src/controllers/sessionController.js) valida a `safeZoneId` com `findByPk` sem verificar dono — um utilizador pode anexar uma zona privada de outro (fuga de nome/geometria da zona ao ser incluída na sessão). As zonas globais (`userId=null`) são partilhadas por design, mas as privadas não deviam ser referenciáveis por terceiros.

**Recomendação:** restringir a `userId = req.user.id OR userId IS NULL` (o mesmo `Op.or` já usado em [zoneController.js:37-42](../backend/src/controllers/zoneController.js)).

## M14 — Retorno antecipado em batch duplicado não atualiza `lastSeenAt`/bateria · **BAIXO**
Quando todos os pontos são duplicados, há `return` cedo ([trackingController.js:59-64](../backend/src/controllers/trackingController.js)) **antes** de atualizar `fin.lastSeenAt`/`batteryLevel` ([linha 132-136](../backend/src/controllers/trackingController.js)). Um dispositivo que reenvia um batch antigo está vivo, mas o `lastSeenAt` não reflete isso.

**Recomendação:** atualizar `lastSeenAt` (e `batteryLevel`, se presente) sempre que um pedido válido chega, mesmo sem pontos novos.

---

## Dependências

| Pacote | Versão instalada | Nota |
|---|---|---|
| express | 4.22.2 | Estável (v5 existe; migração opcional). OK. |
| sequelize | 6.37.8 | Atual na linha 6.x. OK. |
| pg | 8.21.0 | Atual. OK. |
| socket.io | 4.8.3 | Atual. OK. |
| zod | 3.25.76 | Atual (v4 existe). OK. |
| jsonwebtoken | 9.0.3 | Atual. OK. |
| helmet | 8.2.0 | Atual. OK. |
| express-rate-limit | 8.5.2 | Atual. OK. |
| bcryptjs | 2.4.3 | **Desatualizado** (série 3.x disponível). Baixo. |
| nodemailer | 8.0.11 | Resolve na *lockfile*; assumo legítimo. Confirmar que não é *typosquat* de uma versão inexistente. |
| pg-hstore | 2.3.4 | **Possivelmente desnecessário** — não encontrei uso de `hstore` no schema; é peer opcional do Sequelize. Baixo. |

**Achados:**
- **Nenhuma dependência abandonada** detetada; o conjunto é enxuto e adequado.
- `bcryptjs` (M-dep): atualizar para 3.x quando conveniente (Baixo).
- `pg-hstore`: verificar se é removível (Baixo).
- **Incerteza assumida:** `nodemailer@8.0.11` — a série 6.x/7.x era a que eu conhecia; a 8.0.11 resolveu na *lockfile*, por isso trato-a como legítima, mas vale a pena confirmar no registo oficial (`npm view nodemailer versions`) que não é um pacote adulterado.

---

## Resumo por prioridade

| # | Achado | Categoria | Prioridade |
|---|---|---|---|
| F1 | Zero testes automatizados | Falta | **Crítico** |
| F3 | Sem migrations (deploy de schema) | Falta | **Alto** |
| F4 | Observabilidade inexistente + sem handlers de processo | Falta | **Alto** |
| M1 | Batches fora de ordem → perda silenciosa de pontos | Melhorar | **Alto** |
| M2 | Chave M2M única/estática para todos os dispositivos | Melhorar | **Alto** |
| M3 | Endpoint de ingestão sem rate limit | Melhorar | **Alto** |
| M4 | N+1 de queries geoespaciais nos caminhos quentes | Melhorar | **Alto** |
| F2 | Sem camada de serviços; controllers "gordos" | Falta | Médio |
| F5 | Health check não verifica a BD | Falta | Médio |
| F6 | Sem caminho de ingestão BLE (se estiver no âmbito) | Falta | Médio |
| F7 | Sem validação de `:id` nas rotas | Falta | Médio |
| M5 | Ingestão/delete não transacionais | Melhorar | Médio |
| M6 | Fetch ao IPMA sem timeout | Melhorar | Médio |
| M7 | Validação ausente em `updateZone`/`updateFin`/`updateProfile` | Melhorar | Médio |
| M8 | Paginação sem *cap*; detalhe de sessão sem limite de pontos | Melhorar | Médio |
| M9 | Docs da API descrevem outra app (MongoDB) | Melhorar | Médio |
| M10 | Duplicação (fecho de polígono, "hoje") | Melhorar | Baixo |
| M11 | `authenticate` traz o hash da password | Melhorar | Baixo |
| M12 | Sem versionamento; verbos-ação no path | Melhorar | Baixo |
| M13 | `startSession` aceita zona de outro utilizador | Melhorar | Baixo |
| M14 | Batch duplicado não atualiza `lastSeenAt`/bateria | Melhorar | Baixo |

**Ordem de ataque sugerida:** F1 (testes primeiro — dá rede para tudo o resto) → M1/M2/M3 (robustez e segurança da ingestão, o coração da app) → M4 (performance dos caminhos quentes) → F4/F5 (saber quando algo parte em produção) → o resto por oportunidade.

---

*Fim da Fase 2. As Fases seguintes (Frontend, Tempo-real/Sockets, Segurança, DevOps) podem reutilizar o mapa da secção 0.*
