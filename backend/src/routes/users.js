import { Router } from 'express'
import { z } from 'zod'
import { updateProfile, changePassword } from '../controllers/userController.js'
import { authenticate } from '../middleware/auth.js'
import { validate } from '../middleware/validate.js'

const router = Router()

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(6, 'Nova password deve ter pelo menos 6 caracteres'),
})

router.put('/profile', authenticate, updateProfile)
router.put('/password', authenticate, validate(changePasswordSchema), changePassword)

export default router
