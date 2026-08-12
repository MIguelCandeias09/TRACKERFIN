import rateLimit, { MemoryStore, ipKeyGenerator } from 'express-rate-limit'

/**
 * Limitadores de caudal da API, num módulo próprio para (a) o `server.js` não
 * ter de conhecer as constantes e (b) os testes poderem repor os contadores
 * entre casos — um MemoryStore vive na memória do processo e não é afetado
 * pelo TRUNCATE da base de dados.
 */

/** Prefixo montado do endpoint M2M. Uma só fonte de verdade: o `server.js`
 *  monta o limitador aqui e o `generalLimiter` isenta exatamente este caminho. */
export const M2M_MOUNT = '/api/m2m'

/**
 * Teto da ingestão, por QUILHA e por minuto.
 *
 * Dimensionamento: o ESP32 acumula ~10s de posições e envia um batch de cada
 * vez (ver routes/tracking.js e scripts/simulate-gps.js), o que dá 6 pedidos
 * por minuto em regime normal. 60/min é 10× essa cadência — folga de sobra para
 * retransmissões LoRa e para o recetor recuperar de um corte de rede, e ainda
 * assim um travão contra flood (no pior caso 60 batches × 120 pontos/min por
 * quilha registada, e uma quilha desconhecida nem passa do 404 do controller).
 */
export const M2M_LIMIT = Number(process.env.M2M_RATE_LIMIT_MAX) || 60
export const M2M_WINDOW_MS = Number(process.env.M2M_RATE_LIMIT_WINDOW_MS) || 60_000

/**
 * Teto de pedidos M2M FALHADOS, por IP e por minuto.
 *
 * O limitador por quilha só pode correr depois da autenticação (senão qualquer
 * anónimo esgotava a quota de uma quilha alheia — ver `m2mLimiter`), mas isso
 * deixaria os pedidos com chave inválida sem teto nenhum, porque o limitador
 * geral isenta este caminho. Esta camada tapa esse buraco: conta só o que falha
 * (`skipSuccessfulRequests` devolve a ficha quando a resposta é < 400), portanto
 * a ingestão legítima nunca lhe toca, por muito volumosa que seja.
 *
 * Apanha também a sondagem de `finUid` (404 do controller) e corpos malformados.
 */
export const M2M_AUTH_FAILURE_LIMIT = Number(process.env.M2M_AUTH_FAILURE_MAX) || 30

/** Teto do resto da API, por IP. */
export const GENERAL_LIMIT = 300
const GENERAL_WINDOW_MS = 15 * 60 * 1000

const stores = []
const trackedStore = () => {
  const store = new MemoryStore()
  stores.push(store)
  return store
}

/** Repõe todos os contadores. Usado pelo setup dos testes; não usar em runtime. */
export const resetRateLimiters = async () => {
  for (const store of stores) await store.resetAll()
}

/**
 * O endpoint M2M tem de ficar de fora do teto geral (que é por IP).
 *
 * ATENÇÃO ao caminho: este middleware é montado com `app.use('/api', ...)`, e
 * dentro de um mount o Express reescreve `req.path` para o caminho RELATIVO
 * ('/m2m/tracking'), guardando o prefixo em `req.baseUrl`. A verificação
 * original era `req.path.startsWith('/api/m2m')`, que é sempre falsa — a
 * isenção nunca chegou a aplicar-se e a ingestão esteve limitada a 300
 * pedidos/15min por IP. Como todas as quilhas de uma praia entram pelo mesmo
 * recetor (mesmo IP), bastavam ~3 surfistas em batches de 10s para saturar o
 * balde e o 4º apanhar 429.
 *
 * Usa-se `originalUrl`, que é absoluto e independente do ponto de montagem.
 */
const isIngestionPath = (req) => {
  const path = (req.originalUrl || req.url || '').split('?')[0]
  return path === M2M_MOUNT || path.startsWith(`${M2M_MOUNT}/`)
}

/**
 * Chave da ingestão: a QUILHA, não o IP.
 *
 * Um teto por IP está errado por desenho aqui, porque agrega todas as quilhas
 * de uma praia no mesmo balde — um surfista a mais faria os outros levar 429.
 * O `finUid` vem do corpo (o `express.json()` já correu quando isto executa) e
 * é o mesmo identificador que o controller usa para encontrar a quilha.
 *
 * A chave é escolhida por quem faz o pedido, e por isso este limitador SÓ pode
 * correr depois do `authenticateApiKey` — ver a nota em `m2mLimiter`.
 *
 * Sem `finUid` (corpo malformado) cai-se para o IP, com o helper `ipKeyGenerator`
 * que normaliza IPv6 para /64 — sem ele, um atacante com um /64 teria um balde
 * novo por cada endereço.
 */
const m2mKeyGenerator = (req) => {
  const finUid = req.body?.finUid
  if (typeof finUid === 'string' && finUid.length > 0) return `fin:${finUid}`
  return `ip:${ipKeyGenerator(req.ip)}`
}

/** Anti brute-force nos endpoints de autenticação. */
export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  store: trackedStore(),
  message: { success: false, message: 'Demasiadas tentativas. Tenta novamente dentro de 15 minutos.' },
})

/** Teto generoso para o resto da API, por IP. A ingestão fica de fora. */
export const generalLimiter = rateLimit({
  windowMs: GENERAL_WINDOW_MS,
  limit: GENERAL_LIMIT,
  standardHeaders: true,
  legacyHeaders: false,
  skip: isIngestionPath,
  store: trackedStore(),
  message: { success: false, message: 'Demasiados pedidos. Tenta novamente mais tarde.' },
})

/**
 * Teto de falhas na ingestão, por IP. Montado NO CAMINHO /api/m2m, antes da
 * autenticação — é a única rede que os pedidos não autenticados têm.
 */
export const m2mAuthFailureLimiter = rateLimit({
  windowMs: M2M_WINDOW_MS,
  limit: M2M_AUTH_FAILURE_LIMIT,
  // Sem cabeçalhos: quem falha não precisa de saber quanto lhe resta, e assim
  // os cabeçalhos que o dispositivo legítimo vê são sempre os do `m2mLimiter`.
  standardHeaders: false,
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  keyGenerator: (req) => ipKeyGenerator(req.ip),
  store: trackedStore(),
  message: { success: false, message: 'Demasiados pedidos recusados. Tenta novamente mais tarde.' },
})

/**
 * Teto da ingestão M2M, por quilha.
 *
 * ORDEM CRÍTICA: tem de ser montado DEPOIS do `authenticateApiKey`, dentro do
 * router (routes/tracking.js), e não no `app.use` do caminho. A chave deste
 * limitador é o `finUid` que vem no corpo, ou seja, é escolhida por quem faz o
 * pedido: montado antes da autenticação, qualquer anónimo — sem chave nenhuma —
 * esgotava a quota da quilha que indicasse, e o dispositivo verdadeiro passava a
 * levar 429. Numa app de segurança isso é uma negação de serviço dirigida a um
 * surfista concreto: escolhe-se o `finUid` e desliga-se o rasto dele.
 */
export const m2mLimiter = rateLimit({
  windowMs: M2M_WINDOW_MS,
  limit: M2M_LIMIT,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: m2mKeyGenerator,
  store: trackedStore(),
  message: { success: false, message: 'Cadência de ingestão excedida para esta quilha.' },
})
