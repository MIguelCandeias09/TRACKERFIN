import express from 'express'
import { createServer } from 'http'
import { Server } from 'socket.io'
import cors from 'cors'
import dotenv from 'dotenv'
import { connectDB } from './config/database.js'
import { errorHandler } from './middleware/errorHandler.js'

// Import models (triggers association setup)
import './models/index.js'

// Routes
import authRoutes from './routes/auth.js'
import userRoutes from './routes/users.js'
import finRoutes from './routes/fins.js'
import sessionRoutes from './routes/sessions.js'
import trackingRoutes from './routes/tracking.js'
import zoneRoutes from './routes/zones.js'
import adminRoutes from './routes/admin.js'
import { seedGlobalZones } from './data/seedZones.js'

dotenv.config()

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
app.use(express.json())
app.use(express.urlencoded({ extended: true }))
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:5173',
  credentials: true,
}))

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

// Error handling (must be last)
app.use(errorHandler)

// Socket.io connection handling
io.on('connection', (socket) => {
  console.log(`🔌 Client connected: ${socket.id}`)

  // Join session room to receive real-time tracking updates
  socket.on('session:join', (sessionId) => {
    socket.join(`session:${sessionId}`)
    console.log(`📡 Socket ${socket.id} joined session:${sessionId}`)
  })

  socket.on('session:leave', (sessionId) => {
    socket.leave(`session:${sessionId}`)
  })

  // Join user room to receive alerts
  socket.on('user:join', (userId) => {
    socket.join(`user:${userId}`)
    console.log(`🔔 Socket ${socket.id} joined user:${userId}`)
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

start()

export default app
