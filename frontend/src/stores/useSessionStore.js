import { create } from 'zustand'
import sessionService from '../services/sessionService'

// Limite do trail em memória — numa sessão longa o socket envia milhares de pontos;
// sem teto, o array cresce sem parar e degrada a renderização do mapa ao vivo.
const MAX_TRAIL_POINTS = 1000

const useSessionStore = create((set) => ({
  activeSession: null,
  livePosition: null,   // { lat, lng, speed, time }
  trailCoords: [],      // [[lng, lat], ...] — accumulates across navigation

  get isSessionActive() {
    return !!this.activeSession
  },

  startSession: async (finId, safeZoneId, notes) => {
    const data = await sessionService.create({ finId, safeZoneId, notes })
    set({ activeSession: data.session })
    return data.session
  },

  endSession: async (sessionId) => {
    const data = await sessionService.end(sessionId)
    set({ activeSession: null, livePosition: null, trailCoords: [] })
    return data.session
  },

  setActiveSession: (session) => set({ activeSession: session }),
  clearActiveSession: () => set({ activeSession: null, livePosition: null, trailCoords: [] }),

  setLivePosition: (pos) => set((state) => {
    const trail = [...state.trailCoords, [pos.lng, pos.lat]]
    // Mantém apenas os últimos MAX_TRAIL_POINTS (evita crescimento ilimitado)
    return {
      livePosition: pos,
      trailCoords: trail.length > MAX_TRAIL_POINTS ? trail.slice(-MAX_TRAIL_POINTS) : trail,
    }
  }),
}))

export default useSessionStore
