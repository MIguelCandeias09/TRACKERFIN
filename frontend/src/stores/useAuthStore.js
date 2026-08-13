import { create } from 'zustand'
import authService from '../services/authService'
import { setUnauthorizedHandler } from '../services/api'

const useAuthStore = create((set, get) => ({
  user: null,
  token: localStorage.getItem('token'),
  isLoading: true,

  get isAuthenticated() {
    return !!get().token && !!get().user
  },

  login: async (email, password) => {
    const data = await authService.login(email, password)
    set({ user: data.user, token: data.token, isLoading: false })
    return data.user
  },

  register: async (name, email, password, phone) => {
    const data = await authService.register(name, email, password, phone)
    set({ user: data.user, token: data.token, isLoading: false })
    return data.user
  },

  logout: () => {
    authService.logout()
    set({ user: null, token: null, isLoading: false })
  },

  loadUser: async () => {
    const token = localStorage.getItem('token')
    if (!token) {
      set({ isLoading: false })
      return
    }
    try {
      const data = await authService.getProfile()
      set({ user: data.user, token, isLoading: false })
    } catch {
      localStorage.removeItem('token')
      set({ user: null, token: null, isLoading: false })
    }
  },

  updateProfile: async (data) => {
    const result = await authService.updateProfile(data)
    set({ user: result.user })
    return result.user
  },
}))

// Um 401 em qualquer endpoint que não seja verificação de credenciais limpa a
// sessão. O `ProtectedRoute` está a observar `token`/`user` e trata do resto,
// navegando pelo router em vez de recarregar a página.
setUnauthorizedHandler(() => {
  useAuthStore.setState({ user: null, token: null, isLoading: false })
})

export default useAuthStore
