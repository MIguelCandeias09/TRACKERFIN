export const authenticateApiKey = (req, res, next) => {
  const apiKey = req.headers['x-api-key']

  if (!apiKey) {
    return res.status(401).json({ success: false, message: 'API key não fornecida' })
  }

  if (apiKey !== process.env.M2M_API_KEY) {
    return res.status(403).json({ success: false, message: 'API key inválida' })
  }

  next()
}
