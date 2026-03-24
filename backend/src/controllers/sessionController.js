import { Session, Fin, TrackingPoint, SafeZone, Alert } from '../models/index.js'
import { calculateDistance } from '../utils/geofencing.js'

export const startSession = async (req, res, next) => {
  try {
    const { finId, safeZoneId, latitude, longitude, notes } = req.validatedData

    // Verify fin belongs to user
    const fin = await Fin.findOne({
      where: { id: finId, userId: req.user.id },
    })
    if (!fin) {
      return res.status(404).json({ success: false, message: 'Quilha não encontrada ou não pertence ao utilizador' })
    }

    // Check for existing active session on this fin
    const activeSession = await Session.findOne({
      where: { finId, status: 'active' },
    })
    if (activeSession) {
      return res.status(409).json({ success: false, message: 'Já existe uma sessão ativa para esta quilha' })
    }

    // Verify safe zone if provided
    if (safeZoneId) {
      const zone = await SafeZone.findByPk(safeZoneId)
      if (!zone) {
        return res.status(404).json({ success: false, message: 'Zona segura não encontrada' })
      }
    }

    const startLocation = latitude && longitude
      ? { type: 'Point', coordinates: [longitude, latitude] }
      : null

    const session = await Session.create({
      userId: req.user.id,
      finId,
      safeZoneId: safeZoneId || null,
      startTime: new Date(),
      startLocation,
      notes,
    })

    // Notify via Socket.io
    const io = req.app.get('io')
    if (io) {
      io.to(`user:${req.user.id}`).emit('session:started', { sessionId: session.id })
    }

    res.status(201).json({ success: true, data: { session } })
  } catch (error) {
    next(error)
  }
}

export const endSession = async (req, res, next) => {
  try {
    const session = await Session.findOne({
      where: { id: req.params.id, userId: req.user.id, status: 'active' },
    })

    if (!session) {
      return res.status(404).json({ success: false, message: 'Sessão ativa não encontrada' })
    }

    // Calculate final metrics from tracking points
    const points = await TrackingPoint.findAll({
      where: { sessionId: session.id },
      order: [['recordedAt', 'ASC']],
    })

    let totalDistance = 0
    let maxSpeed = 0
    let totalSpeed = 0
    let speedCount = 0

    for (let i = 1; i < points.length; i++) {
      const prev = points[i - 1]
      const curr = points[i]

      const dist = await calculateDistance(
        prev.location.coordinates[0], prev.location.coordinates[1],
        curr.location.coordinates[0], curr.location.coordinates[1]
      )
      totalDistance += dist

      if (curr.speed) {
        if (curr.speed > maxSpeed) maxSpeed = curr.speed
        totalSpeed += curr.speed
        speedCount++
      }
    }

    await session.update({
      endTime: new Date(),
      status: 'completed',
      totalDistance,
      maxSpeed,
      avgSpeed: speedCount > 0 ? totalSpeed / speedCount : 0,
    })

    // Notify via Socket.io
    const io = req.app.get('io')
    if (io) {
      io.to(`session:${session.id}`).emit('session:ended', { sessionId: session.id })
    }

    res.json({ success: true, data: { session } })
  } catch (error) {
    next(error)
  }
}

export const getMySessions = async (req, res, next) => {
  try {
    const { status, limit = 20, offset = 0 } = req.query

    const where = { userId: req.user.id }
    if (status) where.status = status

    const sessions = await Session.findAndCountAll({
      where,
      include: [
        { model: Fin, as: 'fin', attributes: ['finUid', 'name'] },
        { model: SafeZone, as: 'safeZone', attributes: ['name'] },
      ],
      order: [['startTime', 'DESC']],
      limit: parseInt(limit),
      offset: parseInt(offset),
    })

    res.json({
      success: true,
      data: {
        sessions: sessions.rows,
        total: sessions.count,
        limit: parseInt(limit),
        offset: parseInt(offset),
      },
    })
  } catch (error) {
    next(error)
  }
}

export const getSession = async (req, res, next) => {
  try {
    const session = await Session.findOne({
      where: { id: req.params.id, userId: req.user.id },
      include: [
        { model: Fin, as: 'fin', attributes: ['finUid', 'name'] },
        { model: SafeZone, as: 'safeZone', attributes: ['name'] },
        { model: TrackingPoint, as: 'trackingPoints', order: [['recordedAt', 'ASC']] },
        { model: Alert, as: 'alerts', order: [['createdAt', 'DESC']] },
      ],
    })

    if (!session) {
      return res.status(404).json({ success: false, message: 'Sessão não encontrada' })
    }

    res.json({ success: true, data: { session } })
  } catch (error) {
    next(error)
  }
}
