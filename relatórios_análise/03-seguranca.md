# FASE 3 — Auditoria de Segurança · TrackerFin

> ## ⚠️ AVISO — cinco achados deste relatório são FALSOS
>
> Esta auditoria foi produzida contra uma **worktree desatualizada**, não contra
> o código principal em `TRACKERFIN_APP/backend`. Os achados abaixo descrevem
> código que **já estava corrigido** quando o relatório foi escrito, e não devem
> ser trabalhados:
>
> | Achado | Porque é falso |
> |---|---|
> | **F2** — Socket.io sem autenticação nem autorização de salas | O handshake valida o JWT (`io.use`), e `session:join` confirma a posse da sessão no servidor; `user:join` ignora o ID do cliente e usa o do token |
> | **F7** — Sem cabeçalhos de segurança (helmet) | `helmet()` está registado no `server.js` |
> | **M2** — nota de que a comparação da chave M2M usa `!==` | A comparação é em tempo constante (`crypto.timingSafeEqual`) |
> | **M4** — `NODE_ENV=development` fixo no Docker | O compose lê `${NODE_ENV:-development}`; o default de desenvolvimento é o correto para este ficheiro, que é assumidamente de dev |
> | **F8** — Backend sem lockfile | Existe `backend/package-lock.json` versionado |
>
> A verificação ficheiro-a-ficheiro está registada no **Passo 0 da Vaga 2** de
> remediação. O resto do relatório mantém-se válido — em particular F1 (TLS),
> F3 (segredos), F4 (rate limiting), F6 (revogação de tokens), M1, M3 e M9.
>
> Lição de método: uma auditoria tem de declarar contra que árvore foi corrida.
> A [auditoria do backend](02-backend.md) fê-lo e não sofreu deste problema.

> Data: 2026-08-11
> Âmbito: análise estática do repositório (sem execução, sem alterações de código).
> Metodologia: mapeamento completo da stack → análise de autenticação/autorização, segredos, superfície da API, injeção, comunicação, dados sensíveis e dependências.

---

## 0. Mapa do sistema (base para a análise)

**Stack**
- **Backend**: Node.js + Express 4, Sequelize 6 sobre PostgreSQL + PostGIS, `jsonwebtoken`, `bcryptjs`, `socket.io`, `zod`. Ponto de entrada: [backend/src/server.js](backend/src/server.js).
- **Frontend**: React 18 + Vite, `zustand`, `axios`, `maplibre-gl`. Token guardado em `localStorage` ([frontend/src/services/api.js:14](frontend/src/services/api.js)).
- **Dispositivo → servidor**: Quilha (na prancha) → **LoRa** → recetor na praia → `HTTP POST /api/m2m/tracking` com header `X-API-Key` ([backend/src/controllers/trackingController.js:1-12](backend/src/controllers/trackingController.js)).

**Modelo de autenticação**
- Utilizadores: JWT Bearer (`Authorization: Bearer`), verificado em [backend/src/middleware/auth.js:4-30](backend/src/middleware/auth.js).
- Dispositivos M2M: **uma única chave estática partilhada** (`M2M_API_KEY`), comparada em [backend/src/middleware/apiKey.js:8](backend/src/middleware/apiKey.js).
- Autorização por papel (`user` / `lifeguard` / `admin`) via `authorize(...roles)` — usado **só** no router de admin ([backend/src/routes/admin.js:8](backend/src/routes/admin.js)).

**Como as camadas comunicam**: REST `/api/*` + Socket.io (`http://localhost:3000`) para tempo real (tracking + alertas).

**Ponto positivo geral (o que está BEM feito):**
- Passwords com `bcrypt` a 12 rounds ([backend/src/models/User.js:56-66](backend/src/models/User.js)); nunca devolvidas (`toSafeJSON`, `exclude: ['password']`).
- **Sem SQL injection**: todo o SQL cru usa `replacements` parametrizados ([backend/src/utils/geofencing.js:15,39,57](backend/src/utils/geofencing.js)); o resto é ORM.
- Input validado com Zod na maioria das rotas.
- Isolamento de recursos por `userId` na esmagadora maioria dos controllers (ver §1.4) — **sem IDOR clássico** nas sessões/zonas/quilhas.
- **Nenhum `.env` real commitado** — só `.env.example` ([.gitignore:9](.gitignore)).

