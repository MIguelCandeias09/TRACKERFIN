import '../setup/testEnv.js'
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { setupScenario } from '../helpers/factories.js'
import { postBatch, buildPoints, endSession } from '../helpers/api.js'

/**
 * Caminho crítico (d) — contagem de ondas no fecho da sessão.
 *
 * sessionController.js:98-117 — uma "onda" abre quando a velocidade sobe a
 * >= 12 km/h, fecha quando desce a < 7 km/h, e só conta se durar >= 3 s.
 *
 * O `endSession` faz fetch ao IPMA para gravar a meteorologia; nos testes o
 * `fetch` global é substituído para o resultado não depender da rede. Isto não
 * altera lógica de negócio — o controller já trata a falha do IPMA como um
 * aviso e grava a sessão à mesma (sessionController.js:164-166).
 */
describe('Fecho de sessão: contagem de ondas', () => {
  const base = () => new Date(Date.now() - 30 * 60_000)

  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new Error('IPMA desativado nos testes'))))
  })
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  /** Envia um trajeto com velocidades controladas e fecha a sessão. */
  const runTrack = async (speeds, { stepSec = 2 } = {}) => {
    const { fin, session, token } = await setupScenario()
    // Coordenadas irrelevantes para a contagem de ondas (que só olha à
    // velocidade); mantêm-se num traçado curto e sem zona associada.
    const points = buildPoints(
      base(),
      stepSec,
      speeds.map((speed, i) => [38.645 + i * 0.0001, -9.238 - i * 0.0001, speed])
    )

    const ingest = await postBatch({ finUid: fin.finUid, points })
    expect(ingest.body.data.stored).toBe(speeds.length)

    const res = await endSession(session.id, token)
    expect(res.status).toBe(200)
    return res.body.data.session
  }

  it('conta duas ondas num trajeto com dois picos de velocidade sustentados', async () => {
    // t: 0  2  4   6   8   10 12 14 16  18  20  22 24  (segundos)
    //    ─── onda 1: t4→t10 (6s) ───     ─── onda 2: t16→t22 (6s) ───
    const s = await runTrack([2, 3, 15, 16, 14, 3, 2, 3, 18, 17, 15, 2, 3])

    expect(s.wavesCaught).toBe(2)
    expect(s.status).toBe('completed')
    expect(s.maxSpeed).toBe(18)
  })

  it('ignora um pico curto que não atinge a duração mínima', async () => {
    // Com passo de 1 s, o pico dura 1 s < WAVE_MIN_SEC (3 s).
    const s = await runTrack([2, 15, 3, 2], { stepSec: 1 })

    expect(s.wavesCaught).toBe(0)
  })

  it('conta a onda que ainda está aberta quando a sessão termina', async () => {
    // A velocidade nunca desce abaixo de 7 depois do take-off: a onda fica
    // "aberta" e é contada no fecho (sessionController.js:113-117).
    const s = await runTrack([2, 3, 14, 15, 16, 13])

    expect(s.wavesCaught).toBe(1)
  })

  it('trajeto sempre lento não conta nenhuma onda', async () => {
    const s = await runTrack([2, 3, 4, 5, 6, 5, 4])

    expect(s.wavesCaught).toBe(0)
    expect(s.totalDistance).toBeGreaterThan(0)
  })

  it('a histerese impede que oscilações entre 7 e 12 km/h contem como ondas', async () => {
    // Sobe a 13 (abre onda), desce a 8 (não fecha — 8 >= 7), sobe outra vez.
    // Só fecha no ponto a 4 km/h: uma única onda, não três.
    const s = await runTrack([2, 13, 8, 13, 9, 13, 4])

    expect(s.wavesCaught).toBe(1)
  })
})
