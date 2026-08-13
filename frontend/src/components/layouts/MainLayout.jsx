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
  const { connect, disconnect, joinSession, leaveSession, setLastTrackingUpdate } = useSocketStore()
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
        // Marca de água da última posição recebida — é isto que permite à UI
        // distinguir "em direto" de "congelado há dois minutos"
        setLastTrackingUpdate(Date.now())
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

    connect(user)

    // Listen for danger zone entry alerts
    const unsubAlert = socketService.onZoneAlert((data) => {
      const violations = data.violations || []
      // Evitar duplicado: um lifeguard com sessão própria recebe o evento
      // duas vezes (sala user + sala lifeguards) — ignora a cópia da sala lifeguards
      if (data.surfer && data.surfer.id === user.id) return
      violations.forEach((zone) => {
        // O broadcast para lifeguards traz `surfer`; o do próprio utilizador não
        const isThirdParty = !!data.surfer
        addAlert({
          id: `alert-${Date.now()}-${zone.id}-${data.surfer?.id ?? 'me'}`,
          type: 'zone_enter',
          message: isThirdParty
            ? `${data.surfer.name} entrou na zona de perigo "${zone.name}"`
            : `Entraste na zona de perigo "${zone.name}"`,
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
