import express from 'express'
import { createServer } from 'http'
import { Server } from 'socket.io'
import cors from 'cors'
import helmet from 'helmet'
import rateLimit from 'express-rate-limit'
import jwt from 'jsonwebtoken'
import dotenv from 'dotenv'
import { connectDB } from './config/database.js'
import { validateSecrets } from './config/validateSecrets.js'
import { errorHandler } from './middleware/errorHandler.js'

// Import models (triggers association setup)
import './models/index.js'
import { User, Session } from './models/index.js'

// Routes
import authRoutes from './routes/auth.js'
import userRoutes from './routes/users.js'
import finRoutes from './routes/fins.js'
import sessionRoutes from './routes/sessions.js'
import trackingRoutes from './routes/tracking.js'
import zoneRoutes from './routes/zones.js'
import adminRoutes from './routes/admin.js'
import lifeguardRoutes from './routes/lifeguard.js'
import { seedGlobalZones } from './data/seedZones.js'

dotenv.config()

// Validação de segredos: em produção recusa arrancar com segredos fracos/por omissão;
// em desenvolvimento apenas avisa (ver config/validateSecrets.js).
const { fatal: secretErrors, warnings: secretWarnings } = validateSecrets()
for (const w of secretWarnings) console.warn(`⚠️  ${w}`)
if (secretErrors.length > 0) {
  console.error('❌ Configuração de segredos inválida — o servidor não pode arrancar:')
  for (const e of secretErrors) console.error(`   • ${e}`)
  process.exit(1)
}

const app = express()
const server = createServer(app)
const PORT = process.env.PORT || 3000

// Socket.io setup
const io = new Server(server, {
  cors: {
    origin: process.env.FRONTEND_URL || 'http://localhost:5173',
    methods: ['GET', 'POST'],
  },
})

// Make io accessible in routes via req.app.get('io')
app.set('io', io)

// Middleware
app.use(helmet()) // headers de segurança (CSP, X-Frame-Options, HSTS, etc.)
app.use(express.json())
app.use(express.urlencoded({ extended: true }))
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:5173',
  credentials: true,
}))

// Rate limiting — limite apertado nos endpoints de auth (anti brute-force),
// limite generoso no resto; o endpoint M2M fica isento (a quilha envia GPS a cada poucos segundos)
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Demasiadas tentativas. Tenta novamente dentro de 15 minutos.' },
})
const generalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 300,
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req) => req.path.startsWith('/api/m2m'),
  message: { success: false, message: 'Demasiados pedidos. Tenta novamente mais tarde.' },
})
app.use('/api/auth/login', authLimiter)
app.use('/api/auth/register', authLimiter)
app.use('/api', generalLimiter)

// Health Check
app.get('/api/health', (req, res) => {
  res.json({ status: 'OK', timestamp: new Date(), service: 'TrackerFin API' })
})

// API Routes
app.use('/api/auth', authRoutes)
app.use('/api/users', userRoutes)
app.use('/api/fins', finRoutes)
app.use('/api/sessions', sessionRoutes)
app.use('/api/m2m/tracking', trackingRoutes)
app.use('/api/zones', zoneRoutes)
app.use('/api/admin', adminRoutes)
app.use('/api/lifeguard', lifeguardRoutes)

// Error handling (must be last)
app.use(errorHandler)

// Socket.io: autenticação JWT no handshake — sem token válido não há ligação.
// Sem isto, qualquer cliente podia entrar na sala de outro utilizador (ou na
// dos nadadores-salvadores) e receber posições e alertas que não lhe pertencem.
io.use(async (socket, next) => {
  try {
    const token = socket.handshake.auth?.token
    if (!token) return next(new Error('Token de autenticação não fornecido'))

    const decoded = jwt.verify(token, process.env.JWT_SECRET)
    const user = await User.findByPk(decoded.id, {
      attributes: ['id', 'role', 'isActive', 'isApproved'],
    })
    if (!user || !user.isActive) return next(new Error('Utilizador inválido'))

    socket.data.user = { id: user.id, role: user.role, isApproved: user.isApproved }
    next()
  } catch {
    next(new Error('Token inválido ou expirado'))
  }
})

io.on('connection', (socket) => {
  const sockUser = socket.data.user
  console.log(`🔌 Client connected: ${socket.id} (user ${sockUser.id}, ${sockUser.role})`)

  const isApprovedLifeguard =
    sockUser.role === 'admin' || (sockUser.role === 'lifeguard' && sockUser.isApproved)

  // Join session room — só o dono da sessão, lifeguards aprovados ou admins
  socket.on('session:join', async (sessionId) => {
    try {
      const session = await Session.findByPk(sessionId, { attributes: ['id', 'userId'] })
      if (!session) return
      if (session.userId !== sockUser.id && !isApprovedLifeguard) return

      socket.join(`session:${sessionId}`)
      console.log(`📡 Socket ${socket.id} joined session:${sessionId}`)
    } catch { /* nunca rebentar por causa de um join inválido */ }
  })

  socket.on('session:leave', (sessionId) => {
    socket.leave(`session:${sessionId}`)
  })

  // Join user room — ignora qualquer ID enviado pelo cliente; usa o do token
  socket.on('user:join', () => {
    socket.join(`user:${sockUser.id}`)
    console.log(`🔔 Socket ${socket.id} joined user:${sockUser.id}`)
  })

  // Sala dos nadadores-salvadores — apenas lifeguards aprovados e admins
  socket.on('lifeguard:join', () => {
    if (!isApprovedLifeguard) return
    socket.join('lifeguards')
    console.log(`🛟 Socket ${socket.id} joined lifeguards room`)
  })

  socket.on('disconnect', () => {
    console.log(`❌ Client disconnected: ${socket.id}`)
  })
})

// Start server
const start = async () => {
  await connectDB()
  await seedGlobalZones()
  server.listen(PORT, () => {
    console.log(`✅ Server running on port ${PORT}`)
    console.log(`📍 Environment: ${process.env.NODE_ENV}`)
    console.log(`🔌 Socket.io ready`)
  })
}

// Em teste o app é importado pelo supertest: a ligação à BD, o seed e o listen()
// são responsabilidade do setup dos testes (que aplica as migrations numa base
// de dados efémera). Fora de teste, o arranque é exatamente o de sempre.
if (process.env.NODE_ENV !== 'test') {
  start()
}

export default app
