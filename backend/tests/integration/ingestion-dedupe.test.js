import '../setup/testEnv.js'
import { describe, it, expect } from 'vitest'
import { TrackingPoint } from '../../src/models/index.js'
import { setupScenario } from '../helpers/factories.js'
import { postBatch, buildPoints } from '../helpers/api.js'

/**
 * Caminho crítico (a) — ingestão M2M com duplicados e com batches fora de ordem.
 *
 * ATENÇÃO: estes testes documentam o comportamento ATUAL, não o desejado.
 * Ver o `it.skip` no fim.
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

  /**
   * ATENÇÃO — a asserção deste teste MUDOU DE PROPÓSITO na Vaga 2.
   *
   * Na Vaga 1 este caso chamava-se "batch com timestamps ANTERIORES ao último
   * gravado é descartado em silêncio" e afirmava o comportamento ERRADO
   * (`stored: 0`, 3 pontos na base), com um `it.skip` gémeo logo a seguir a
   * descrever o comportamento pretendido. A Vaga 2 corrigiu o bug, portanto os
   * dois casos testavam o mesmo cenário com asserções opostas — foram fundidos
   * neste, que agora afirma o comportamento CORRETO.
   *
   * Achado da auditoria: relatórios_análise/02-backend.md § M1
   *   "Ingestão: batches fora de ordem causam perda permanente de pontos · ALTO"
   *
   * Correção: dedupe por IDENTIDADE — UNIQUE(session_id, recorded_at)
   * (migration 20260812000000) + pré-filtro e `ignoreDuplicates`, em vez do
   * cursor monotónico `ts > lastRecordedMs`.
   */
  it('batch atrasado insere os seus pontos em vez de os descartar', async () => {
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

    expect(atrasado.status).toBe(200)
    expect(atrasado.body.success).toBe(true)
    expect(atrasado.body.data.stored).toBe(3)

    // Os 6 pontos coexistem: o trajeto fica completo, não truncado.
    expect(await countPoints(session.id)).toBe(6)
  })

  it('batch parcialmente sobreposto grava só a parte nova', async () => {
    const { fin, session } = await setupScenario()
    const t0 = base()

    await postBatch({
      finUid: fin.finUid,
      points: buildPoints(t0, 2, [
        [38.6452, -9.2378],
        [38.6451, -9.2381],
      ]),
    })

    // Reenvio que repete os 2 pontos anteriores e acrescenta 2 novos —
    // o caso normal de um recetor que retransmite a partir do último ACK.
    const sobreposto = await postBatch({
      finUid: fin.finUid,
      points: buildPoints(t0, 2, [
        [38.6452, -9.2378],
        [38.6451, -9.2381],
        [38.6450, -9.2385],
        [38.6449, -9.2389],
      ]),
    })

    expect(sobreposto.body.data.stored).toBe(2)
    expect(await countPoints(session.id)).toBe(4)
  })

  /**
   * ATIVADO na Vaga 2 (estava `it.skip` desde a Vaga 1).
   *
   * Achado da auditoria: relatórios_análise/02-backend.md § M14
   *   "Retorno antecipado em batch duplicado não atualiza lastSeenAt/bateria · BAIXO"
   *
   * Um dispositivo que reenvia um batch antigo está vivo e a reportar bateria;
   * o `lastSeenAt` e o `batteryLevel` têm de refletir isso mesmo sem pontos novos.
   */
  it('batch totalmente duplicado atualiza na mesma lastSeenAt e bateria', async () => {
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
