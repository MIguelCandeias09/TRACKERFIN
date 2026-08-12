# Dívida técnica registada

Coisas identificadas e **deliberadamente não corrigidas**, com a razão. Não é a
lista de tudo o que falta ao projeto — é a lista do que foi visto de perto,
avaliado, e adiado por uma razão concreta.

Última atualização: Vaga 2 de remediação (2026-08-11).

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

- **Desempenho** (Vaga 3): N+1 de queries geoespaciais em `checkZoneViolations`,
  chamado uma vez por ponto de cada batch; índices GiST em falta nas colunas
  PostGIS; índice solto em `tracking_points.recorded_at` agora redundante face à
  constraint composta.
- **Revogação de tokens** (§ F6): trocar a password não invalida os JWT já
  emitidos; não há logout do lado do servidor.
- **Observabilidade** (§ F9 / § F4 do backend): sem log de auditoria de eventos
  sensíveis e sem métricas — numa app de segurança, um incidente é hoje
  invisível.
- **Documentação divergente**: `docs/API.md` e `docs/ARCHITECTURE.md` descrevem
  outra aplicação (MongoDB, endpoints inexistentes).
