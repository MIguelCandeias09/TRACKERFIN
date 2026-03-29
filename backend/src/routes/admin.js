import { Router } from 'express'
import { authenticate, authorize } from '../middleware/auth.js'
import { getStats, getAllUsers, getAllFins, getAllZones } from '../controllers/adminController.js'

const router = Router()

// All admin routes require authentication + admin role
router.use(authenticate, authorize('admin'))

router.get('/stats', getStats)
router.get('/users', getAllUsers)
router.get('/fins', getAllFins)
router.get('/zones', getAllZones)

export default router
