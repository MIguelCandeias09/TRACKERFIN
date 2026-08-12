import '../setup/testEnv.js'
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { Fin, Alert, TrackingPoint } from '../../src/models/index.js'
import { setupScenario } from '../helpers/factories.js'
import { app, postBatch, buildPoints } from '../helpers/api.js'

/**
 * C1 — a ingestão escreve tudo ou não escreve nada.
 *
 * O `bulkCreate` dos pontos, a criação dos alertas e o `update` da quilha
 * corriam soltos. Uma falha a meio deixava estado parcial: pontos gravados sem
 * o alerta de zona correspondente, ou `lastSeenAt` a dizer que a quilha está
 * viva quando os pontos que o provavam não entraram.
 *
 * Numa aplicação de segurança o caso mau é concreto: os pontos que atravessam a
 * zona de perigo ficam gravados, o alerta que os acompanha não, e ninguém é
 * avisado — mas o rasto no mapa mostra o surfista lá dentro, como se estivesse
 * tudo bem.
 *
 * O segundo tema deste ficheiro é a ORDEM: o socket não pode emitir de dentro
 * da transação. Anunciar uma posição que ainda pode não ser gravada é pior do
 * que anunciá-la tarde.
 */
describe('Ingestão: atomicidade e ordem do socket', () => {
  const ZONE_AT = { lat: 38.645, lng: -9.24, halfSide: 0.002 }
  const base = () => new Date(Date.now() - 10 * 60_000)

  /** Espião de socket que regista o que foi emitido e o que a BD via nesse instante. */
  const espiaoIo = () => {
    const emitidos = []
    const visiveisNoMomento = []
    return {
      emitidos,
      visiveisNoMomento,
      io: {
        to(sala) {
          return {
            emit(evento, payload) {
              emitidos.push({ sala, evento, payload })
              // Contagem FORA da transação (ligação diferente do pool): se o
              // emit acontecesse antes do commit, isto veria zero.
              if (payload?.sessionId) {
                visiveisNoMomento.push(
                  TrackingPoint.count({ where: { sessionId: payload.sessionId } })
                )
              }
            },
          }
        },
      },
    }
  }

  let ioOriginal
  beforeEach(() => {
    ioOriginal = app.get('io')
  })
  afterEach(() => {
    app.set('io', ioOriginal)
    vi.restoreAllMocks()
  })

  it('uma falha ao gravar o alerta de zona não deixa os pontos gravados', async () => {
    const { fin, session } = await setupScenario({ withZone: true, zoneAt: ZONE_AT })
    const lastSeenAntes = fin.lastSeenAt
    const bateriaAntes = fin.batteryLevel

    // Rebenta exatamente no meio da escrita: os pontos já foram inseridos, o
    // alerta é o passo seguinte.
    vi.spyOn(Alert, 'create').mockRejectedValue(new Error('falha simulada a gravar o alerta'))

    const res = await postBatch({
      finUid: fin.finUid,
      batteryLevel: 55,
      points: buildPoints(base(), 2, [
        [38.645, -9.245], // fora
        [38.645, -9.241], // dentro → dispara a criação do alerta, que falha
        [38.645, -9.24],
      ]),
    })

    expect(res.status).toBe(500)

    // Nada ficou: nem os pontos, nem o alerta, nem os metadados da quilha.
    expect(await TrackingPoint.count({ where: { sessionId: session.id } })).toBe(0)
    expect(await Alert.count({ where: { sessionId: session.id } })).toBe(0)

    const recarregada = await Fin.findByPk(fin.id)
    expect(recarregada.lastSeenAt).toEqual(lastSeenAntes)
    expect(recarregada.batteryLevel).toEqual(bateriaAntes)
  })

  it('uma falha não emite nada pelo socket', async () => {
    const { fin } = await setupScenario({ withZone: true, zoneAt: ZONE_AT })
    const espiao = espiaoIo()
    app.set('io', espiao.io)

    vi.spyOn(Alert, 'create').mockRejectedValue(new Error('falha simulada'))

    await postBatch({
      finUid: fin.finUid,
      points: buildPoints(base(), 2, [
        [38.645, -9.245],
        [38.645, -9.241],
      ]),
    })

    // Emitir posições de uma transação que rebentou seria anunciar um trajeto
    // que não existe.
    expect(espiao.emitidos).toHaveLength(0)
  })

  it('emite só DEPOIS do commit — os pontos já estão visíveis quando o evento sai', async () => {
    const { fin, session } = await setupScenario({ withZone: true, zoneAt: ZONE_AT })
    const espiao = espiaoIo()
    app.set('io', espiao.io)

    const res = await postBatch({
      finUid: fin.finUid,
      points: buildPoints(base(), 2, [
        [38.645, -9.245],
        [38.645, -9.241],
        [38.645, -9.24],
      ]),
    })
    expect(res.status).toBe(200)
    expect(res.body.data.stored).toBe(3)

    const tracking = espiao.emitidos.filter((e) => e.evento === 'tracking:update')
    expect(tracking).toHaveLength(3)

    // No instante de cada emit, os três pontos já tinham de estar commitados e
    // visíveis a partir de outra ligação. Se o emit corresse dentro da
    // transação, estas contagens dariam 0.
    const contagens = await Promise.all(espiao.visiveisNoMomento)
    expect(contagens.length).toBeGreaterThan(0)
    for (const c of contagens) expect(c).toBe(3)

    expect(await Alert.count({ where: { sessionId: session.id, type: 'zone_enter' } })).toBe(1)
  })

  it('o caminho feliz continua a gravar tudo junto', async () => {
    const { fin, session } = await setupScenario({ withZone: true, zoneAt: ZONE_AT })

    const res = await postBatch({
      finUid: fin.finUid,
      batteryLevel: 8, // abaixo do limiar → alerta de bateria no mesmo pedido
      points: buildPoints(base(), 2, [
        [38.645, -9.245],
        [38.645, -9.241],
      ]),
    })

    expect(res.status).toBe(200)
    expect(res.body.data.stored).toBe(2)
    expect(res.body.data.violations).toBe(1)
    expect(res.body.data.batteryAlert).toBe(true)

    expect(await TrackingPoint.count({ where: { sessionId: session.id } })).toBe(2)
    expect(await Alert.count({ where: { sessionId: session.id } })).toBe(2) // zona + bateria
    expect((await Fin.findByPk(fin.id)).batteryLevel).toBe(8)
  })
})
