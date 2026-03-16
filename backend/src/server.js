import express from 'express'
import cors from 'cors'
import dotenv from 'dotenv'
import { connectDB } from './config/database.js'
import { errorHandler } from './middleware/errorHandler.js'

// Load env variables
dotenv.config()

const app = express()
const PORT = process.env.PORT || 3000

// Middleware
app.use(express.json())
app.use(express.urlencoded({ extended: true }))
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:5173',
  credentials: true
}))

// Database Connection
connectDB()

// Health Check
app.get('/api/health', (req, res) => {
  res.json({ status: 'API is running', timestamp: new Date() })
})

// Routes (will be added as we develop)
// app.use('/api/users', usersRouter)
// app.use('/api/sessions', sessionsRouter)
// app.use('/api/zones', zonesRouter)

// Error handling middleware (must be last)
app.use(errorHandler)

// Start Server
app.listen(PORT, () => {
  console.log(`✅ Server running on port ${PORT}`)
  console.log(`📍 Environment: ${process.env.NODE_ENV}`)
})

export default app
