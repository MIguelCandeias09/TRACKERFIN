import api from './api'

const sessionService = {
  create: async ({ finId, safeZoneId, latitude, longitude, notes }) => {
    const response = await api.post('/sessions', { finId, safeZoneId, latitude, longitude, notes })
    return response.data.data.session
  },

  /**
   * O backend devolve `{ sessions, total, limit, offset }` — o `total` estava a
   * ser deitado fora aqui. Sem ele, o Statistics rotulava 100 sessões como
   * "histórico completo" e a paginação não sabia onde acabava a lista.
   *
   * @returns {Promise<{ sessions: object[], total: number }>}
   */
  getAll: async ({ status, limit = 20, offset = 0 } = {}) => {
    const response = await api.get('/sessions', {
      params: { status, limit, offset },
    })
    const { sessions = [], total = 0 } = response.data.data ?? {}
    return { sessions, total }
  },

  getById: async (id) => {
    const response = await api.get(`/sessions/${id}`)
    return response.data.data.session
  },

  end: async (id) => {
    const response = await api.put(`/sessions/${id}/end`)
    return response.data.data.session
  },

  delete: async (id) => {
    await api.delete(`/sessions/${id}`)
  },
}

export default sessionService
