import '../setup/testEnv.js'
import { describe, it, expect } from 'vitest'
import { Alert } from '../../src/models/index.js'
import { setupScenario } from '../helpers/factories.js'
import { postBatch, buildPoints } from '../helpers/api.js'

/**
 * Caminho crítico (c) — cooldown do alerta de bateria fraca.
 *
 * trackingController.js:6-7 — limiar 15%, cooldown de 30 min por sessão.
 */
describe('Alerta de bateria fraca: cooldown', () => {
  const base = () => new Date(Date.now() - 10 * 60_000)

  const batteryAlerts = (sessionId) =>
    Alert.findAll({ where: { sessionId, type: 'low_battery' }, order: [['id', 'ASC']] })

  const leg = (t0, offsetSec) =>
    buildPoints(new Date(t0.getTime() + offsetSec * 1000), 2, [
      [38.645, -9.2378],
      [38.645, -9.2381],
    ])

  it('dois batches consecutivos abaixo do limiar criam apenas UM alerta', async () => {
    const { fin, session } = await setupScenario()
    const t0 = base()

    const primeiro = await postBatch({ finUid: fin.finUid, batteryLevel: 12, points: leg(t0, 0) })
    expect(primeiro.status).toBe(200)
    expect(primeiro.body.data.batteryAlert).toBe(true)

    const segundo = await postBatch({ finUid: fin.finUid, batteryLevel: 10, points: leg(t0, 10) })
    expect(segundo.status).toBe(200)
    // Dentro da janela de cooldown → não dispara segundo alerta.
    expect(segundo.body.data.batteryAlert).toBe(false)

    const alerts = await batteryAlerts(session.id)
    expect(alerts).toHaveLength(1)
    expect(alerts[0].message).toContain('12%')

    // A bateria da quilha é na mesma atualizada em cada batch com pontos novos.
    await fin.reload()
    expect(fin.batteryLevel).toBe(10)
  })

  it('bateria acima do limiar não cria alerta', async () => {
    const { fin, session } = await setupScenario()
    const t0 = base()

    const res = await postBatch({ finUid: fin.finUid, batteryLevel: 16, points: leg(t0, 0) })
    expect(res.body.data.batteryAlert).toBe(false)
    expect(await batteryAlerts(session.id)).toHaveLength(0)
  })

  it('exatamente no limiar (15%) dispara alerta', async () => {
    const { fin, session } = await setupScenario()
    const t0 = base()

    const res = await postBatch({ finUid: fin.finUid, batteryLevel: 15, points: leg(t0, 0) })
    expect(res.body.data.batteryAlert).toBe(true)
    expect(await batteryAlerts(session.id)).toHaveLength(1)
  })

  it('o cooldown é por sessão — outra sessão tem o seu próprio alerta', async () => {
    const a = await setupScenario()
    const b = await setupScenario()
    const t0 = base()

    await postBatch({ finUid: a.fin.finUid, batteryLevel: 9, points: leg(t0, 0) })
    const outra = await postBatch({ finUid: b.fin.finUid, batteryLevel: 9, points: leg(t0, 0) })

    expect(outra.body.data.batteryAlert).toBe(true)
    expect(await batteryAlerts(a.session.id)).toHaveLength(1)
    expect(await batteryAlerts(b.session.id)).toHaveLength(1)
  })

  /**
   * ATIVADO na Vaga 2 (estava `it.skip` desde a Vaga 1).
   *
   * Achado da auditoria: relatórios_análise/02-backend.md § M14
   *   (retorno antecipado antes do update da quilha)
   *
   * Antes, um batch cujos pontos eram todos duplicados saía do controller antes
   * de chegar à lógica de bateria: o dispositivo podia estar a 5% que nem o
   * `batteryLevel` era atualizado nem o alerta era avaliado.
   */
  it('batch duplicado com bateria crítica avalia na mesma o alerta', async () => {
    const { fin, session } = await setupScenario()
    const t0 = base()
    const points = leg(t0, 0)

    // Primeiro envio com bateria saudável.
    await postBatch({ finUid: fin.finUid, batteryLevel: 90, points })
    // Reenvio do mesmo batch, agora com bateria crítica.
    const res = await postBatch({ finUid: fin.finUid, batteryLevel: 5, points })

    expect(res.body.data.batteryAlert).toBe(true)
    expect(await batteryAlerts(session.id)).toHaveLength(1)
  })
})
