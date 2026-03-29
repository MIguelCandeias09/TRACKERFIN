import { io } from 'socket.io-client'

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || 'http://localhost:3000'

let socket = null
let pendingListeners = [] // queued .on() calls registered before socket is ready

/**
 * Register an event listener, queueing it if socket isn't ready yet.
 * Returns an unsubscribe function.
 */
function safeOn(event, callback) {
  if (socket) {
    socket.on(event, callback)
  } else {
    pendingListeners.push({ event, callback })
  }
  return () => {
    socket?.off(event, callback)
    pendingListeners = pendingListeners.filter(
      (l) => !(l.event === event && l.callback === callback)
    )
  }
}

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

    // Replay any listeners that were registered before connect()
    if (pendingListeners.length > 0) {
      pendingListeners.forEach(({ event, callback }) => {
        socket.on(event, callback)
      })
      pendingListeners = []
    }

    return socket
  },

  disconnect: () => {
    if (socket) {
      socket.disconnect()
      socket = null
    }
    pendingListeners = []
  },

  getSocket: () => socket,

  // Join the user room to receive alerts
  joinUser: (userId) => {
    if (socket?.connected) {
      socket.emit('user:join', userId)
    } else if (socket) {
      socket.once('connect', () => socket.emit('user:join', userId))
    }
  },

  // Join a session room to receive tracking updates
  joinSession: (sessionId) => {
    if (socket?.connected) {
      socket.emit('session:join', sessionId)
    } else if (socket) {
      socket.once('connect', () => socket.emit('session:join', sessionId))
    }
  },

  leaveSession: (sessionId) => {
    if (socket?.connected) {
      socket.emit('session:leave', sessionId)
    }
  },

  // Event listeners — safe to call before or after connect()
  onTrackingUpdate: (callback) => safeOn('tracking:update', callback),
  onZoneAlert: (callback) => safeOn('alert:zone_exit', callback),
  onSessionStarted: (callback) => safeOn('session:started', callback),
  onSessionEnded: (callback) => safeOn('session:ended', callback),
}

export default socketService
