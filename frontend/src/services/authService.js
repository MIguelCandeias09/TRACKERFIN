import api from './api'

const authService = {
  register: async (name, email, password, phone, role) => {
    const response = await api.post('/auth/register', { name, email, password, phone, role })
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
    const response = await api.get('/auth/me')
    return response.data.data
  },

  updateProfile: async (data) => {
    const response = await api.put('/users/profile', data)
    return response.data.data
  },

  changePassword: async (currentPassword, newPassword) => {
    const response = await api.put('/users/password', { currentPassword, newPassword })
    return response.data
  },
}

export default authService
