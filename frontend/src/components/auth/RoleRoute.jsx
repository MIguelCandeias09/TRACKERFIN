import { Navigate } from 'react-router-dom'
import useAuthStore from '../../stores/useAuthStore'

function RoleRoute({ roles, children }) {
  const { user } = useAuthStore()

  if (!user || !roles.includes(user.role)) {
    // Redirect to the appropriate dashboard based on role
    if (user?.role === 'lifeguard') return <Navigate to="/lifeguard" replace />
    if (user?.role === 'admin') return <Navigate to="/dashboard" replace />
    return <Navigate to="/dashboard" replace />
  }

  return children
}

export default RoleRoute
