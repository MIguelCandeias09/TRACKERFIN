import '../setup/testEnv.js'
import { describe, it, expect } from 'vitest'
import { Alert } from '../../src/models/index.js'
import { setupScenario } from '../helpers/factories.js'
import { postBatch, buildPoints } from '../helpers/api.js'

/**
 * Caminho crítico (b) — travessia da fronteira de uma zona de perigo.
 *
 * A zona é um quadrado centrado em (38.6450, -9.2400) com meia-aresta 0.002°:
 *   lat 38.6430 … 38.6470 | lon -9.2420 … -9.2380
 * Pontos com lon < -9.2420 estão FORA; lon entre -9.2420 e -9.2380 estão DENTRO.
 */
describe('Geofencing: entrada em zona de perigo', () => {
  const ZONE_AT = { lat: 38.645, lng: -9.24, halfSide: 0.002 }
  const base = () => new Date(Date.now() - 10 * 60_000)

  const zoneAlerts = (sessionId) =>
    Alert.findAll({ where: { sessionId, type: 'zone_enter' }, order: [['id', 'ASC']] })

  it('cria exatamente UM alerta ao entrar e permanecer na zona (não um por ponto)', async () => {
    const { fin, session, zone } = await setupScenario({ withZone: true, zoneAt: ZONE_AT })

    const res = await postBatch({
      finUid: fin.finUid,
      points: buildPoints(base(), 2, [
        [38.645, -9.245], // fora
        [38.645, -9.243], // fora
        [38.645, -9.241], // DENTRO — transição fora→dentro
        [38.645, -9.24], //  dentro
        [38.645, -9.239], // dentro
        [38.645, -9.2385], // dentro
      ]),
    })

    expect(res.status).toBe(200)
    expect(res.body.data.stored).toBe(6)
    expect(res.body.data.inDangerZone).toBe(true)
    // Uma única violação nova, apesar de quatro pontos dentro da zona.
    expect(res.body.data.violations).toBe(1)

    const alerts = await zoneAlerts(session.id)
    expect(alerts).toHaveLength(1)
    expect(alerts[0].safeZoneId).toBe(zone.id)
    expect(alerts[0].userId).toBe(session.userId)
    expect(alerts[0].message).toContain('zona de perigo')
  })

  it('não repete o alerta num batch seguinte com o surfista ainda dentro da zona', async () => {
    const { fin, session } = await setupScenario({ withZone: true, zoneAt: ZONE_AT })
    const t0 = base()

    // Batch 1: entra na zona.
    const primeiro = await postBatch({
      finUid: fin.finUid,
      points: buildPoints(t0, 2, [
        [38.645, -9.245], // fora
        [38.645, -9.241], // dentro
        [38.645, -9.24], //  dentro
      ]),
    })
    expect(primeiro.body.data.violations).toBe(1)

    // Batch 2: continua dentro — a continuidade entre batches é reconstruída a
    // partir do último ponto gravado (trackingController.js:70-74).
    const segundo = await postBatch({
      finUid: fin.finUid,
      points: buildPoints(new Date(t0.getTime() + 10_000), 2, [
        [38.645, -9.2395],
        [38.645, -9.239],
        [38.645, -9.2385],
      ]),
    })
    expect(segundo.body.data.violations).toBe(0)
    expect(segundo.body.data.inDangerZone).toBe(true)

    expect(await zoneAlerts(session.id)).toHaveLength(1)
  })

  it('volta a alertar se o surfista sair e reentrar na zona', async () => {
    const { fin, session } = await setupScenario({ withZone: true, zoneAt: ZONE_AT })

    const res = await postBatch({
      finUid: fin.finUid,
      points: buildPoints(base(), 2, [
        [38.645, -9.245], // fora
        [38.645, -9.241], // dentro  → alerta 1
        [38.645, -9.245], // fora
        [38.645, -9.241], // dentro  → alerta 2
      ]),
    })

    expect(res.body.data.violations).toBe(2)
    expect(await zoneAlerts(session.id)).toHaveLength(2)
  })

  /**
   * O ganho de segurança do A2 (Vaga 2), e a razão de ser da decisão D1.
   *
   * Antes, a entrada na zona vinha num batch atrasado → o batch era descartado
   * pelo cursor monotónico → o alerta NUNCA disparava. Agora os pontos entram, e
   * o estado "dentro/fora" é semeado a partir do antecessor CRONOLÓGICO do batch
   * (não da ponta do trajeto), portanto a transição fora→dentro é detetada no
   * instante certo. O alerta chega atrasado, que numa app de segurança é
   * incomparavelmente melhor do que não chegar.
   */
  it('batch atrasado com a entrada na zona dispara na mesma o alerta', async () => {
    const { fin, session } = await setupScenario({ withZone: true, zoneAt: ZONE_AT })
    const t0 = base()

    // Batch B chega primeiro: já dentro da zona, mas sem a transição — o ponto
    // que a produz está no batch A, que ainda vem a caminho.
    const primeiro = await postBatch({
      finUid: fin.finUid,
      points: buildPoints(new Date(t0.getTime() + 60_000), 2, [
        [38.645, -9.2395], // dentro
        [38.645, -9.239], //  dentro
      ]),
    })
    // Sem antecessor conhecido, o primeiro ponto dentro já conta como entrada.
    expect(primeiro.body.data.violations).toBe(1)

    // Batch A (anterior no tempo) chega tarde — retransmissão LoRa. Traz a
    // travessia real da fronteira.
    const atrasado = await postBatch({
      finUid: fin.finUid,
      points: buildPoints(t0, 2, [
        [38.645, -9.245], // fora
        [38.645, -9.243], // fora
        [38.645, -9.241], // DENTRO — a transição verdadeira
      ]),
    })

    expect(atrasado.body.data.stored).toBe(3)
    // Os pontos entram e a travessia é avaliada, em vez de desaparecer.
    expect(atrasado.body.data.violations).toBe(1)
    expect(await zoneAlerts(session.id)).toHaveLength(2)
  })

  it('sessão sem zona associada não gera alertas de geofencing', async () => {
    const { fin, session } = await setupScenario() // sem zona

    const res = await postBatch({
      finUid: fin.finUid,
      points: buildPoints(base(), 2, [
        [38.645, -9.241],
        [38.645, -9.24],
      ]),
    })

    expect(res.body.data.stored).toBe(2)
    expect(res.body.data.violations).toBe(0)
    expect(res.body.data.inDangerZone).toBe(false)
    expect(await zoneAlerts(session.id)).toHaveLength(0)
  })
})
