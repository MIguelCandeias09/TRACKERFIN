import { SafeZone } from '../models/index.js'

export const createZone = async (req, res, next) => {
  try {
    const { name, description, coordinates, alertsEnabled, alertPush, alertEmail, alertSms } = req.validatedData

    // coordinates is an array of [lng, lat] pairs forming a polygon
    // PostGIS requires the first and last point to be the same (closed ring)
    const ring = [...coordinates]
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

    const zone = await SafeZone.create({
      userId: req.user.id,
      name,
      description,
      geometry,
      alertsEnabled: alertsEnabled ?? true,
      alertPush: alertPush ?? true,
      alertEmail: alertEmail ?? true,
      alertSms: alertSms ?? false,
    })

    res.status(201).json({ success: true, data: { zone } })
  } catch (error) {
    next(error)
  }
}

export const getMyZones = async (req, res, next) => {
  try {
    const zones = await SafeZone.findAll({
      where: { userId: req.user.id },
      order: [['createdAt', 'DESC']],
    })

    res.json({ success: true, data: { zones } })
  } catch (error) {
    next(error)
  }
}

export const getZone = async (req, res, next) => {
  try {
    const zone = await SafeZone.findOne({
      where: { id: req.params.id, userId: req.user.id },
    })

    if (!zone) {
      return res.status(404).json({ success: false, message: 'Zona segura não encontrada' })
    }

    res.json({ success: true, data: { zone } })
  } catch (error) {
    next(error)
  }
}

export const updateZone = async (req, res, next) => {
  try {
    const zone = await SafeZone.findOne({
      where: { id: req.params.id, userId: req.user.id },
    })

    if (!zone) {
      return res.status(404).json({ success: false, message: 'Zona segura não encontrada' })
    }

    const { name, description, coordinates, isActive, alertsEnabled, alertPush, alertEmail, alertSms } = req.body

    if (coordinates) {
      const ring = [...coordinates]
      const first = ring[0]
      const last = ring[ring.length - 1]
      if (first[0] !== last[0] || first[1] !== last[1]) {
        ring.push([...first])
      }
      zone.geometry = {
        type: 'Polygon',
        coordinates: [ring],
        crs: { type: 'name', properties: { name: 'EPSG:4326' } },
      }
    }

    if (name !== undefined) zone.name = name
    if (description !== undefined) zone.description = description
    if (isActive !== undefined) zone.isActive = isActive
    if (alertsEnabled !== undefined) zone.alertsEnabled = alertsEnabled
    if (alertPush !== undefined) zone.alertPush = alertPush
    if (alertEmail !== undefined) zone.alertEmail = alertEmail
    if (alertSms !== undefined) zone.alertSms = alertSms

    await zone.save()

    res.json({ success: true, data: { zone } })
  } catch (error) {
    next(error)
  }
}

export const deleteZone = async (req, res, next) => {
  try {
    const zone = await SafeZone.findOne({
      where: { id: req.params.id, userId: req.user.id },
    })

    if (!zone) {
      return res.status(404).json({ success: false, message: 'Zona segura não encontrada' })
    }

    await zone.destroy()

    res.json({ success: true, message: 'Zona segura eliminada com sucesso' })
  } catch (error) {
    next(error)
  }
}