---

# O QUE FALTA
*(não existe e devia existir)*

### F1 — Sem TLS/HTTPS em lado nenhum · **CRÍTICO**
A API, o Socket.io e o endpoint M2M correm em `http://` puro ([docker-compose.yaml:32,50](docker-compose.yaml); [frontend/src/services/api.js:3](frontend/src/services/api.js); [socketService.js:3](frontend/src/services/socketService.js)). Não há terminação TLS, reverse proxy nem redirect para HTTPS.
- **Vetor**: um atacante na mesma rede (Wi-Fi da praia, rede móvel partilhada, ISP) faz sniffing/MITM e captura em claro: **JWT de login, credenciais no POST /auth/login, a `X-API-Key` M2M, e todas as coordenadas GPS**. Com o JWT tem acesso total à conta durante 7 dias; com a API key pode injetar tracking.
- **Impacto**: comprometimento total de contas + fuga de localização de pessoas em tempo real.
- **Recomendação**: obrigar HTTPS/WSS em produção (reverse proxy Nginx/Caddy com TLS, HSTS). É pré-condição de tudo o resto — enquanto não existir, qualquer outra medida é contornável por escuta de rede.

### F2 — Socket.io sem autenticação nem autorização de salas · **CRÍTICO**
O handshake do Socket.io não valida nenhum token, e qualquer cliente pode entrar em **qualquer** sala só com o ID ([backend/src/server.js:65-87](backend/src/server.js)): `socket.emit('session:join', <qualquerId>)` ou `'user:join', <qualquerId>`. Os IDs são inteiros sequenciais (`autoIncrement`), portanto enumeráveis.
- **Vetor**: um cliente anónimo liga-se ao socket, faz `session:join` a IDs 1,2,3… e recebe o stream `tracking:update` com **latitude/longitude em tempo real de qualquer surfista** ([trackingController.js:83-90](backend/src/controllers/trackingController.js)). O mesmo para `alert:zone_exit` via `user:join`.
- **Impacto**: rastreio de localização de terceiros sem qualquer credencial — a falha de privacidade mais grave da aplicação (dado de localização de pessoas físicas).
- **Recomendação**: autenticar o handshake (`io.use` a validar o JWT), e no `session:join`/`user:join` confirmar no servidor que o `req.user.id` é dono da sessão/utilizador antes de fazer `socket.join`. Nunca confiar no ID enviado pelo cliente.

### F3 — Gestão de segredos: segredos fracos commitados e fallbacks hardcoded · **CRÍTICO**
Embora não haja `.env` real no git, **há segredos efetivos no repositório**:
- [docker-compose.yaml:33,35](docker-compose.yaml): `JWT_SECRET=dev_secret_change_in_production` e `M2M_API_KEY=dev_m2m_key_change_in_production` — literais, versionados.
- [docker-compose.yaml:9,28](docker-compose.yaml): `POSTGRES_PASSWORD=password123`.
- [backend/src/config/database.js:6](backend/src/config/database.js): fallback `|| 'password123'` no código.
- [scripts/simulate-gps.js:18-20](scripts/simulate-gps.js): credenciais de teste reais commitadas — a `M2M_KEY` de desenvolvimento e um par `EMAIL <redigido>` / `PASSWORD <redigida>` de uma conta real. O mesmo padrão existe em [scripts/simulate-session.js:23-25](scripts/simulate-session.js). *(Valores redigidos na Vaga 2: mantê-los aqui em texto corrido seria voltar a publicar a credencial no repositório. Os dois scripts passaram a ler de variáveis de ambiente.)*
- **Vetor**: qualquer pessoa com acesso ao repo assina JWTs válidos para **qualquer** utilizador (basta `jwt.sign({id: <alvo>}, 'dev_secret_change_in_production')`) e usa a API key para injetar tracking. Se o `docker-compose.yaml` for para produção sem alterar, o sistema nasce comprometido.
- **Recomendação**: remover todos os segredos do `docker-compose.yaml` (ler de `.env` não versionado / secrets manager); remover o fallback de password em `database.js` e **falhar o arranque** se `JWT_SECRET`/`M2M_API_KEY`/`DB_PASSWORD` não estiverem definidos ou forem os valores por defeito. Rodar quaisquer segredos que já tenham sido usados. Tirar credenciais do `simulate-gps.js` (ler de env).

