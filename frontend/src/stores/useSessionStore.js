import { create } from 'zustand'
import sessionService from '../services/sessionService'
import { appendTrailPoint } from '../utils/trail'

const useSessionStore = create((set) => ({
  activeSession: null,
  livePosition: null,   // { lat, lng, speed, time }
  trailCoords: [],      // [[lng, lat], ...] — accumulates across navigation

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

  // O trilho é a única fonte de verdade: o mapa em direto lê-o daqui em vez de
  // manter uma cópia própria (que crescia sem teto e discordava desta).
  setLivePosition: (pos) => set((state) => ({
    livePosition: pos,
    trailCoords: appendTrailPoint(state.trailCoords, [pos.lng, pos.lat]),
  })),
}))

export default useSessionStore
