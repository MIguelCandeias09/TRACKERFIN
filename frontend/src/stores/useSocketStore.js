import { create } from 'zustand'
import socketService from '../services/socketService'

const useSocketStore = create((set) => ({
  isConnected: false,
  lastTrackingUpdate: null,

  connect: (user) => {
    const socket = socketService.connect()
    // Só lifeguards aprovados (e admins) tentam entrar na sala partilhada —
    // o servidor valida sempre do seu lado, isto evita apenas pedidos inúteis
    const isLifeguard =
      user?.role === 'admin' || (user?.role === 'lifeguard' && user?.isApproved)

    // Join imediato (cobre o caso de o socket já estar ligado)
    socketService.joinUser()
    if (isLifeguard) socketService.joinLifeguard()

    socket.on('connect', () => {
      set({ isConnected: true })
      // Re-join das salas após (re)ligação — as salas perdem-se no reconnect
      socketService.joinUser()
      if (isLifeguard) socketService.joinLifeguard()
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

  // Timestamp (ms) da última posição recebida. Consumido pelo LiveStatusBadge
  // para deixar de prometer "em direto" quando os dados param de chegar.
  setLastTrackingUpdate: (timestampMs) => {
    set({ lastTrackingUpdate: timestampMs })
  },
}))

export default useSocketStore
