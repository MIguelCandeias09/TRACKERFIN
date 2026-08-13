import axios from 'axios'

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000/api'

/**
 * Endpoints onde um 401 significa "estas credenciais não servem", e não
 * "a tua sessão expirou".
 *
 * O backend responde 401 a um login com password errada
 * (`authController.login`). Sem esta exceção, o interceptor tratava a
 * tentativa falhada como sessão expirada e mandava o utilizador para /login —
 * recarregando a página por cima da mensagem de erro que o formulário tinha
 * acabado de escrever. O ecrã piscava e não dizia nada.
 */
const CREDENTIAL_CHECK_PATHS = ['/auth/login', '/auth/register']

/**
 * Handler de sessão expirada, registado pela store de autenticação.
 *
 * É um registo em vez de um import direto da store para não criar um ciclo
 * (`useAuthStore` → `authService` → `api`), e para que a camada HTTP não
 * precise de saber nada sobre React nem sobre o router.
 */
let onUnauthorized = null

export function setUnauthorizedHandler(handler) {
  onUnauthorized = handler
}

const api = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
})

// Add token to requests
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token')
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

// Handle responses
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const url = error.config?.url ?? ''
    const isCredentialCheck = CREDENTIAL_CHECK_PATHS.some((p) => url.startsWith(p))

    if (error.response?.status === 401 && !isCredentialCheck) {
      localStorage.removeItem('token')
      // Antes: `window.location.href = '/login'`. Um redirect fora do router
      // recarrega a aplicação inteira, deita fora o estado do React e o cache
      // do React Query, e pisca o ecrã. Limpar a sessão chega: o
      // `ProtectedRoute` reage e navega pelo router, dentro da SPA.
      onUnauthorized?.()
    }

    return Promise.reject(error)
  },
)

export default api
