import api from './api'

const finService = {
  getMyFins: async () => {
    const response = await api.get('/fins')
    return response.data.data.fins || []
  },

  registerFin: async (finUid, name) => {
    const response = await api.post('/fins/register', { finUid, name })
    return response.data.data
  },

  pairFin: async (finUid) => {
    const response = await api.post('/fins/pair', { finUid })
    return response.data.data
  },

  updateFin: async (id, data) => {
    const response = await api.put(`/fins/${id}`, data)
    return response.data.data
  },

  unpairFin: async (id) => {
    const response = await api.delete(`/fins/${id}/unpair`)
    return response.data
  },
}

export default finService
