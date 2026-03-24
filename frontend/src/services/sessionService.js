import api from './api'

const sessionService = {
  create: async ({ finId, safeZoneId, latitude, longitude, notes }) => {
    const response = await api.post('/sessions', { finId, safeZoneId, latitude, longitude, notes })
    return response.data.data
  },

  getAll: async ({ status, limit = 20, offset = 0 } = {}) => {
    const response = await api.get('/sessions', {
      params: { status, limit, offset },
    })
    return response.data.data
  },

  getById: async (id) => {
    const response = await api.get(`/sessions/${id}`)
    return response.data.data
  },

  end: async (id) => {
    const response = await api.put(`/sessions/${id}/end`)
    return response.data.data
  },
}

export default sessionService
