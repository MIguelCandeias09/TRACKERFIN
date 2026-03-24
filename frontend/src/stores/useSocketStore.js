import { create } from 'zustand'
import socketService from '../services/socketService'

const useSocketStore = create((set, get) => ({
  isConnected: false,
  lastTrackingUpdate: null,

  connect: (userId) => {
    const socket = socketService.connect()

    socket.on('connect', () => {
      set({ isConnected: true })
      // Auto-join user room for alerts
      if (userId) socketService.joinUser(userId)
    })

    socket.on('disconnect', () => {
      set({ isConnected: false })
    })
  },

  disconnect: () => {
    socketService.disconnect()
    set({ isConnected: false, lastTrackingUpdate: null })
  },

  joinSession: (sessionId) => {
    socketService.joinSession(sessionId)
  },

  leaveSession: (sessionId) => {
    socketService.leaveSession(sessionId)
  },

  setLastTrackingUpdate: (data) => {
    set({ lastTrackingUpdate: data })
  },
}))

export default useSocketStore
