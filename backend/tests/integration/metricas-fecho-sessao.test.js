import '../setup/testEnv.js'
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { setupScenario } from '../helpers/factories.js'
import { postBatch, buildPoints, endSession } from '../helpers/api.js'

/**
 * D1 — métricas do fecho da sessão.
 *
 * O método antigo somava a distância com UMA query PostGIS por cada par de
 * pontos consecutivos: numa sessão de 7200 pontos, ~7199 idas à base de dados
 * ao fechar. Passa a ser uma só query com ST_MakeLine, e as velocidades por
 * agregação SQL.
 *
 * Mas a troca destapou um bug, e este ficheiro existe sobretudo por causa dele.
 * O cálculo das velocidades vivia DENTRO do loop das distâncias:
 *
 *     for (let i = 1; i < points.length; i++) { ... if (curr.speed) { ... } }
 *
 * O loop começa em `i = 1` porque uma distância precisa de dois pontos — mas
 * uma velocidade não precisa. O primeiro ponto nunca era contado. E
 * `if (curr.speed)` é falso para `speed === 0`, portanto os pontos parados eram
 * tratados como "sem leitura".
 *
 * Num tracker de surf isso não é um detalhe: estar parado à espera da onda é o
 * estado mais comum de todos. A velocidade média saía sistematicamente
 * inflacionada, para toda a gente.
 */
describe('Fecho de sessão: distância e velocidades', () => {
  const base = () => new Date(Date.now() - 30 * 60_000)

  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new Error('IPMA desativado nos testes'))))
  })
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  /** Haversine independente, para não validar a query com a própria query. */
  const haversine = (lat1, lon1, lat2, lon2) => {
    const R = 6371008.7714 // mesmo raio que o ST_DistanceSphere do PostGIS usa
    const rad = (d) => (d * Math.PI) / 180
    const dLat = rad(lat2 - lat1)
    const dLon = rad(lon2 - lon1)
    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLon / 2) ** 2
    return 2 * R * Math.asin(Math.sqrt(a))
  }

  const correr = async (coords) => {
    const { fin, session, token } = await setupScenario()
    const points = buildPoints(base(), 2, coords)
    const ingest = await postBatch({ finUid: fin.finUid, points })
    expect(ingest.body.data.stored).toBe(coords.length)

    const res = await endSession(session.id, token)
    expect(res.status).toBe(200)
    return res.body.data.session
  }

  it('conta o PRIMEIRO ponto na velocidade máxima e média', async () => {
    // O pico está no primeiro ponto. O método antigo começava em i = 1 e
    // devolvia maxSpeed = 4; o pico da sessão desaparecia do resumo.
    const s = await correr([
      [38.645, -9.238, 20],
      [38.6451, -9.2381, 0],
      [38.6452, -9.2382, 4],
    ])

    expect(s.maxSpeed).toBe(20)
    // (20 + 0 + 4) / 3 — o antigo dava 4, contando um único ponto.
    expect(s.avgSpeed).toBeCloseTo(8, 6)
  })

  it('conta os pontos parados (speed = 0) como leituras reais, não como ausentes', async () => {
    // Esperar pela onda é o estado mais comum de uma sessão de surf. Tratar
    // esses pontos como "sem leitura" inflaciona a média de toda a gente.
    const s = await correr([
      [38.645, -9.238, 0],
      [38.6451, -9.2381, 0],
      [38.6452, -9.2382, 0],
      [38.6453, -9.2383, 12],
    ])

    expect(s.maxSpeed).toBe(12)
    expect(s.avgSpeed).toBeCloseTo(3, 6) // (0+0+0+12)/4; o antigo dava 12
  })

  it('ignora leituras ausentes (speed NULL) sem as confundir com zero', async () => {
    // Sem `speed` no corpo e sem antecessor, o backend não consegue inferir a
    // velocidade do primeiro ponto: fica NULL. NULL é "não sabemos" e sai da
    // média; 0 é "parado" e entra. A distinção tem de sobreviver.
    const s = await correr([
      [38.645, -9.238], //        sem velocidade → NULL
      [38.6451, -9.2381, 10],
      [38.6452, -9.2382, 20],
    ])

    expect(s.maxSpeed).toBe(20)
    expect(s.avgSpeed).toBeCloseTo(15, 6) // (10+20)/2, o NULL não conta
  })

  it('a distância total bate certo com o Haversine calculado à parte', async () => {
    const coords = [
      [38.645, -9.238],
      [38.6455, -9.2385],
      [38.646, -9.239],
      [38.6462, -9.2402],
      [38.6448, -9.2411],
    ]
    const s = await correr(coords)

    let esperada = 0
    for (let i = 1; i < coords.length; i++) {
      esperada += haversine(coords[i - 1][0], coords[i - 1][1], coords[i][0], coords[i][1])
    }

    // 1 mm de tolerância em ~500 m: o que sobra é vírgula flutuante.
    expect(s.totalDistance).toBeCloseTo(esperada, 3)
  })

  it('uma sessão sem pontos fecha com métricas a zero em vez de rebentar', async () => {
    const { session, token } = await setupScenario()

    const res = await endSession(session.id, token)
    expect(res.status).toBe(200)

    const s = res.body.data.session
    expect(s.totalDistance).toBe(0)
    expect(s.maxSpeed).toBe(0)
    expect(s.avgSpeed).toBe(0)
    expect(s.wavesCaught).toBe(0)
    expect(s.status).toBe('completed')
  })

  it('uma sessão com um único ponto tem distância zero e a velocidade desse ponto', async () => {
    const s = await correr([[38.645, -9.238, 7]])

    expect(s.totalDistance).toBe(0) // ST_MakeLine de um ponto só não tem comprimento
    expect(s.maxSpeed).toBe(7)
    expect(s.avgSpeed).toBeCloseTo(7, 6)
  })
})