### F4 — Sem rate limiting em nenhum endpoint · **ALTO**
Não existe `express-rate-limit` nem equivalente ([server.js](backend/src/server.js) não o regista).
- **Vetor**: brute-force de password em `POST /api/auth/login` ([auth.js:23](backend/src/routes/auth.js)) — sem lockout nem throttle, com password mínima de 6 caracteres ([auth.js:12](backend/src/routes/auth.js)); flood do endpoint M2M para encher a base de dados (cada POST cria uma `TrackingPoint` + potenciais `Alert`); DoS de registo em massa.
- **Impacto**: tomada de conta por força bruta; esgotamento de recursos/armazenamento.
- **Recomendação**: rate limit agressivo em `/auth/login` e `/auth/register` (ex.: 5–10/min por IP), limite global sensato, e limite específico no M2M por `finUid`. Considerar lockout progressivo por conta.

### F5 — Encriptação da ligação LoRa (dispositivo → recetor) · **ALTO**
Por defeito o LoRa transmite em claro. O código do lado do dispositivo/recetor não está no repositório, portanto **não posso confirmar** se há encriptação aplicativa — mas nada no backend indica AES/assinatura das mensagens do dispositivo (o backend só valida a `X-API-Key` do recetor, não autentica o *dispositivo* individual).
- **Vetor**: quem estiver no alcance rádio pode (a) escutar as coordenadas em trânsito, e (b) forjar tramas LoRa com um `finUid` alheio, que o recetor reencaminha para o backend como legítimas.
- **Impacto**: fuga de localização no trajeto rádio + injeção de posições falsas (spoofing) que disparam/suprimem alertas de segurança — numa app de *segurança de vida*, um alerta suprimido é grave.
- **Recomendação**: ativar encriptação de sessão LoRa (AES-128, ex. via LoRaWAN) **e** autenticar cada trama (MIC/assinatura por dispositivo com chave por-quilha), para que o backend possa rejeitar posições não assinadas pelo dispositivo dono do `finUid`. Como o firmware não está no repo, **confirmar** com o Miguel o que já existe antes de assumir.

### F6 — Sem revogação/rotação de token (logout real, invalidação em troca de password) · **ALTO**
JWT stateless com validade de **7 dias** ([authController.js:6](backend/src/controllers/authController.js)); não há blacklist nem endpoint de logout no servidor (o "logout" só apaga o `localStorage`, [useAuthStore.js:25-28](frontend/src/stores/useAuthStore.js)). O `changePassword` **não** invalida tokens já emitidos ([userController.js:24-38](backend/src/controllers/userController.js)).
- **Vetor**: um token roubado (ver F1/F7) continua válido 7 dias mesmo que a vítima troque a password. Não há forma de expulsar uma sessão comprometida.
- **Recomendação**: reduzir expiração + refresh tokens, ou manter um `tokenVersion`/`passwordChangedAt` no `User` e rejeitar tokens emitidos antes da última troca de password. Adicionar mecanismo de revogação.

### F7 — Sem cabeçalhos de segurança (helmet) · **MÉDIO**
Nenhum `helmet` nem cabeçalhos manuais ([server.js:39-45](backend/src/server.js)): faltam `X-Content-Type-Options`, `X-Frame-Options`/CSP, `Strict-Transport-Security`, etc.
- **Vetor**: clickjacking do frontend, MIME sniffing, ausência de HSTS reforça o risco de F1.
- **Recomendação**: adicionar `helmet()` no backend e uma CSP no frontend (mitiga também o risco de XSS→exfiltração de token de F8).

