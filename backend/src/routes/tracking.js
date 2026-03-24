import { Router } from 'express'
import { z } from 'zod'
import { receiveTrackingData } from '../controllers/trackingController.js'
import { authenticateApiKey } from '../middleware/apiKey.js'
import { validate } from '../middleware/validate.js'

const router = Router()

const trackingSchema = z.object({
  finUid: z.string().min(1, 'ID da quilha é obrigatório'),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  speed: z.number().min(0).optional(),
  altitude: z.number().optional(),
})

// M2M endpoint - authenticated via API key (not JWT)
// The LoRa receiver on the beach sends GPS data here
router.post('/', authenticateApiKey, validate(trackingSchema), receiveTrackingData)

export default router
