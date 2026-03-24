import { create } from 'zustand'
import sessionService from '../services/sessionService'

const useSessionStore = create((set) => ({
  activeSession: null,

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
    set({ activeSession: null })
    return data.session
  },

  setActiveSession: (session) => set({ activeSession: session }),
  clearActiveSession: () => set({ activeSession: null }),
}))

export default useSessionStore
