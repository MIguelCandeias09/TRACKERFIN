import { Router } from 'express'
import { z } from 'zod'
import { register, login, getMe } from '../controllers/authController.js'
import { authenticate } from '../middleware/auth.js'
import { validate } from '../middleware/validate.js'

const router = Router()

// Sem `role`: o papel NÃO é escolhido por quem se regista. Ver o comentário em
// authController.register. O schema do Zod descarta campos não declarados, por
// isso um `"role":"lifeguard"` no corpo nem chega ao controller.
const registerSchema = z.object({
  name: z.string().min(2, 'Nome deve ter pelo menos 2 caracteres'),
  email: z.string().email('Email inválido'),
  password: z.string().min(6, 'Password deve ter pelo menos 6 caracteres'),
  phone: z.string().optional(),
})

const loginSchema = z.object({
  email: z.string().email('Email inválido'),
  password: z.string().min(1, 'Password é obrigatória'),
})

router.post('/register', validate(registerSchema), register)
router.post('/login', validate(loginSchema), login)
router.get('/me', authenticate, getMe)

export default router
