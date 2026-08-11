import '../setup/testEnv.js'
import { describe, it, expect } from 'vitest'
import { TrackingPoint } from '../../src/models/index.js'
import { setupScenario } from '../helpers/factories.js'
import { postBatch, buildPoints } from '../helpers/api.js'

/**
 * Caminho crítico (a) — ingestão M2M com duplicados e com batches fora de ordem.
 *
 * ATENÇÃO: estes testes documentam o comportamento ATUAL, não o desejado.
 * Ver os `it.skip` no fim.
 */
describe('Ingestão M2M: duplicados e pontos fora de ordem', () => {
  // Base de tempo no passado — o controller descarta timestamps acima de
  // serverNow + 60s (FUTURE_TOLERANCE_MS em trackingController.js:8).
  const base = () => new Date(Date.now() - 10 * 60_000)

  const countPoints = (sessionId) => TrackingPoint.count({ where: { sessionId } })

  it('grava um batch novo por inteiro', async () => {
    const { fin, session } = await setupScenario()
    const t0 = base()

    const res = await postBatch({
      finUid: fin.finUid,
      points: buildPoints(t0, 2, [
        [38.6452, -9.2378],
        [38.6451, -9.2381],
        [38.6450, -9.2385],
      ]),
    })

    expect(res.status).toBe(200)
    expect(res.body.data.stored).toBe(3)
    expect(await countPoints(session.id)).toBe(3)
  })

  it('reenvio do MESMO batch não duplica pontos (idempotência)', async () => {
    const { fin, session } = await setupScenario()
    const t0 = base()
    const points = buildPoints(t0, 2, [
      [38.6452, -9.2378],
      [38.6451, -9.2381],
      [38.6450, -9.2385],
    ])

    const first = await postBatch({ finUid: fin.finUid, points })
    expect(first.body.data.stored).toBe(3)

    // O recetor da praia reenvia o batch após uma falha de rede.
    const second = await postBatch({ finUid: fin.finUid, points })
    expect(second.status).toBe(200)
    expect(second.body.data.stored).toBe(0)

    expect(await countPoints(session.id)).toBe(3)
  })

  it('batch com timestamps ANTERIORES ao último gravado é descartado em silêncio', async () => {
    const { fin, session } = await setupScenario()
    const t0 = base()

    // Batch B (mais recente) chega primeiro.
    const recente = await postBatch({
      finUid: fin.finUid,
      points: buildPoints(t0, 2, [
        [38.6452, -9.2378],
        [38.6451, -9.2381],
        [38.6450, -9.2385],
      ]),
    })
    expect(recente.body.data.stored).toBe(3)

    // Batch A (mais antigo) chega depois — reordenação de rede / retransmissão LoRa.
    const atrasado = await postBatch({
      finUid: fin.finUid,
      points: buildPoints(new Date(t0.getTime() - 30_000), 2, [
        [38.6460, -9.2360],
        [38.6459, -9.2364],
        [38.6458, -9.2368],
      ]),
    })

    // COMPORTAMENTO ATUAL: a dedup é por cursor monotónico
    // (`ts > lastRecordedMs`, trackingController.js:57), logo TODOS os pontos
    // do batch atrasado são perdidos — sem erro, sem aviso, HTTP 200.
    expect(atrasado.status).toBe(200)
    expect(atrasado.body.success).toBe(true)
    expect(atrasado.body.data.stored).toBe(0)

    // Ficam apenas os 3 pontos do batch recente. Os 3 do batch atrasado
    // desapareceram permanentemente.
    expect(await countPoints(session.id)).toBe(3)
  })

  /**
   * COMPORTAMENTO PRETENDIDO — ativar na Vaga 3, quando o bug for corrigido.
   *
   * Achado da auditoria: relatórios_análise/02-backend.md § M1
   *   "Ingestão: batches fora de ordem causam perda permanente de pontos · ALTO"
   *   (trackingController.js:53-57)
   *
   * Correção prevista: deduplicar por IDENTIDADE do ponto — UNIQUE(session_id,
   * recorded_at) no schema + bulkCreate({ ignoreDuplicates: true }) — em vez do
   * cursor `>`. Um batch antigo que chega tarde passa a inserir os seus pontos;
   * o geofencing tem então de reavaliar a janela afetada, não só a ponta.
   */
  it.skip('[Vaga 3] batch atrasado deve inserir os seus pontos em vez de os descartar', async () => {
    const { fin, session } = await setupScenario()
    const t0 = base()

    await postBatch({
      finUid: fin.finUid,
      points: buildPoints(t0, 2, [
        [38.6452, -9.2378],
        [38.6451, -9.2381],
        [38.6450, -9.2385],
      ]),
    })

    const atrasado = await postBatch({
      finUid: fin.finUid,
      points: buildPoints(new Date(t0.getTime() - 30_000), 2, [
        [38.6460, -9.2360],
        [38.6459, -9.2364],
        [38.6458, -9.2368],
      ]),
    })

    expect(atrasado.body.data.stored).toBe(3)
    expect(await countPoints(session.id)).toBe(6)
  })

  /**
   * COMPORTAMENTO PRETENDIDO — ativar na Vaga 3.
   *
   * Achado da auditoria: relatórios_análise/02-backend.md § M14
   *   "Retorno antecipado em batch duplicado não atualiza lastSeenAt/bateria · BAIXO"
   *   (trackingController.js:59-64, antes do update em :132-136)
   *
   * Um dispositivo que reenvia um batch antigo está vivo e a reportar bateria;
   * o `lastSeenAt` e o `batteryLevel` deviam refletir isso mesmo sem pontos novos.
   */
  it.skip('[Vaga 3] batch totalmente duplicado deve na mesma atualizar lastSeenAt e bateria', async () => {
    const { fin } = await setupScenario()
    const t0 = base()
    const points = buildPoints(t0, 2, [
      [38.6452, -9.2378],
      [38.6451, -9.2381],
    ])

    await postBatch({ finUid: fin.finUid, batteryLevel: 80, points })
    await postBatch({ finUid: fin.finUid, batteryLevel: 55, points })

    await fin.reload()
    expect(fin.batteryLevel).toBe(55)
  })
})
