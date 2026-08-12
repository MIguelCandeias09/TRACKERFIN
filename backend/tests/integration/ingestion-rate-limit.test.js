import '../setup/testEnv.js'
import { describe, it, expect } from 'vitest'
import { setupScenario } from '../helpers/factories.js'
import { postBatch, buildPoints, app, request } from '../helpers/api.js'
import { M2M_LIMIT, GENERAL_LIMIT, M2M_AUTH_FAILURE_LIMIT } from '../../src/middleware/rateLimiters.js'

/**
 * Achado da auditoria: relatórios_análise/02-backend.md — ingestão sem limite
 * próprio, e a isenção do limitador geral partida (bug B1 da Vaga 1).
 *
 * `skip: (req) => req.path.startsWith('/api/m2m')` nunca era verdade: dentro de
 * `app.use('/api', ...)` o Express reescreve `req.path` para '/m2m/tracking'.
 * A ingestão ficava presa aos 300 pedidos/15min POR IP do limitador geral — e
 * como todas as quilhas de uma praia entram pelo mesmo recetor, partilhavam o
 * mesmo balde.
 */
describe('Ingestão M2M: rate limiting', () => {
  const base = () => new Date(Date.now() - 10 * 60_000)

  const leg = (t0, offsetSec) =>
    buildPoints(new Date(t0.getTime() + offsetSec * 1000), 2, [
      [38.645, -9.2378],
      [38.645, -9.2381],
    ])

  it('a ingestão não consome o balde do limitador geral', async () => {
    const { fin } = await setupScenario()
    const t0 = base()

    for (let i = 0; i < 3; i++) {
      const res = await postBatch({ finUid: fin.finUid, points: leg(t0, i * 10) })
      expect(res.status).toBe(200)
    }

    // O contador do limitador geral é por IP e é partilhado por toda a /api.
    // Se a isenção não funcionasse, os 3 envios acima teriam sido descontados e
    // sobrariam 296. A única coisa que pode contar é este próprio pedido.
    const health = await request(app).get('/api/health')
    expect(health.status).toBe(200)
    expect(health.headers['ratelimit-limit']).toBe(String(GENERAL_LIMIT))
    expect(health.headers['ratelimit-remaining']).toBe(String(GENERAL_LIMIT - 1))
  })

  it('quilhas diferentes têm baldes independentes', async () => {
    const a = await setupScenario()
    const b = await setupScenario()
    const t0 = base()

    // A quilha A esgota o seu limite por inteiro.
    for (let i = 0; i < M2M_LIMIT; i++) {
      const res = await postBatch({ finUid: a.fin.finUid, points: leg(t0, i * 10) })
      expect(res.status).toBe(200)
    }

    // A quilha B não pode ser penalizada por isso — mesmo IP, mesma praia,
    // mesmo recetor. É este o ponto todo de indexar por finUid e não por IP.
    const outra = await postBatch({ finUid: b.fin.finUid, points: leg(t0, 0) })
    expect(outra.status).toBe(200)
  })

  it('a mesma quilha acima do limite leva 429', async () => {
    const { fin } = await setupScenario()
    const t0 = base()

    for (let i = 0; i < M2M_LIMIT; i++) {
      const res = await postBatch({ finUid: fin.finUid, points: leg(t0, i * 10) })
      expect(res.status).toBe(200)
    }

    const excedido = await postBatch({ finUid: fin.finUid, points: leg(t0, M2M_LIMIT * 10) })
    expect(excedido.status).toBe(429)
    expect(excedido.body.success).toBe(false)
    expect(excedido.headers['ratelimit-limit']).toBe(String(M2M_LIMIT))
  })

  /**
   * O limitador por quilha é indexado por um valor que vem do CORPO do pedido,
   * portanto escolhido por quem o faz. Montado antes do `authenticateApiKey`
   * (como esteve), qualquer anónimo sem chave nenhuma esgotava a quota da quilha
   * que indicasse — e o recetor verdadeiro passava a levar 429. Numa app de
   * segurança é uma negação de serviço dirigida: escolhe-se o finUid da vítima
   * e desliga-se o rasto dela.
   */
  it('pedidos com chave inválida não consomem a quota da quilha', async () => {
    const { fin } = await setupScenario()
    const t0 = base()

    // Um atacante que conhece o finUid martela o endpoint sem chave válida.
    for (let i = 0; i < M2M_LIMIT; i++) {
      const ataque = await request(app)
        .post('/api/m2m/tracking')
        .set('x-api-key', 'chave-errada')
        .send({ finUid: fin.finUid, points: leg(t0, i * 10) })
      expect(ataque.status).toBe(403)
    }

    // Mesmo sem chave nenhuma.
    const semChave = await request(app)
      .post('/api/m2m/tracking')
      .send({ finUid: fin.finUid, points: leg(t0, 0) })
    expect(semChave.status).toBe(401)

    // A quilha legítima tem de manter o balde intacto: o limite inteiro,
    // não o que sobrou do ataque.
    for (let i = 0; i < M2M_LIMIT; i++) {
      const res = await postBatch({ finUid: fin.finUid, points: leg(t0, i * 10) })
      expect(res.status).toBe(200)
    }
  })

  it('rajada de pedidos recusados acaba travada por IP', async () => {
    const { fin } = await setupScenario()
    const t0 = base()

    // Com o limitador por quilha atrás da autenticação, os pedidos que falham
    // ficam a cargo do teto por IP — senão não teriam teto nenhum, porque o
    // limitador geral isenta este caminho.
    let ultimo
    for (let i = 0; i <= M2M_AUTH_FAILURE_LIMIT; i++) {
      ultimo = await request(app)
        .post('/api/m2m/tracking')
        .set('x-api-key', 'chave-errada')
        .send({ finUid: fin.finUid, points: leg(t0, i * 10) })
    }

    expect(ultimo.status).toBe(429)
  })
})
