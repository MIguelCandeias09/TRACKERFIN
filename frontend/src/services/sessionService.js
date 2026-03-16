// Sessions Service
import api from './api'

const sessionService = {
  create: async (finId, safeZoneId) => {
    const response = await api.post('/sessions', { finId, safeZoneId })
    return response.data.data
  },

  getAll: async (limit = 20, skip = 0) => {
    const response = await api.get('/sessions', {
      params: { limit, skip },
    })
    return response.data.data
  },

  getById: async (id) => {
    const response = await api.get(`/sessions/${id}`)
    return response.data.data
  },

  end: async (id, notes = '') => {
    const response = await api.put(`/sessions/${id}/end`, { notes })
    return response.data.data
  },

  updateTracking: async (id, latitude, longitude, speed, altitude) => {
    const response = await api.post(`/sessions/${id}/tracking`, {
      latitude,
      longitude,
      speed,
      altitude,
    })
    return response.data.data
  },
}

export default sessionService
