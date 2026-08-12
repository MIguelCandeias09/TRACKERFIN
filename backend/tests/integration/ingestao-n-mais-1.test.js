import '../setup/testEnv.js'
import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { sequelize } from '../setup/testDb.js'
import { setupScenario } from '../helpers/factories.js'
import { postBatch, buildPoints } from '../helpers/api.js'

/**
 * D2 — o custo da ingestão não pode crescer com o tamanho do batch.
 *
 * A ingestão fazia duas queries PostGIS POR PONTO: uma `ST_Contains` para o
 * geofencing e uma `ST_DistanceSphere` para derivar a velocidade. Com batches
 * de até 120 pontos são ~240 queries sequenciais dentro de um único pedido
 * HTTP, cada uma a segurar uma ligação de um pool de 10 — bastavam alguns
 * recetores LoRa em simultâneo para esgotar o pool e pôr a aplicação inteira à
 * espera.
 *
 * Este teste conta queries em vez de medir tempo: o tempo depende da máquina, o
 * número de idas à base de dados é uma propriedade do código. O que se afirma é
 * que ele NÃO ESCALA com o número de pontos — um batch dez vezes maior não pode
 * custar dez vezes mais viagens.
 */
describe('Ingestão: custo por batch não escala com o número de pontos', () => {
  let queries = []
  const registar = (sql) => queries.push(sql)

  beforeEach(() => {
    queries = []
    sequelize.options.logging = registar
  })
  afterEach(() => {
    sequelize.options.logging = false
  })

  const contar = (padrao) => queries.filter((q) => padrao.test(q)).length

  const enviarBatch = async (fin, n, zonaLng) => {
    // Trajeto reto que atravessa a zona a meio, para o geofencing ter trabalho
    // real (entradas e saídas), não apenas pontos todos fora.
    const coords = Array.from({ length: n }, (_, i) => [38.645, zonaLng - 0.006 + i * (0.012 / n)])
    const res = await postBatch({
      finUid: fin.finUid,
      points: buildPoints(new Date(Date.now() - 60 * 60_000), 2, coords),
    })
    expect(res.status).toBe(200)
    expect(res.body.data.stored).toBe(n)
    return res
  }

  it('avalia o geofencing do batch inteiro numa só query', async () => {
    const { fin } = await setupScenario({
      withZone: true,
      zoneAt: { lat: 38.645, lng: -9.24, halfSide: 0.002 },
    })

    await enviarBatch(fin, 40, -9.24)

    const contains = contar(/ST_Contains/i)
    expect(contains, `esperava 1 query de geofencing, houve ${contains}`).toBe(1)
  })

  it('não faz nenhuma query para calcular velocidades', async () => {
    const { fin } = await setupScenario({
      withZone: true,
      zoneAt: { lat: 38.645, lng: -9.24, halfSide: 0.002 },
    })

    await enviarBatch(fin, 40, -9.24)

    // O Haversine passou para JavaScript: é a mesma fórmula e o mesmo raio que
    // o ST_DistanceSphere usava, só que sem atravessar a ligação.
    expect(contar(/ST_DistanceSphere/i)).toBe(0)
  })

  it('um batch 4x maior não custa 4x mais idas à base de dados', async () => {
    const zonaAt = { lat: 38.645, lng: -9.24, halfSide: 0.002 }

    const pequeno = await setupScenario({ withZone: true, zoneAt: zonaAt })
    queries = []
    await enviarBatch(pequeno.fin, 10, -9.24)
    const nPequeno = queries.length

    const grande = await setupScenario({ withZone: true, zoneAt: zonaAt })
    queries = []
    await enviarBatch(grande.fin, 40, -9.24)
    const nGrande = queries.length

    // Antes: ~2 queries por ponto, portanto 10 → ~20 e 40 → ~80.
    // Agora o número é constante — o batch inteiro custa o mesmo, seja de 10 ou
    // de 40 pontos. Compara-se com igualdade estrita de propósito: qualquer
    // regressão que reintroduza uma query dentro do loop parte isto de imediato.
    expect(nGrande).toBe(nPequeno)
  })
})
