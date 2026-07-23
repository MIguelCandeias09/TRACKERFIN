import { Op } from 'sequelize'
import { User, Fin, Session, SafeZone, Alert, TrackingPoint } from '../models/index.js'

/**
 * GET /api/lifeguard/overview
 * Vista operacional para nadadores-salvadores:
 * - Sessões ativas neste momento (quem está na água), com última posição conhecida
 * - Alertas de zona de perigo de hoje, com identificação do surfista
 */
export const getOverview = async (req, res, next) => {
  try {
    const today = new Date()
    today.setHours(0, 0, 0, 0)

    const [activeSessions, alertsToday] = await Promise.all([
      Session.findAll({
        where: { status: 'active' },
        include: [
          { model: User, as: 'user', attributes: ['id', 'name', 'phone', 'emergencyContactName', 'emergencyContactPhone'] },
          { model: Fin, as: 'fin', attributes: ['finUid', 'name'] },
          { model: SafeZone, as: 'safeZone', attributes: ['id', 'name'] },
        ],
        order: [['startTime', 'ASC']],
      }),
      Alert.findAll({
        where: { createdAt: { [Op.gte]: today } },
        include: [
          { model: User, as: 'user', attributes: ['id', 'name', 'phone'] },
          { model: SafeZone, as: 'safeZone', attributes: ['id', 'name'] },
        ],
        order: [['createdAt', 'DESC']],
        limit: 50,
      }),
    ])

    // Anexar a última posição conhecida de cada sessão ativa
    const sessionsWithPosition = await Promise.all(
      activeSessions.map(async (session) => {
        const lastPoint = await TrackingPoint.findOne({
          where: { sessionId: session.id },
          order: [['recordedAt', 'DESC']],
          attributes: ['location', 'speed', 'recordedAt'],
        })
        return {
          ...session.toJSON(),
          lastPosition: lastPoint
            ? {
                latitude: lastPoint.location.coordinates[1],
                longitude: lastPoint.location.coordinates[0],
                speed: lastPoint.speed,
                recordedAt: lastPoint.recordedAt,
              }
            : null,
        }
      })
    )

    res.json({
      success: true,
      data: { activeSessions: sessionsWithPosition, alertsToday },
    })
  } catch (error) {
    next(error)
  }
}
