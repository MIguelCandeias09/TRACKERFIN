import { Navigate } from 'react-router-dom'
import useAuthStore from '../../stores/useAuthStore'

// Página inicial por role, usada quando o utilizador não tem acesso à rota pedida.
const homeFor = (role) => (role === 'lifeguard' ? '/lifeguard' : '/dashboard')

function RoleRoute({ roles, children }) {
  const { user } = useAuthStore()

  if (!user) return <Navigate to="/login" replace />
  if (!roles.includes(user.role)) return <Navigate to={homeFor(user.role)} replace />

  return children
}

export default RoleRoute
