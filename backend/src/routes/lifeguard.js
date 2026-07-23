import { Router } from 'express'
import { authenticate, authorize } from '../middleware/auth.js'
import { getOverview } from '../controllers/lifeguardController.js'

const router = Router()

// Vista operacional — acessível a nadadores-salvadores APROVADOS e admins.
// Sem aprovação, uma conta lifeguard não pode ver posições/contactos de surfistas.
const requireApproved = (req, res, next) => {
  if (req.user.role === 'lifeguard' && !req.user.isApproved) {
    return res.status(403).json({
      success: false,
      message: 'A tua conta de nadador-salvador ainda aguarda aprovação de um administrador',
    })
  }
  next()
}

router.use(authenticate, authorize('lifeguard', 'admin'), requireApproved)

router.get('/overview', getOverview)

export default router
