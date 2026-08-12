import '../setup/testEnv.js'
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { Session } from '../../src/models/index.js'
import { sequelize } from '../setup/testDb.js'
import { setupScenario } from '../helpers/factories.js'
import { postBatch, buildPoints, endSession } from '../helpers/api.js'

/**
 * C2 — o fecho da sessão é UMA escrita, não duas.
 *
 * O `endSession` gravava as métricas num `update` e a meteorologia noutro. Entre
 * os dois havia duas chamadas HTTP ao IPMA: uma sessão podia ficar terminada com
 * métricas e sem meteorologia, ou o processo podia morrer no meio.
 *
 * A correção NÃO foi envolver os dois `update` numa transação — isso poria a
 * transação a atravessar as chamadas ao IPMA, segurando uma ligação de um pool
 * de 10 durante uma dependência externa. Buscou-se a meteorologia primeiro e
 * escreve-se uma vez só: um único UPDATE é atómico por definição, sem
 * transação nenhuma.
 */
describe('Fecho de sessão: uma só escrita', () => {
  const meteorologiaFalsa = () => {
    const hoje = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Lisbon' }).format(new Date())
    return vi.fn(async (url) => ({
      json: async () =>
        String(url).includes('oceanography')
          ? {
              forecastDate: hoje,
              data: [{ globalIdLocal: 1111026, waveHighMin: '1.0', waveHighMax: '2.0', totalSeaMin: '1.5', totalSeaMax: '2.5' }],
            }
          : {
              data: [{ forecastDate: hoje, tMin: '14', tMax: '22', classWindSpeed: 2, predWindDir: 'NO' }],
            },
    }))
  }

  let updates
  beforeEach(() => {
    updates = []
    sequelize.options.logging = (sql) => {
      if (/^Executing \(default\): UPDATE "sessions"/.test(sql)) updates.push(sql)
    }
  })
  afterEach(() => {
    sequelize.options.logging = false
    vi.unstubAllGlobals()
  })

  const fechar = async () => {
    const { fin, session, token } = await setupScenario()
    await postBatch({
      finUid: fin.finUid,
      points: buildPoints(new Date(Date.now() - 30 * 60_000), 2, [
        [38.645, -9.238, 5],
        [38.6451, -9.2381, 14],
        [38.6452, -9.2382, 3],
      ]),
    })
    updates = [] // ignora escritas da fase de preparação
    const res = await endSession(session.id, token)
    expect(res.status).toBe(200)
    return { res, session }
  }

  it('grava métricas e meteorologia num único UPDATE', async () => {
    vi.stubGlobal('fetch', meteorologiaFalsa())

    const { res } = await fechar()

    expect(updates, `esperava 1 UPDATE a sessions, houve ${updates.length}`).toHaveLength(1)

    // E o único UPDATE leva as duas coisas.
    const s = res.body.data.session
    expect(s.status).toBe('completed')
    expect(s.totalDistance).toBeGreaterThan(0)
    expect(s.weatherTemp).toBe(18) // (14 + 22) / 2
    expect(s.weatherWaveHeight).toBe(1.5)
  })

  it('com o IPMA em baixo, continua a ser um único UPDATE e a sessão fecha na mesma', async () => {
    vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new Error('IPMA em baixo'))))

    const { res, session } = await fechar()

    expect(updates).toHaveLength(1)

    const s = res.body.data.session
    expect(s.status).toBe('completed')
    expect(s.totalDistance).toBeGreaterThan(0)
    expect(s.weatherTemp).toBeNull()

    // E ficou mesmo gravado assim.
    const gravada = await Session.findByPk(session.id)
    expect(gravada.status).toBe('completed')
    expect(gravada.weatherTemp).toBeNull()
  })

  /**
   * Com a ordem nova, um IPMA pendurado bloquearia o fecho inteiro — o `fetch`
   * do Node não tem timeout por omissão, e a quilha ficaria presa sem poder
   * abrir outra sessão. Daí o AbortSignal.timeout.
   */
  it('um IPMA que nunca responde não impede a sessão de fechar', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn((_url, opts) =>
        // Só resolve se o AbortSignal disparar; nunca por si próprio.
        new Promise((_, reject) => {
          opts?.signal?.addEventListener('abort', () => reject(new Error('abortado por timeout')))
        })
      )
    )

    const { res } = await fechar()

    expect(res.body.data.session.status).toBe('completed')
    expect(res.body.data.session.weatherTemp).toBeNull()
    expect(updates).toHaveLength(1)
  })
})
