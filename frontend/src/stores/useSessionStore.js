import { create } from 'zustand'
import sessionService from '../services/sessionService'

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

  setLivePosition: (pos) => set((state) => ({
    livePosition: pos,
    trailCoords: [...state.trailCoords, [pos.lng, pos.lat]],
  })),
}))

export default useSessionStore
