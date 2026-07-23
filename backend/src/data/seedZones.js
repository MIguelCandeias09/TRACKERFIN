import { SafeZone } from '../models/index.js'
import costaCaparicaZones from './costaCaparicaZones.js'

/**
 * Seeds the pre-defined global danger zones into the database.
 * Global zones have userId = null and are shared by all users.
 * Updates geometry/description of existing zones if coordinates changed.
 */
export async function seedGlobalZones() {
  let created = 0

  for (const zone of costaCaparicaZones) {
    // Check if zone already exists
    const existing = await SafeZone.findOne({
      where: { name: zone.name, userId: null },
    })

    // Close the polygon ring (PostGIS requires first === last)
    const ring = [...zone.coordinates]
    const first = ring[0]
    const last = ring[ring.length - 1]
    if (first[0] !== last[0] || first[1] !== last[1]) {
      ring.push([...first])
    }

    const geometry = {
      type: 'Polygon',
      coordinates: [ring],
      crs: { type: 'name', properties: { name: 'EPSG:4326' } },
    }

    if (existing) {
      // Update geometry and description in case coordinates were changed
      await existing.update({ description: zone.description, geometry })
      continue
    }

    await SafeZone.create({
      userId: null, // global zone
      name: zone.name,
      description: zone.description,
      geometry,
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
