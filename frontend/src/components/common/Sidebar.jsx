import React from 'react'
import { Link, useLocation } from 'react-router-dom'
import { FiHome, FiActivity, FiMapPin, FiUser, FiLogOut } from 'react-icons/fi'

function Sidebar() {
  const location = useLocation()

  const navItems = [
    { path: '/', label: 'Dashboard', icon: FiHome },
    { path: '/sessions', label: 'Sessões', icon: FiActivity },
    { path: '/zones', label: 'Zonas Seguras', icon: FiMapPin },
    { path: '/profile', label: 'Perfil', icon: FiUser },
  ]

  const isActive = (path) => location.pathname === path

  return (
    <aside className="w-64 bg-primary-900 text-white flex flex-col shadow-lg">
      {/* Logo */}
      <div className="p-6 border-b border-primary-700">
        <Link to="/" className="flex items-center gap-2">
          <div className="w-10 h-10 bg-accent-500 rounded-lg flex items-center justify-center font-bold">
            TF
          </div>
          <div>
            <h1 className="text-xl font-bold">TrackerFin</h1>
            <p className="text-xs text-neutral-400">Smart Surf Monitor</p>
          </div>
        </Link>
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-4 py-6 space-y-2">
        {navItems.map(({ path, label, icon: Icon }) => (
          <Link
            key={path}
            to={path}
            className={`flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${
              isActive(path)
                ? 'bg-accent-500 text-white'
                : 'text-neutral-300 hover:bg-primary-800'
            }`}
          >
            <Icon size={20} />
            <span className="font-medium">{label}</span>
          </Link>
        ))}
      </nav>

      {/* Logout */}
      <div className="p-4 border-t border-primary-700">
        <button className="flex items-center gap-3 w-full px-4 py-3 rounded-lg text-neutral-300 hover:bg-primary-800 transition-colors">
          <FiLogOut size={20} />
          <span className="font-medium">Sair</span>
        </button>
      </div>
    </aside>
  )
}

export default Sidebar
