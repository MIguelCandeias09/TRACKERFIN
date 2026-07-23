import api from './api'

const lifeguardService = {
  // Vista operacional: sessões ativas (com última posição) + alertas de hoje
  getOverview: async () => {
    const response = await api.get('/lifeguard/overview')
    return response.data.data
  },
}

export default lifeguardService
