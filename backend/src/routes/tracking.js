import { Router } from 'express'
import { z } from 'zod'
import { receiveTrackingData } from '../controllers/trackingController.js'
import { authenticateApiKey } from '../middleware/apiKey.js'
import { m2mLimiter } from '../middleware/rateLimiters.js'
import { validate } from '../middleware/validate.js'

const router = Router()

// Um único ponto GPS dentro do batch.
// O ESP32 acumula ~10s de posições com timestamp e envia a lista de 10 em 10s
// (poupa bateria na transmissão LoRa e mantém as métricas precisas).
const pointSchema = z.object({
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  timestamp: z.string().datetime().optional(), // ISO-8601 UTC do GPS; ausente no modo legado
  speed: z.number().min(0).optional(),         // km/h do módulo GPS (sentença NMEA)
  altitude: z.number().optional(),
})

// Schema do batch, com retrocompatibilidade: um corpo legado de ponto único
// ({ finUid, latitude, longitude, ... }) é normalizado para { finUid, points: [...] }
// antes da validação, para os scripts/clientes antigos continuarem a funcionar.
const trackingSchema = z.preprocess(
  (body) => {
    if (body && typeof body === 'object' && body.points === undefined) {
      const { finUid, batteryLevel, latitude, longitude, timestamp, speed, altitude } = body
      return { finUid, batteryLevel, points: [{ latitude, longitude, timestamp, speed, altitude }] }
    }
    return body
  },
  z.object({
    finUid: z.string().min(1, 'ID da quilha é obrigatório'),
    batteryLevel: z.number().int().min(0).max(100).optional(), // nível atual da quilha (0-100)
    points: z
      .array(pointSchema)
      .min(1, 'É necessário pelo menos um ponto')
      .max(120, 'Máximo de 120 pontos por envio'),
  })
)

// M2M endpoint - authenticated via API key (not JWT)
// The LoRa receiver on the beach sends GPS data here.
//
// O `m2mLimiter` vem DEPOIS do `authenticateApiKey` e não antes: a sua chave é
// o `finUid` do corpo, escolhido por quem faz o pedido. Antes da autenticação,
// um anónimo sem chave nenhuma esgotava a quota de uma quilha alheia e deixava o
// dispositivo verdadeiro a levar 429. Ver o comentário em middleware/rateLimiters.js.
router.post('/', authenticateApiKey, m2mLimiter, validate(trackingSchema), receiveTrackingData)

export default router
