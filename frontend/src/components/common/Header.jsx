import { FiBell, FiMenu } from 'react-icons/fi'
import useAuthStore from '../../stores/useAuthStore'
import useUIStore from '../../stores/useUIStore'
import useAlertStore from '../../stores/useAlertStore'

function Header() {
  const { user } = useAuthStore()
  const { toggleSidebar } = useUIStore()
  const { unreadCount } = useAlertStore()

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
          className="lg:hidden p-2 text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded-lg transition-colors"
        >
          <FiMenu size={22} />
        </button>

        {/* Mobile logo */}
        <div className="lg:hidden flex items-center gap-2">
          <img src="/logo.png" alt="TrackerFin" className="w-7 h-7 object-contain" />
          <span className="font-bold text-gray-900 text-sm">TrackerFin</span>
        </div>
      </div>

      {/* Right: Notifications + User */}
      <div className="flex items-center gap-4">
        {/* Notifications */}
        <button className="relative p-2 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-lg transition-colors">
          <FiBell size={20} />
          {unreadCount > 0 && (
            <span className="absolute top-1 right-1 min-w-[16px] h-4 px-1 bg-red-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center">
              {unreadCount > 9 ? '9+' : unreadCount}
            </span>
          )}
        </button>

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
