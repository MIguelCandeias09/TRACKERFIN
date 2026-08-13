import { useState, useRef, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { FiBell, FiMenu, FiAlertTriangle, FiInfo, FiCheck } from 'react-icons/fi'
import { format } from 'date-fns'
import { pt } from 'date-fns/locale'
import useAuthStore from '../../stores/useAuthStore'
import useUIStore from '../../stores/useUIStore'
import useAlertStore from '../../stores/useAlertStore'

function Header() {
  const { user } = useAuthStore()
  const { toggleSidebar } = useUIStore()
  const { alerts, unreadCount, markAllAsRead } = useAlertStore()
  const [notifOpen, setNotifOpen] = useState(false)
  const notifRef = useRef(null)

  // Fechar dropdown ao clicar fora
  useEffect(() => {
    const handler = (e) => {
      if (notifRef.current && !notifRef.current.contains(e.target)) {
        setNotifOpen(false)
      }
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [])

  const initials = user?.name
    ? user.name
        .split(' ')
        .map((n) => n[0])
        .join('')
        .toUpperCase()
        .slice(0, 2)
    : '?'

  const roleLabel = {
    user: 'Surfista',
    lifeguard: 'Nadador Salvador',
    admin: 'Administrador',
  }[user?.role] || 'Utilizador'

  return (
    <header className="bg-white border-b border-gray-200 px-4 sm:px-6 lg:px-8 py-3 flex items-center justify-between">
      {/* Left: Mobile menu + Logo */}
      <div className="flex items-center gap-3">
        <button
          onClick={toggleSidebar}
          aria-label="Abrir menu de navegação"
          className="lg:hidden p-2 text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded-lg transition-colors"
        >
          <FiMenu size={22} />
        </button>

        {/* Mobile logo */}
        <div className="lg:hidden">
          <img src="/logo-wordmark-dark.png" alt="TrackerFin" className="h-6 w-auto" />
        </div>
      </div>

      {/* Right: Notifications + User */}
      <div className="flex items-center gap-4">
        {/* Notifications */}
        <div className="relative" ref={notifRef}>
          <button
            onClick={() => setNotifOpen((o) => !o)}
            aria-label={
              unreadCount > 0
                ? `Notificações (${unreadCount} por ler)`
                : 'Notificações'
            }
            aria-haspopup="true"
            aria-expanded={notifOpen}
            className="relative p-2 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <FiBell size={20} />
            {unreadCount > 0 && (
              <span
                aria-hidden="true"
                className="absolute top-1 right-1 min-w-[16px] h-4 px-1 bg-red-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center"
              >
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </button>

          {notifOpen && (
            <div className="absolute right-0 top-full mt-2 w-80 bg-white border border-gray-200 rounded-xl shadow-lg z-50 overflow-hidden animate-modal-content">
              <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100">
                <h3 className="text-sm font-semibold text-gray-900">Notificações</h3>
                {unreadCount > 0 && (
                  <button
                    onClick={markAllAsRead}
                    className="flex items-center gap-1 text-xs text-cyan-500 hover:text-cyan-600 font-medium"
                  >
                    <FiCheck size={12} />
                    Marcar como lidas
                  </button>
                )}
              </div>

              <div className="max-h-80 overflow-y-auto">
                {alerts.length === 0 ? (
                  <div className="px-4 py-10 text-center">
                    <FiBell size={22} className="text-gray-300 mx-auto mb-2" />
                    <p className="text-sm text-gray-500">Sem notificações</p>
                    <p className="text-xs text-gray-400 mt-0.5">Os alertas das tuas sessões aparecem aqui.</p>
                  </div>
                ) : (
                  alerts.slice(0, 15).map((alert) => (
                    <div
                      key={alert.id}
                      className={`flex items-start gap-3 px-4 py-3 border-b border-gray-50 last:border-0 ${
                        alert.isRead ? 'opacity-60' : 'bg-cyan-50/30'
                      }`}
                    >
                      <div className={`w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0 mt-0.5 ${
                        alert.type === 'zone_enter' ? 'bg-red-50' : 'bg-amber-50'
                      }`}>
                        {alert.type === 'zone_enter' ? (
                          <FiAlertTriangle size={13} className="text-red-500" />
                        ) : (
                          <FiInfo size={13} className="text-amber-500" />
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs text-gray-700 leading-snug">{alert.message}</p>
                        <div className="flex items-center gap-2 mt-1">
                          {alert.createdAt && (
                            <span className="text-[10px] text-gray-400">
                              {format(new Date(alert.createdAt), 'HH:mm', { locale: pt })}
                            </span>
                          )}
                          {alert.sessionId && (
                            <Link
                              to={`/sessions/${alert.sessionId}`}
                              onClick={() => setNotifOpen(false)}
                              className="text-[10px] text-cyan-500 hover:text-cyan-600 font-medium"
                            >
                              Ver sessão
                            </Link>
                          )}
                        </div>
                      </div>
                      {!alert.isRead && <span className="w-1.5 h-1.5 bg-cyan-500 rounded-full flex-shrink-0 mt-2" />}
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {/* User avatar + info */}
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 bg-gradient-to-br from-cyan-400 to-cyan-600 rounded-full flex items-center justify-center text-white font-bold text-xs">
            {initials}
          </div>
          <div className="hidden sm:block text-sm text-left">
            <p className="font-semibold text-gray-900 leading-tight">{user?.name || 'Utilizador'}</p>
            <p className="text-xs text-gray-500">{roleLabel}</p>
          </div>
        </div>
      </div>
    </header>
  )
}

export default Header
