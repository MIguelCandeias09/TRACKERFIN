import { useEffect } from 'react'
import { Outlet } from 'react-router-dom'
import Header from '../common/Header'
import Sidebar from '../common/Sidebar'
import NotificationToast from '../common/NotificationToast'
import useAuthStore from '../../stores/useAuthStore'
import useSocketStore from '../../stores/useSocketStore'
import useSessionStore from '../../stores/useSessionStore'
import useAlertStore from '../../stores/useAlertStore'
import socketService from '../../services/socketService'

function MainLayout() {
  const { user } = useAuthStore()
  const { connect, disconnect, joinSession, leaveSession } = useSocketStore()
  const { addAlert } = useAlertStore()
  const { activeSession, setLivePosition } = useSessionStore()

  // Join/leave session socket room and accumulate live tracking — persists across navigation
  useEffect(() => {
    if (!activeSession?.id) return

    joinSession(activeSession.id)

    const unsubTracking = socketService.onTrackingUpdate((data) => {
      if (data.sessionId === activeSession.id) {
        setLivePosition({
          lat: data.latitude,
          lng: data.longitude,
          speed: data.speed,
          time: data.recordedAt,
        })
      }
    })

    return () => {
      leaveSession(activeSession.id)
      unsubTracking()
    }
  }, [activeSession?.id])

  // Connect socket when authenticated
  useEffect(() => {
    if (!user?.id) return

    connect(user.id)

    // Listen for zone exit alerts
    const unsubAlert = socketService.onZoneAlert((data) => {
      const violations = data.violations || []
      violations.forEach((zone) => {
        addAlert({
          id: `alert-${Date.now()}-${zone.id}`,
          type: 'zone_exit',
          message: `Saíste da zona segura "${zone.name}"`,
          sessionId: data.sessionId,
          latitude: data.latitude,
          longitude: data.longitude,
          createdAt: new Date().toISOString(),
        })
      })
    })

    // Listen for session ended
    const unsubEnded = socketService.onSessionEnded(() => {
      // Session was ended (possibly from another tab/device)
      addAlert({
        id: `session-ended-${Date.now()}`,
        type: 'info',
        message: 'A sessão foi terminada.',
        createdAt: new Date().toISOString(),
      })
    })

    return () => {
      unsubAlert?.()
      unsubEnded?.()
      disconnect()
    }
  }, [user?.id])

  return (
    <div className="flex h-screen bg-[#f8fafc]">
      {/* Sidebar */}
      <Sidebar />

      {/* Main Content */}
      <div className="flex-1 flex flex-col overflow-hidden min-w-0">
        {/* Header */}
        <Header />

        {/* Page Content */}
        <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8">
          <Outlet />
        </main>
      </div>

      {/* Notification toasts */}
      <NotificationToast />
    </div>
  )
}

export default MainLayout
