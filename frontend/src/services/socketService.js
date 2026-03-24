import { io } from 'socket.io-client'

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || 'http://localhost:3000'

let socket = null

const socketService = {
  connect: () => {
    if (socket?.connected) return socket

    socket = io(SOCKET_URL, {
      transports: ['websocket', 'polling'],
      autoConnect: true,
    })

    socket.on('connect', () => {
      console.log('[Socket] Connected:', socket.id)
    })

    socket.on('disconnect', (reason) => {
      console.log('[Socket] Disconnected:', reason)
    })

    socket.on('connect_error', (err) => {
      console.warn('[Socket] Connection error:', err.message)
    })

    return socket
  },

  disconnect: () => {
    if (socket) {
      socket.disconnect()
      socket = null
    }
  },

  getSocket: () => socket,

  // Join the user room to receive alerts
  joinUser: (userId) => {
    if (socket?.connected) {
      socket.emit('user:join', userId)
    }
  },

  // Join a session room to receive tracking updates
  joinSession: (sessionId) => {
    if (socket?.connected) {
      socket.emit('session:join', sessionId)
    }
  },

  leaveSession: (sessionId) => {
    if (socket?.connected) {
      socket.emit('session:leave', sessionId)
    }
  },

  // Event listeners
  onTrackingUpdate: (callback) => {
    socket?.on('tracking:update', callback)
    return () => socket?.off('tracking:update', callback)
  },

  onZoneAlert: (callback) => {
    socket?.on('alert:zone_exit', callback)
    return () => socket?.off('alert:zone_exit', callback)
  },

  onSessionStarted: (callback) => {
    socket?.on('session:started', callback)
    return () => socket?.off('session:started', callback)
  },

  onSessionEnded: (callback) => {
    socket?.on('session:ended', callback)
    return () => socket?.off('session:ended', callback)
  },
}

export default socketService
