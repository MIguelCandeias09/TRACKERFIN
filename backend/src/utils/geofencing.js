import sequelize from '../config/database.js'
import { QueryTypes } from 'sequelize'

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
 * Check a point against all active danger zones for a session.
 * Returns zones where the point is INSIDE the polygon (violations).
 * The polygon represents a danger zone — alert when the surfer enters it.
 */
export const checkZoneViolations = async (longitude, latitude, sessionId) => {
  const violations = await sequelize.query(
    `SELECT sz.id, sz.name
    FROM safe_zones sz
    INNER JOIN sessions s ON s.safe_zone_id = sz.id
    WHERE s.id = :sessionId
      AND sz.is_active = true
      AND sz.alerts_enabled = true
      AND ST_Contains(
        sz.geometry,
        ST_SetSRID(ST_MakePoint(:longitude, :latitude), 4326)
      )`,
    {
      replacements: { longitude, latitude, sessionId },
      type: QueryTypes.SELECT,
    }
  )
  return violations
}

/**
 * Calculate distance between two points using PostGIS (returns meters)
 */
export const calculateDistance = async (lon1, lat1, lon2, lat2) => {
  const [result] = await sequelize.query(
    `SELECT ST_DistanceSphere(
      ST_MakePoint(:lon1, :lat1),
      ST_MakePoint(:lon2, :lat2)
    ) as distance`,
    {
      replacements: { lon1, lat1, lon2, lat2 },
      type: QueryTypes.SELECT,
    }
  )
  return result?.distance || 0
}