### F8 — Sem lockfile no backend (supply chain não determinística) · **MÉDIO**
O frontend tem `package-lock.json` versionado, mas **o backend não** (só existe `backend/package.json`, sem lock). Todas as dependências usam ranges `^` ([backend/package.json:14-24](backend/package.json)).
- **Vetor**: instalações resolvem versões diferentes ao longo do tempo; abre porta a *dependency confusion* e a puxar uma versão maliciosa/vulnerável de uma transitiva sem revisão.
- **Impacto**: builds não reprodutíveis; janela para introdução de código vulnerável na cadeia.
- **Recomendação**: commitar `backend/package-lock.json`, correr `npm audit` no CI, e fixar versões. *(Não consegui, nesta análise estática, correr `npm audit`; recomendo corrê-lo — ver §Dependências.)*

### F9 — Sem logging de auditoria / deteção · **BAIXO**
Não há registo de eventos de segurança (logins falhados, trocas de password, acessos admin). Sem trilho, um incidente é invisível.
- **Recomendação**: log estruturado de eventos sensíveis (sem dados pessoais em claro), com retenção.

---

# O QUE PODE MELHORAR
*(existe mas está fraco / frágil / mal feito)*

### M1 — Registo permite auto-atribuir o papel `lifeguard` · **ALTO**
O `register` aceita `role` do body e passa-o direto para `User.create` ([authController.js:12,19](backend/src/controllers/authController.js)); o schema permite `role: z.enum(['user','lifeguard'])` ([auth.js:14](backend/src/routes/auth.js)).
- **Vetor**: qualquer pessoa faz `POST /api/auth/register` com `"role":"lifeguard"` e obtém um papel privilegiado sem qualquer aprovação.
- **Impacto atual**: **limitado**, porque hoje nenhum endpoint do backend está protegido com `authorize('lifeguard')` — o dashboard de nadador-salvador é só client-side ([RoleRoute.jsx:9](frontend/src/components/auth/RoleRoute.jsx)). Mas é uma **escalada de privilégios latente**: no momento em que existir um endpoint de nadador-salvador (ex.: ver localização de todos os banhistas), esta porta passa a dar acesso a dados de terceiros. `admin` felizmente **não** é auto-atribuível (fora do enum) — isso está bem.
- **Recomendação**: remover `role` do schema de registo; atribuir sempre `'user'`. Papéis privilegiados só por promoção feita por um admin autenticado.

### M2 — Autenticação M2M por chave única estática + `finUid` como identidade · **ALTO**
Todos os dispositivos partilham a mesma `M2M_API_KEY` ([apiKey.js:8](backend/src/middleware/apiKey.js)), e a identidade do surfista deriva apenas do `finUid` enviado no corpo ([trackingController.js:15-18](backend/src/controllers/trackingController.js)). O `finUid` é uma string sem formato imposto ([Fin.js:10-14](backend/src/models/Fin.js)).
- **Vetor**: quem obtiver a chave (ver F1/F3, ou de um recetor físico na praia) pode injetar posições para **qualquer** `finUid` que consiga adivinhar/observar — falsificando o percurso, disparando alarmes falsos ou mascarando uma saída real de zona segura. A comparação da chave usa `!==` (não é constant-time, mas o risco de timing aqui é secundário face ao resto).
- **Recomendação**: chave por-dispositivo (ou par HMAC por-quilha) em vez de uma partilhada; validar que o `finUid` corresponde ao dispositivo autenticado; considerar assinatura das mensagens (liga-se a F5). No mínimo, permitir rotação da chave sem redeploy.

### M3 — `pairFin`: reivindicar qualquer quilha sem dono conhecendo o `finUid` · **MÉDIO**
`POST /api/fins/pair` associa ao utilizador atual qualquer quilha cujo `userId` seja `NULL` ([finController.js:24-43](backend/src/controllers/finController.js)).
- **Vetor**: um atacante que descubra/enumere um `finUid` ainda não emparelhado reclama-o para si. A partir daí, a próxima sessão desse dispositivo fica associada à conta do atacante (roubo de dispositivo por software). Também permite enumeração: a resposta distingue "não encontrada" de "já associada a outro" ([finController.js:29,34](backend/src/controllers/finController.js)), revelando quais `finUid` existem.
- **Recomendação**: emparelhamento com prova de posse (código impresso na quilha / botão físico / código de ativação único), não apenas o `finUid`. Uniformizar mensagens para não revelar existência.

