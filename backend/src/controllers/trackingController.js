import { Fin, Session, TrackingPoint, Alert } from '../models/index.js'
import { checkZoneViolations } from '../utils/geofencing.js'

/**
 * M2M endpoint - receives GPS data from the LoRa receiver on the beach.
 * Authenticated via API key (X-API-Key header), not JWT.
 *
 * Flow:
 * 1. Fin (on surfboard) sends GPS via LoRa to receiver (on beach)
 * 2. Receiver does HTTP POST to this endpoint with fin_uid + coordinates
 * 3. Backend stores the point, checks geofencing, emits real-time updates
 */
export const receiveTrackingData = async (req, res, next) => {
  try {
    const { finUid, latitude, longitude, speed, altitude } = req.validatedData

    // Find fin by hardware UID
    const fin = await Fin.findOne({ where: { finUid } })
    if (!fin) {
      return res.status(404).json({ success: false, message: 'Quilha não registada no sistema' })
    }

    // Update fin last seen timestamp
    await fin.update({ lastSeenAt: new Date() })

    // Find active session for this fin
    const session = await Session.findOne({
      where: { finId: fin.id, status: 'active' },
    })
    if (!session) {
      return res.status(404).json({ success: false, message: 'Sem sessão ativa para esta quilha' })
    }

    // Store tracking point with PostGIS geometry
    const point = await TrackingPoint.create({
      sessionId: session.id,
      location: { type: 'Point', coordinates: [longitude, latitude] },
      speed: speed || null,
      altitude: altitude || null,
      recordedAt: new Date(),
    })

    // Check geofencing violations (if session has a safe zone)
    let violations = []
    if (session.safeZoneId) {
      violations = await checkZoneViolations(longitude, latitude, session.id)

      // Create alert for each violated zone
      for (const zone of violations) {
        await Alert.create({
          sessionId: session.id,
          userId: session.userId,
          safeZoneId: zone.id,
          type: 'zone_exit',
          message: `Surfista saiu da zona segura "${zone.name}"`,
          location: { type: 'Point', coordinates: [longitude, latitude] },
        })
      }
    }

    // Emit real-time update via Socket.io
    const io = req.app.get('io')
    if (io) {
      // Send tracking update to anyone watching this session
      io.to(`session:${session.id}`).emit('tracking:update', {
        sessionId: session.id,
        latitude,
        longitude,
        speed,
        altitude,
        recordedAt: point.recordedAt,
      })

      // Send alert to user if zone violations detected
      if (violations.length > 0) {
        io.to(`user:${session.userId}`).emit('alert:zone_exit', {
          sessionId: session.id,
          violations,
          latitude,
          longitude,
        })
      }
    }

    res.json({
      success: true,
      data: {
        pointId: point.id,
        violations: violations.length,
      },
    })
  } catch (error) {
    next(error)
  }
}
