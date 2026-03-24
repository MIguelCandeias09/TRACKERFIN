import { Router } from 'express'
import { z } from 'zod'
import { registerFin, pairFin, unpairFin, getMyFins, updateFin } from '../controllers/finController.js'
import { authenticate } from '../middleware/auth.js'
import { validate } from '../middleware/validate.js'

const router = Router()

const registerFinSchema = z.object({
  finUid: z.string().min(1, 'ID da quilha é obrigatório'),
  name: z.string().optional(),
})

const pairFinSchema = z.object({
  finUid: z.string().min(1, 'ID da quilha é obrigatório'),
})

router.get('/', authenticate, getMyFins)
router.post('/register', authenticate, validate(registerFinSchema), registerFin)
router.post('/pair', authenticate, validate(pairFinSchema), pairFin)
router.put('/:id', authenticate, updateFin)
router.delete('/:id/unpair', authenticate, unpairFin)

export default router
