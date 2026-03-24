import { Navigate } from 'react-router-dom'
import useAuthStore from '../../stores/useAuthStore'
import { LoadingSpinner } from '../common/SharedComponents'

function ProtectedRoute({ children }) {
  const { user, token, isLoading } = useAuthStore()

  if (isLoading) {
    return (
      <div className="h-screen flex items-center justify-center bg-neutral-50">
        <LoadingSpinner size="lg" />
      </div>
    )
  }

  if (!token || !user) {
    return <Navigate to="/login" replace />
  }

  return children
}

export default ProtectedRoute
