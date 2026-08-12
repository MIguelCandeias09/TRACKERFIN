import { User, Fin, Session, SafeZone, Alert } from '../models/index.js'
import { Op } from 'sequelize'

// GET /api/admin/stats
export const getStats = async (req, res, next) => {
  try {
    const today = new Date()
    today.setHours(0, 0, 0, 0)

    const [activeSessions, sessionsToday, totalUsers, totalFins, alertsToday] = await Promise.all([
      Session.count({ where: { status: 'active' } }),
      Session.count({ where: { startTime: { [Op.gte]: today } } }),
      User.count({ where: { isActive: true } }),
      Fin.count(),
      Alert.count({ where: { createdAt: { [Op.gte]: today } } }),
    ])

    res.json({ success: true, data: { activeSessions, sessionsToday, totalUsers, totalFins, alertsToday } })
  } catch (error) {
    next(error)
  }
}

// GET /api/admin/users
export const getAllUsers = async (req, res, next) => {
  try {
    const users = await User.findAll({
      attributes: { exclude: ['password'] },
      order: [['createdAt', 'DESC']],
    })
    res.json({ success: true, data: { users } })
  } catch (error) {
    next(error)
  }
}

// Papéis que um admin pode atribuir. 'admin' fica de fora de propósito: a
// promoção a administrador não passa pela API, faz-se pelo seed (npm run
// seed:admin) ou à mão na base de dados.
const PAPEIS_ATRIBUIVEIS = ['user', 'lifeguard']

// PUT /api/admin/users/:id — promover papel, aprovar lifeguard e/ou ativar/desativar conta
export const updateUserStatus = async (req, res, next) => {
  try {
    const user = await User.findByPk(req.params.id)
    if (!user) {
      return res.status(404).json({ success: false, message: 'Utilizador não encontrado' })
    }
    if (user.role === 'admin' && user.id !== req.user.id) {
      return res.status(403).json({ success: false, message: 'Não podes alterar outro administrador' })
    }

    const updates = {}
    // Único caminho para um papel privilegiado, agora que o registo já não
    // aceita `role` (ver authController.register). Um lifeguard promovido aqui
    // nasce por aprovar — a aprovação é um segundo ato deliberado do admin.
    if (req.body.role !== undefined) {
      if (!PAPEIS_ATRIBUIVEIS.includes(req.body.role)) {
        return res.status(400).json({
          success: false,
          message: `Papel inválido. Valores aceites: ${PAPEIS_ATRIBUIVEIS.join(', ')}`,
        })
      }
      if (req.body.role !== user.role) {
        updates.role = req.body.role
        updates.isApproved = req.body.role !== 'lifeguard'
      }
    }
    if (typeof req.body.isApproved === 'boolean') updates.isApproved = req.body.isApproved
    if (typeof req.body.isActive === 'boolean') updates.isActive = req.body.isActive
    await user.update(updates)

    res.json({ success: true, data: { user: user.toSafeJSON() } })
  } catch (error) {
    next(error)
  }
}

// GET /api/admin/fins
export const getAllFins = async (req, res, next) => {
  try {
    const fins = await Fin.findAll({
      include: [{ model: User, as: 'user', attributes: ['id', 'name', 'email'] }],
      order: [['createdAt', 'DESC']],
    })
    res.json({ success: true, data: { fins } })
  } catch (error) {
    next(error)
  }
}

// GET /api/admin/zones
export const getAllZones = async (req, res, next) => {
  try {
    const zones = await SafeZone.findAll({
      include: [
        {
          model: Session,
          as: 'sessions',
          where: { status: 'active' },
          required: false,
          attributes: ['id'],
        },
        {
          model: User,
          as: 'user',
          attributes: ['id', 'name'],
          required: false,
        },
      ],
      order: [['createdAt', 'DESC']],
    })

    const result = zones.map((z) => ({
      id: z.id,
      name: z.name,
      description: z.description,
      isActive: z.isActive,
      userId: z.userId,
      creatorName: z.user?.name || null,
      geometry: z.geometry,
      activeSessionCount: z.sessions?.length || 0,
      createdAt: z.createdAt,
    }))

    res.json({ success: true, data: { zones: result } })
  } catch (error) {
    next(error)
  }
}
