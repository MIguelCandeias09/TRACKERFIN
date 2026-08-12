# Dívida técnica registada

Coisas identificadas e **deliberadamente não corrigidas**, com a razão. Não é a
lista de tudo o que falta ao projeto — é a lista do que foi visto de perto,
avaliado, e adiado por uma razão concreta.

Última atualização: Vaga 3 de remediação (2026-08-12).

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

### Registo já não cria pedidos de nadador-salvador pendentes
O registo deixa de criar um pedido de nadador-salvador pendente, portanto o
admin perde a fila de aprovações e a promoção passa a ser feita fora de banda.

**Correção pendente no frontend:** remover a opção "nadador-salvador" do
`frontend/src/pages/Register.jsx`, que hoje promete algo que já não acontece.

A promoção existe e funciona — `PUT /api/admin/users/:id` com
`{ "role": "lifeguard" }`, restrita a admins autenticados — mas não tem controlo
no painel de admin, portanto hoje só é acessível por chamada direta à API.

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
  outra aplicação (MongoDB, endpoints inexistentes).
