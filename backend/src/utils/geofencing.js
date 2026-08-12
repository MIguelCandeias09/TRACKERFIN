import sequelize from '../config/database.js'
import { QueryTypes } from 'sequelize'

/**
 * Raio da Terra que o PostGIS usa no `ST_DistanceSphere` para SRID 4326 (raio
 * médio do esferoide WGS84).
 *
 * Está aqui como constante e não como 6371000 arredondado porque é o que faz o
 * Haversine em JavaScript devolver o MESMO valor que a base de dados devolvia
 * antes — verificado a 11 dígitos significativos. Com 6371000 o desvio seria de
 * 0,00014 %: irrelevante na prática, mas seria uma divergência gratuita entre
 * dois caminhos que devem concordar.
 */
const RAIO_TERRA_M = 6371008.7714

/**
 * Check if a point is inside a safe zone polygon using PostGIS ST_Contains
 */
export const isPointInZone = async (longitude, latitude, zoneId) => {
  const [result] = await sequelize.query(
    `SELECT ST_Contains(
      geometry,
      ST_SetSRID(ST_MakePoint(:longitude, :latitude), 4326)
    ) as is_inside
    FROM safe_zones
    WHERE id = :zoneId AND is_active = true`,
    {
      replacements: { longitude, latitude, zoneId },
      type: QueryTypes.SELECT,
    }
  )
  return result?.is_inside || false
}

/**
 * Distância em metros entre dois pontos, em JavaScript.
 *
 * Substitui uma ida à base de dados por ponto. A ingestão chamava
 * `ST_DistanceSphere` uma vez por cada ponto do batch só para derivar a
 * velocidade: com batches de até 120 pontos eram até 120 queries sequenciais
 * num só pedido HTTP, cada uma a prender uma ligação de um pool de 10.
 *
 * É a mesma fórmula que o PostGIS aplica (grande círculo sobre esfera), com o
 * mesmo raio — não é uma aproximação diferente, é o mesmo cálculo do lado certo
 * da ligação. O `scripts/simulate-gps.js` já fazia assim.
 */
export const haversineMeters = (lat1, lon1, lat2, lon2) => {
  const rad = (d) => (d * Math.PI) / 180
  const dLat = rad(lat2 - lat1)
  const dLon = rad(lon2 - lon1)
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLon / 2) ** 2
  return 2 * RAIO_TERRA_M * Math.asin(Math.sqrt(a))
}

/**
 * Avalia VÁRIOS pontos contra as zonas de perigo da sessão numa só query.
 *
 * Antes era uma query por ponto (`checkZoneViolations`), dentro do loop do
 * batch. Com 120 pontos eram 120 idas à base de dados em série, e ainda outras
 * 120 para as distâncias — ~240 num pedido só.
 *
 * Devolve um array com o mesmo comprimento e a mesma ordem de `pontos`: na
 * posição i estão as zonas que contêm o ponto i (array vazio se nenhuma). A
 * correspondência é por índice e não por coordenada de propósito — dois pontos
 * do batch podem ter exatamente as mesmas coordenadas, e continuam a ser dois
 * pontos distintos.
 *
 * @param {{longitude: number, latitude: number}[]} pontos
 * @param {number} sessionId
 * @returns {Promise<Array<Array<{id: number, name: string}>>>}
 */
export const checkZoneViolationsBatch = async (pontos, sessionId) => {
  if (pontos.length === 0) return []

  const linhas = await sequelize.query(
    `SELECT p.idx::int AS idx, sz.id, sz.name
       FROM unnest($1::float8[], $2::float8[]) WITH ORDINALITY AS p(lng, lat, idx)
       JOIN sessions s   ON s.id = $3::int
       JOIN safe_zones sz ON sz.id = s.safe_zone_id
      WHERE sz.is_active = true
        AND sz.alerts_enabled = true
        AND ST_Contains(sz.geometry, ST_SetSRID(ST_MakePoint(p.lng, p.lat), 4326))
      ORDER BY p.idx`,
    {
      bind: [pontos.map((p) => p.longitude), pontos.map((p) => p.latitude), sessionId],
      type: QueryTypes.SELECT,
    }
  )

  const porPonto = pontos.map(() => [])
  for (const { idx, id, name } of linhas) {
    // `WITH ORDINALITY` conta a partir de 1.
    porPonto[idx - 1].push({ id, name })
  }
  return porPonto
}

/**
 * Métricas agregadas de uma sessão, numa só query.
 *
 * O `endSession` somava a distância com uma query PostGIS por cada par de
 * pontos consecutivos — ~7199 idas à base de dados numa sessão de 2 horas.
 *
 * `use_spheroid => false` não é detalhe: põe o `ST_Length` a medir sobre a
 * mesma esfera que o `ST_DistanceSphere` usava, o que faz o valor novo bater
 * certo com o antigo até à vírgula flutuante (delta de 4e-7 m em 32 km). Com o
 * esferoide (o default) o desvio seria de 0,0026 % — pequeno, mas sistemático,
 * e criaria uma descontinuidade entre as sessões gravadas antes e depois.
 *
 * Sobre as velocidades: `max`/`avg` do SQL ignoram NULL e incluem 0, que é
 * exatamente a semântica correta — NULL é "não sabemos", 0 é "parado". O
 * `COALESCE` final só cobre a sessão em que NENHUM ponto trouxe velocidade,
 * onde se mantém o 0 que a coluna já tinha por omissão.
 */
export const calcularMetricasDaSessao = async (sessionId) => {
  const [m] = await sequelize.query(
    `SELECT
       COALESCE(ST_Length(ST_MakeLine(location ORDER BY recorded_at)::geography, false), 0) AS total_distance,
       COALESCE(max(speed), 0) AS max_speed,
       COALESCE(avg(speed), 0) AS avg_speed
     FROM tracking_points
     WHERE session_id = :sessionId`,
    { replacements: { sessionId }, type: QueryTypes.SELECT }
  )

  return {
    totalDistance: Number(m.total_distance),
    maxSpeed: Number(m.max_speed),
    avgSpeed: Number(m.avg_speed),
  }
}