### M4 — `NODE_ENV=development` no Docker → fuga de informação nos logs e nas respostas · **ALTO**
O `docker-compose.yaml:31` fixa `NODE_ENV=development`. Consequências:
- Respostas de erro incluem **stack trace** ao cliente ([errorHandler.js:23](backend/src/middleware/errorHandler.js)).
- O Sequelize faz `logging: console.log` de **todo o SQL** ([database.js:11](backend/src/config/database.js)) — incluindo INSERTs com **coordenadas GPS** e hashes de password nos logs do processo.
- `sequelize.sync({ alter: true })` corre em cada arranque ([database.js:31](backend/src/config/database.js)) — altera o schema automaticamente (risco de perda/alteração de dados se levado a produção).
- **Vetor**: stack traces ajudam o atacante a mapear internals; logs com localização são uma segunda superfície de fuga de dados sensíveis (quem acede aos logs vê onde as pessoas estiveram).
- **Recomendação**: `NODE_ENV=production` em produção; garantir `logging: false` e nunca devolver `stack` fora de dev; migrações versionadas em vez de `alter: true`.

### M5 — Token JWT em `localStorage` · **MÉDIO**
O token é lido/escrito em `localStorage` ([api.js:14](frontend/src/services/api.js); [useAuthStore.js:6](frontend/src/stores/useAuthStore.js); confirmado como decisão em [docs/ARCHITECTURE.md:193,250](docs/ARCHITECTURE.md)).
- **Vetor**: qualquer XSS (próprio ou via dependência comprometida — reforçado por F8) lê o token e exfiltra-o; combinado com a validade de 7 dias e a ausência de revogação (F6), dá controlo prolongado da conta.
- **Recomendação**: preferir cookie `HttpOnly` + `Secure` + `SameSite` para o token, com proteção CSRF; ou, mantendo `localStorage`, mitigar com CSP forte (F7) e expiração curta.

### M6 — Rotas de escrita sem `validate()` · **BAIXO**
`PUT /api/fins/:id` ([fins.js:21](backend/src/routes/fins.js)) e `PUT /api/users/profile` ([users.js:14](backend/src/routes/users.js)) leem `req.body` diretamente. O `updateProfile` está protegido por uma **allowlist** de campos ([userController.js:3-14](backend/src/controllers/userController.js)) — bom; mas `updateFin` aceita `name`/`status` sem validação de tipo/enum ([finController.js:86-89](backend/src/controllers/finController.js)) (embora limitado ao dono do recurso).
- **Vetor**: baixo — sem mass-assignment perigoso graças à allowlist e ao scoping por `userId`; risco é sobretudo de dados inconsistentes.
- **Recomendação**: adicionar schema Zod também a estas rotas por consistência e robustez.

### M7 — Política de password fraca · **BAIXO**
Mínimo de 6 caracteres, sem requisitos de complexidade nem verificação contra listas de passwords comuns ([auth.js:12](backend/src/routes/auth.js); [User.js:23](backend/src/models/User.js)).
- **Vetor**: amplia a eficácia do brute-force (F4).
- **Recomendação**: mínimo 8–12, bloquear passwords comuns; o `bcrypt` a 12 rounds já está bom.

### M8 — CORS/Socket com origem configurável mas sem validação de robustez · **BAIXO**
CORS e Socket.io usam `FRONTEND_URL` com fallback para `localhost:5173` ([server.js:31,43](backend/src/server.js)) e `credentials: true`. Está correto para dev; o risco é operacional: se `FRONTEND_URL` ficar vazio/mal configurado em produção, cai no fallback de localhost (quebra) ou, se alguém puser `*` com `credentials`, abre a porta.
- **Recomendação**: validar no arranque que `FRONTEND_URL` está definido em produção e nunca combinar `*` com `credentials`.

