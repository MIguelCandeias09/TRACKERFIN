import crypto from 'crypto'

// Comparação em tempo constante — uma comparação com !== devolve mais cedo
// no primeiro byte diferente, o que permite adivinhar a chave por timing attack
const safeEqual = (a, b) => {
  const bufA = Buffer.from(String(a))
  const bufB = Buffer.from(String(b))
  if (bufA.length !== bufB.length) return false
  return crypto.timingSafeEqual(bufA, bufB)
}

export const authenticateApiKey = (req, res, next) => {
  const apiKey = req.headers['x-api-key']

  if (!apiKey) {
    return res.status(401).json({ success: false, message: 'API key não fornecida' })
  }

  if (!process.env.M2M_API_KEY || !safeEqual(apiKey, process.env.M2M_API_KEY)) {
    return res.status(403).json({ success: false, message: 'API key inválida' })
  }

  next()
}
