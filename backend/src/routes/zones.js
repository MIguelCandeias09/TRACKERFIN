import { Router } from 'express'
import { z } from 'zod'
import { getTemplates, createZone, getMyZones, getZone, updateZone, deleteZone } from '../controllers/zoneController.js'
import { authenticate } from '../middleware/auth.js'
import { validate } from '../middleware/validate.js'

const router = Router()

const createZoneSchema = z.object({
  name: z.string().min(1, 'Nome é obrigatório'),
  description: z.string().optional(),
  coordinates: z.array(
    z.array(z.number()).length(2)
  ).min(3, 'Polígono precisa de pelo menos 3 pontos'),
  alertsEnabled: z.boolean().optional(),
  alertPush: z.boolean().optional(),
  alertEmail: z.boolean().optional(),
  alertSms: z.boolean().optional(),
})

router.get('/templates', authenticate, getTemplates)
router.get('/', authenticate, getMyZones)
router.get('/:id', authenticate, getZone)
router.post('/', authenticate, validate(createZoneSchema), createZone)
router.put('/:id', authenticate, updateZone)
router.delete('/:id', authenticate, deleteZone)

export default router