### M9 — Dados de localização sem proteção em repouso · **MÉDIO**
As coordenadas ficam em claro no PostgreSQL (`TrackingPoint.location`, `Alert.location`) sem cifragem de coluna; o acesso à BD depende só da password (fraca, F3). Não há minimização/retenção definida.
- **Vetor**: comprometimento da BD (ou dos backups) expõe o histórico completo de localização de pessoas.
- **Impacto**: dado pessoal sensível (localização de indivíduos) — implicações de privacidade/RGPD.
- **Recomendação**: cifrar em repouso (ao nível do disco/BD no mínimo), definir política de retenção e minimização, e restringir/segregar o acesso à BD (não expor a porta 5432 publicamente — hoje está mapeada em [docker-compose.yaml:11-12](docker-compose.yaml)).

---

## Dependências com vulnerabilidades conhecidas
Não executei `npm audit` nesta auditoria (só análise estática). Observações:
- **Backend sem lockfile** (F8) — impossível fixar o grafo real de transitivas; recomendo `npm install && npm audit --production` e commitar o lock.
- Versões declaradas são recentes o suficiente para não terem CVEs *óbvios* conhecidos à cabeça (`express ^4.18`, `jsonwebtoken ^9`, `bcryptjs ^2.4`, `socket.io ^4.7`, `sequelize ^6.35`), mas os ranges `^` significam que a versão instalada pode divergir.
- **Ação recomendada**: correr `npm audit` em `backend/` e `frontend/` e integrar no CI. **Não afirmo ausência de vulnerabilidades** — apenas que não as validei dinamicamente.

---

## Resumo priorizado

> **A tabela abaixo está por corrigir**: F2, F7, F8, M4 e a nota de timing do M2
> são falsos (ver o aviso no topo) e não devem ser planeados como trabalho.

| # | Achado | Categoria | Prioridade |
|---|--------|-----------|------------|
| F1 | Sem TLS/HTTPS (API, socket, M2M em claro) | Falta | **Crítico** |
| F2 | Socket.io sem auth → fuga de localização por enumeração de salas | Falta | **Crítico** |
| F3 | Segredos fracos commitados + fallbacks hardcoded | Falta | **Crítico** |
| F4 | Sem rate limiting (brute-force login, flood M2M) | Falta | Alto |
| F5 | Ligação LoRa sem encriptação/autenticação confirmada | Falta | Alto |
| F6 | Sem revogação de token; troca de password não invalida | Falta | Alto |
| M1 | Registo auto-atribui papel `lifeguard` (escalada latente) | Melhorar | Alto |
| M2 | M2M com chave única partilhada + identidade só por `finUid` | Melhorar | Alto |
| M4 | `NODE_ENV=development` no Docker (stack traces, SQL/GPS em logs) | Melhorar | Alto |
| F7 | Sem cabeçalhos de segurança (helmet) | Falta | Médio |
| F8 | Backend sem lockfile (supply chain) | Falta | Médio |
| M3 | `pairFin` reivindica quilha sem dono só com `finUid` | Melhorar | Médio |
| M5 | Token em `localStorage` (exposto a XSS) | Melhorar | Médio |
| M9 | Localização sem proteção em repouso; porta 5432 exposta | Melhorar | Médio |
| F9 | Sem logging de auditoria | Falta | Baixo |
| M6 | Rotas de escrita sem `validate()` | Melhorar | Baixo |
| M7 | Política de password fraca (mín. 6) | Melhorar | Baixo |
| M8 | CORS/Socket sem validação de robustez em produção | Melhorar | Baixo |

**Três primeiras ações (maior redução de risco por esforço):**
1. **F3 + F1**: tirar segredos do repo, rodá-los, e pôr TLS à frente da API/socket. Sem isto, tudo o resto é escutável/forjável.
2. **F2**: autenticar o Socket.io e validar a posse das salas no servidor — fecha a fuga de localização de terceiros, que é o dado mais sensível da app.
3. **M1 + F4**: remover `role` do registo e adicionar rate limiting ao login. Baixo esforço, fecha escalada de privilégios e brute-force.

### Limitações desta análise (por honestidade)
- **Firmware do dispositivo/recetor LoRa não está no repositório** — a avaliação de F5/M2 no trajeto rádio é parcial; é preciso confirmar com o autor o que já está implementado no lado do hardware.
- **Não corri `npm audit`** nem testes dinâmicos — as conclusões sobre dependências são indicativas, não confirmadas.
