import { Op } from 'sequelize'
import { Fin, Session, TrackingPoint, Alert, User } from '../models/index.js'
import { checkZoneViolations, calculateDistance } from '../utils/geofencing.js'
import { notifyEmergencyContact } from '../utils/notifier.js'

const LOW_BATTERY_THRESHOLD = 15            // % a partir do qual se dispara alerta
const LOW_BATTERY_COOLDOWN_MS = 30 * 60_000 // 30 min entre alertas de bateria da mesma sessão
const FUTURE_TOLERANCE_MS = 60_000          // tolerância para desvios do relógio do device

/**
 * M2M endpoint - receives a BATCH of GPS points from the LoRa receiver on the beach.
 * Authenticated via API key (X-API-Key header), not JWT.
 *
 * Flow:
 * 1. Fin (on surfboard) buffers ~10s of timestamped GPS points and sends them via LoRa
 * 2. Receiver does a single HTTP POST with { finUid, batteryLevel?, points: [...] }
 * 3. Backend stores the points (preserving the GPS timestamps), checks geofencing across
 *    the batch, updates battery, and emits real-time updates
 *
 * Retrocompatível: um corpo de ponto único é normalizado para um batch de 1 ponto no schema.
 */
export const receiveTrackingData = async (req, res, next) => {
  try {
    const { finUid, batteryLevel, points } = req.validatedData

    // Find fin by hardware UID
    const fin = await Fin.findOne({ where: { finUid } })
    if (!fin) {
      return res.status(404).json({ success: false, message: 'Quilha não registada no sistema' })
    }

    // Find active session for this fin
    const session = await Session.findOne({
      where: { finId: fin.id, status: 'active' },
    })
    if (!session) {
      return res.status(404).json({ success: false, message: 'Sem sessão ativa para esta quilha' })
    }

    // Normalizar timestamps (ponto legado sem timestamp → hora do servidor), descartar
    // pontos com relógio no futuro, e ordenar cronologicamente.
    const serverNow = Date.now()
    const normalized = points
      .map((p) => ({ ...p, ts: p.timestamp ? new Date(p.timestamp) : new Date(serverNow) }))
      .filter((p) => !Number.isNaN(p.ts.getTime()) && p.ts.getTime() <= serverNow + FUTURE_TOLERANCE_MS)
      .sort((a, b) => a.ts - b.ts)

    // Último ponto já gravado — dá continuidade de velocidade/geofencing entre batches
    const prevPoint = await TrackingPoint.findOne({
      where: { sessionId: session.id },
      order: [['recordedAt', 'DESC']],
    })
    const lastRecordedMs = prevPoint ? new Date(prevPoint.recordedAt).getTime() : -Infinity

    // Dedupe/idempotência: ignorar pontos mais antigos que o último gravado
    // (ex.: o recetor reenvia um batch após uma falha de rede)
    const fresh = normalized.filter((p) => p.ts.getTime() > lastRecordedMs)

    if (fresh.length === 0) {
      return res.json({
        success: true,
        data: { stored: 0, violations: 0, lastPointId: prevPoint?.id ?? null, inDangerZone: false, batteryAlert: false },
      })
    }

    // Estado inicial para cálculo de velocidade e deteção de transições de zona
    let prevCoords = prevPoint ? prevPoint.location.coordinates : null // [lng, lat]
    let prevMs = prevPoint ? new Date(prevPoint.recordedAt).getTime() : null

    let prevInsideIds = new Set()
    if (session.safeZoneId && prevCoords) {
      const prevInside = await checkZoneViolations(prevCoords[0], prevCoords[1], session.id)
      prevInsideIds = new Set(prevInside.map((z) => z.id))
    }

    const rows = []
    const socketUpdates = []
    const newViolations = [] // { zone, latitude, longitude }
    let anyInDangerZone = false

    for (const p of fresh) {
      const { latitude, longitude } = p
      const ms = p.ts.getTime()

      // Velocidade: a do device tem prioridade; senão calcula-se com distância/Δt reais
      let speed = p.speed ?? null
      if (speed == null && prevCoords && prevMs != null) {
        const distMeters = await calculateDistance(prevCoords[0], prevCoords[1], longitude, latitude)
        const dt = (ms - prevMs) / 1000
        if (dt > 0) speed = (distMeters / dt) * 3.6 // m/s → km/h
      }

      rows.push({
        sessionId: session.id,
        location: { type: 'Point', coordinates: [longitude, latitude] },
        speed,
        altitude: p.altitude ?? null,
        recordedAt: p.ts,
      })
      socketUpdates.push({ latitude, longitude, speed, altitude: p.altitude ?? null, recordedAt: p.ts })

      // Geofencing — só alerta na TRANSIÇÃO de fora → dentro (apanha entradas a meio do batch)
      if (session.safeZoneId) {
        const violations = await checkZoneViolations(longitude, latitude, session.id)
        if (violations.length > 0) anyInDangerZone = true
        for (const zone of violations.filter((z) => !prevInsideIds.has(z.id))) {
          newViolations.push({ zone, latitude, longitude })
        }
        prevInsideIds = new Set(violations.map((z) => z.id))
      }

      prevCoords = [longitude, latitude]
      prevMs = ms
    }

    // Persistir todos os pontos de uma vez
    const created = await TrackingPoint.bulkCreate(rows, { returning: true })
    const lastPointId = created.length ? created[created.length - 1].id : (prevPoint?.id ?? null)

    // Persistir alertas de entrada em zona de perigo
    for (const { zone, latitude, longitude } of newViolations) {
      await Alert.create({
        sessionId: session.id,
        userId: session.userId,
        safeZoneId: zone.id,
        type: 'zone_enter',
        message: `Surfista entrou na zona de perigo "${zone.name}"`,
        location: { type: 'Point', coordinates: [longitude, latitude] },
      })
    }

    // Atualizar metadados da quilha (última vez vista + bateria)
    const lastTs = fresh[fresh.length - 1].ts
    const finUpdate = { lastSeenAt: lastTs }
    if (batteryLevel != null) finUpdate.batteryLevel = batteryLevel
    await fin.update(finUpdate)

    // Alerta de bateria fraca (com cooldown para não inundar a cada batch)
    let batteryAlert = null
    if (batteryLevel != null && batteryLevel <= LOW_BATTERY_THRESHOLD) {
      const recent = await Alert.findOne({
        where: {
          sessionId: session.id,
          type: 'low_battery',
          createdAt: { [Op.gte]: new Date(Date.now() - LOW_BATTERY_COOLDOWN_MS) },
        },
      })
      if (!recent) {
        batteryAlert = await Alert.create({
          sessionId: session.id,
          userId: session.userId,
          type: 'low_battery',
          message: `Bateria fraca na quilha "${fin.name || fin.finUid}" (${batteryLevel}%)`,
          location: rows.length ? rows[rows.length - 1].location : null,
        })
      }
    }

    // Emitir atualizações em tempo real
    const io = req.app.get('io')
    if (io) {
      // Um update por ponto, em ordem — o frontend desenha o trail ponto-a-ponto
      for (const u of socketUpdates) {
        io.to(`session:${session.id}`).emit('tracking:update', {
          sessionId: session.id,
          latitude: u.latitude,
          longitude: u.longitude,
          speed: u.speed,
          altitude: u.altitude,
          recordedAt: u.recordedAt,
        })
      }

      if (newViolations.length > 0) {
        // Zonas únicas e última posição da entrada (para o alerta agregado)
        const uniqueZones = [...new Map(newViolations.map((v) => [v.zone.id, v.zone])).values()]
        const last = newViolations[newViolations.length - 1]

        io.to(`user:${session.userId}`).emit('alert:zone_enter', {
          sessionId: session.id,
          violations: uniqueZones,
          latitude: last.latitude,
          longitude: last.longitude,
        })

        // Broadcast aos nadadores-salvadores de serviço (com identidade do surfista)
        const surfer = await User.findByPk(session.userId, {
          attributes: ['id', 'name', 'phone', 'emergencyContactName', 'emergencyContactPhone', 'emergencyContactEmail', 'notificationsEnabled'],
        })
        io.to('lifeguards').emit('alert:zone_enter', {
          sessionId: session.id,
          violations: uniqueZones,
          latitude: last.latitude,
          longitude: last.longitude,
          surfer: surfer ? { id: surfer.id, name: surfer.name, phone: surfer.phone } : null,
        })

        // Email ao contacto de emergência (fire-and-forget; nunca bloqueia o tracking)
        if (surfer) {
          for (const zone of uniqueZones) {
            notifyEmergencyContact(surfer, zone, { latitude: last.latitude, longitude: last.longitude })
          }
        }
      }

      if (batteryAlert) {
        const payload = { sessionId: session.id, finUid: fin.finUid, batteryLevel }
        io.to(`user:${session.userId}`).emit('alert:low_battery', payload)
        io.to('lifeguards').emit('alert:low_battery', payload)
      }
    }

    res.json({
      success: true,
      data: {
        stored: created.length,
        violations: newViolations.length,
        lastPointId,
        inDangerZone: anyInDangerZone,
        batteryAlert: !!batteryAlert,
      },
    })
  } catch (error) {
    next(error)
  }
}
