import { useEffect, lazy, Suspense } from 'react'
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom'
import useAuthStore from './stores/useAuthStore'
import ErrorBoundary from './components/common/ErrorBoundary'

// Layouts
import MainLayout from './components/layouts/MainLayout'

// Auth
import ProtectedRoute from './components/auth/ProtectedRoute'
import RoleRoute from './components/auth/RoleRoute'

// Public pages (eager — primeiro paint rápido)
import LandingPage from './pages/LandingPage'
import Login from './pages/Login'
import Register from './pages/Register'

// Protected pages (lazy — code-splitting; os mapas pesam ~700kB no bundle)
const Dashboard = lazy(() => import('./pages/Dashboard'))
const Sessions = lazy(() => import('./pages/Sessions'))
const SessionDetail = lazy(() => import('./pages/SessionDetail'))
const SafeZones = lazy(() => import('./pages/SafeZones'))
const Fins = lazy(() => import('./pages/Fins'))
const Profile = lazy(() => import('./pages/Profile'))
const AdminDashboard = lazy(() => import('./pages/AdminDashboard'))
const LifeguardDashboard = lazy(() => import('./pages/LifeguardDashboard'))
const Statistics = lazy(() => import('./pages/Statistics'))

function PageFallback() {
  return (
    <div className="flex items-center justify-center h-64">
      <div className="w-8 h-8 border-4 border-gray-200 border-t-cyan-500 rounded-full animate-spin" />
    </div>
  )
}

function App() {
  const loadUser = useAuthStore((s) => s.loadUser)

  useEffect(() => {
    loadUser()
  }, [loadUser])

  return (
    <ErrorBoundary>
    <Router>
      <Routes>
        {/* Public Routes */}
        <Route path="/" element={<LandingPage />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />

        {/* Protected Routes (with sidebar layout) */}
        <Route
          element={
            <ProtectedRoute>
              <MainLayout />
            </ProtectedRoute>
          }
        >
          <Route path="/dashboard" element={<Suspense fallback={<PageFallback />}><Dashboard /></Suspense>} />
          <Route path="/sessions" element={<Suspense fallback={<PageFallback />}><Sessions /></Suspense>} />
          <Route path="/sessions/:id" element={<Suspense fallback={<PageFallback />}><SessionDetail /></Suspense>} />
          <Route path="/zones" element={<Suspense fallback={<PageFallback />}><SafeZones /></Suspense>} />
          <Route path="/fins" element={<Suspense fallback={<PageFallback />}><Fins /></Suspense>} />
          <Route path="/statistics" element={<Suspense fallback={<PageFallback />}><Statistics /></Suspense>} />
          <Route path="/profile" element={<Suspense fallback={<PageFallback />}><Profile /></Suspense>} />
          <Route
            path="/lifeguard"
            element={
              <RoleRoute roles={['lifeguard', 'admin']}>
                <Suspense fallback={<PageFallback />}>
                  <LifeguardDashboard />
                </Suspense>
              </RoleRoute>
            }
          />
          <Route
            path="/admin"
            element={
              <RoleRoute roles={['admin']}>
                <Suspense fallback={<PageFallback />}>
                  <AdminDashboard />
                </Suspense>
              </RoleRoute>
            }
          />
        </Route>
      </Routes>
    </Router>
    </ErrorBoundary>
  )
}

export default App
