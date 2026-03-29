import api from './api'

const zoneService = {
  create: async ({ name, description, coordinates, alertsEnabled, alertPush, alertEmail, alertSms }) => {
    const response = await api.post('/zones', {
      name, description, coordinates, alertsEnabled, alertPush, alertEmail, alertSms,
    })
    return response.data.data
  },

  getTemplates: async () => {
    const response = await api.get('/zones/templates')
    return response.data.data.templates || []
  },

  getAll: async () => {
    const response = await api.get('/zones')
    return response.data.data.zones || []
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
