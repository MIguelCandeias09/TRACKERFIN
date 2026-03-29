import { SafeZone } from '../models/index.js'
import costaCaparicaZones from './costaCaparicaZones.js'

/**
 * Seeds the pre-defined global safe zones into the database.
 * Global zones have userId = null and are shared by all users.
 * Only inserts zones that don't already exist (matched by name).
 */
export async function seedGlobalZones() {
  let created = 0

  for (const zone of costaCaparicaZones) {
    // Check if zone already exists
    const existing = await SafeZone.findOne({
      where: { name: zone.name, userId: null },
    })

    if (existing) continue

    // Close the polygon ring (PostGIS requires first === last)
    const ring = [...zone.coordinates]
    const first = ring[0]
    const last = ring[ring.length - 1]
    if (first[0] !== last[0] || first[1] !== last[1]) {
      ring.push([...first])
    }

    await SafeZone.create({
      userId: null, // global zone
      name: zone.name,
      description: zone.description,
      geometry: {
        type: 'Polygon',
        coordinates: [ring],
        crs: { type: 'name', properties: { name: 'EPSG:4326' } },
      },
      isActive: true,
      alertsEnabled: true,
      alertPush: true,
      alertEmail: true,
      alertSms: false,
    })

    created++
  }

  if (created > 0) {
    console.log(`🏖️  Seeded ${created} global safe zone(s)`)
  }
}
