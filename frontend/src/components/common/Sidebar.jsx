import { Link, useLocation, useNavigate } from 'react-router-dom'
import { FiHome, FiActivity, FiMapPin, FiUser, FiLogOut, FiSettings, FiCrosshair, FiBarChart2, FiShield } from 'react-icons/fi'
import useAuthStore from '../../stores/useAuthStore'
import useUIStore from '../../stores/useUIStore'

const NAV_ITEMS = {
  user: [
    { path: '/dashboard', label: 'Dashboard', icon: FiHome },
    { path: '/sessions', label: 'Sessões', icon: FiActivity },
    { path: '/statistics', label: 'Estatísticas', icon: FiBarChart2 },
    { path: '/zones', label: 'Zonas Seguras', icon: FiMapPin },
    { path: '/fins', label: 'Quilhas', icon: FiCrosshair },
    { path: '/profile', label: 'Perfil', icon: FiUser },
  ],
  // Nadador-salvador aprovado — home é o Posto de Vigilância
  lifeguard: [
    { path: '/lifeguard', label: 'Posto de Vigilância', icon: FiShield },
    { path: '/sessions', label: 'Sessões', icon: FiActivity },
    { path: '/zones', label: 'Zonas Seguras', icon: FiMapPin },
    { path: '/fins', label: 'Quilhas', icon: FiCrosshair },
    { path: '/profile', label: 'Perfil', icon: FiUser },
  ],
  admin: [
    { path: '/dashboard', label: 'Dashboard', icon: FiHome },
    { path: '/lifeguard', label: 'Posto de Vigilância', icon: FiShield },
    { path: '/admin', label: 'Administração', icon: FiSettings },
    { path: '/profile', label: 'Perfil', icon: FiUser },
  ],
}

function Sidebar() {
  const location = useLocation()
  const navigate = useNavigate()
  const { user, logout } = useAuthStore()
  const { sidebarOpen, closeSidebar } = useUIStore()

  const role = user?.role || 'user'
  // Lifeguard por aprovar age como surfista (não tem acesso ao Posto de Vigilância)
  const navItems =
    role === 'lifeguard' && !user?.isApproved
      ? NAV_ITEMS.user
      : NAV_ITEMS[role] || NAV_ITEMS.user

  const isActive = (path) => {
    if (path === '/dashboard') return location.pathname === '/dashboard'
    return location.pathname.startsWith(path)
  }

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  const handleNavClick = () => {
    // Close sidebar on mobile after clicking a link
    closeSidebar()
  }

  return (
    <>
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-40 lg:hidden"
          onClick={closeSidebar}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed lg:static inset-y-0 left-0 z-50 w-64 bg-[#0a1628] text-white flex flex-col transform transition-transform duration-200 ease-in-out ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        {/* Logo */}
        <div className="p-5 border-b border-white/10">
          <Link to="/dashboard" className="block" onClick={handleNavClick}>
            <img
              src="/logo-wordmark.png"
              alt="TrackerFin"
              className="h-7 w-auto"
            />
            <p className="text-[11px] text-slate-400 mt-1.5">Smart Surf Monitor</p>
          </Link>
        </div>

        {/* Navigation */}
        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {navItems.map(({ path, label, icon: Icon }) => (
            <Link
              key={path}
              to={path}
              onClick={handleNavClick}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                isActive(path)
                  ? 'bg-white/10 text-cyan-400 border-l-[3px] border-cyan-400 -ml-[3px] pl-[calc(0.75rem+3px)]'
                  : 'text-slate-300 hover:bg-white/5 hover:text-white'
              }`}
            >
              <Icon size={18} />
              <span>{label}</span>
            </Link>
          ))}
        </nav>

        {/* User info + Logout */}
        <div className="p-3 border-t border-white/10">
          {user && (
            <div className="px-3 py-2 mb-2">
              <p className="text-sm font-medium text-white truncate">{user.name}</p>
              <p className="text-xs text-slate-400 truncate">{user.email}</p>
            </div>
          )}
          <button
            onClick={handleLogout}
            className="flex items-center gap-3 w-full px-3 py-2.5 rounded-lg text-sm font-medium text-slate-300 hover:bg-white/5 hover:text-white transition-colors"
          >
            <FiLogOut size={18} />
            <span>Sair</span>
          </button>
        </div>
      </aside>
    </>
  )
}

export default Sidebar
