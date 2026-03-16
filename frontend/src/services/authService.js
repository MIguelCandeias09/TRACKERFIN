// Authentication Service
import api from './api'

const authService = {
  register: async (email, password, name) => {
    const response = await api.post('/auth/register', { email, password, name })
    if (response.data.data.token) {
      localStorage.setItem('token', response.data.data.token)
    }
    return response.data.data
  },

  login: async (email, password) => {
    const response = await api.post('/auth/login', { email, password })
    if (response.data.data.token) {
      localStorage.setItem('token', response.data.data.token)
    }
    return response.data.data
  },

  logout: () => {
    localStorage.removeItem('token')
  },

  getProfile: async () => {
    const response = await api.get('/users/me')
    return response.data.data
  },

  updateProfile: async (data) => {
    const response = await api.put('/users/me', data)
    return response.data.data
  },
}

export default authService
