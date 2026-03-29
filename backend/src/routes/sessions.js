import { Router } from 'express'
import { z } from 'zod'
import { startSession, endSession, getMySessions, getSession, deleteSession } from '../controllers/sessionController.js'
import { authenticate } from '../middleware/auth.js'
import { validate } from '../middleware/validate.js'

const router = Router()

const startSessionSchema = z.object({
  finId: z.number().int().positive('ID da quilha é obrigatório'),
  safeZoneId: z.number().int().positive().optional(),
  latitude: z.number().min(-90).max(90).optional(),
  longitude: z.number().min(-180).max(180).optional(),
  notes: z.string().optional(),
})

router.get('/', authenticate, getMySessions)
router.get('/:id', authenticate, getSession)
router.post('/', authenticate, validate(startSessionSchema), startSession)
router.put('/:id/end', authenticate, endSession)
router.delete('/:id', authenticate, deleteSession)

export default router
