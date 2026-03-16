// Safe Zones Service
import api from './api'

const zoneService = {
  create: async (name, description, latitude, longitude, radius, alertChannels) => {
    const response = await api.post('/zones', {
      name,
      description,
      latitude,
      longitude,
      radius,
      alertChannels,
    })
    return response.data.data
  },

  getAll: async () => {
    const response = await api.get('/zones')
    return response.data.data
  },

  getById: async (id) => {
    const response = await api.get(`/zones/${id}`)
    return response.data.data
  },

  update: async (id, data) => {
    const response = await api.put(`/zones/${id}`, data)
    return response.data.data
  },

  delete: async (id) => {
    const response = await api.delete(`/zones/${id}`)
    return response.data
  },
}

export default zoneService
