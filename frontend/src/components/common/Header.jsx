import React from 'react'
import { FiBell, FiSearch, FiUser } from 'react-icons/fi'

function Header() {
  return (
    <header className="bg-white border-b border-neutral-200 px-8 py-4 flex items-center justify-between shadow-sm">
      {/* Search Bar */}
      <div className="flex-1 max-w-md">
        <div className="relative">
          <FiSearch className="absolute left-3 top-1/2 transform -translate-y-1/2 text-neutral-400" />
          <input
            type="text"
            placeholder="Procurar sessões..."
            className="w-full pl-10 pr-4 py-2 border border-neutral-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-accent-500"
          />
        </div>
      </div>

      {/* Right Actions */}
      <div className="flex items-center gap-6 ml-8">
        {/* Notifications */}
        <button className="relative p-2 text-neutral-600 hover:text-accent-500 transition-colors">
          <FiBell size={24} />
          <span className="absolute top-1 right-1 w-2 h-2 bg-red-500 rounded-full"></span>
        </button>

        {/* Profile */}
        <button className="flex items-center gap-3 px-4 py-2 rounded-lg hover:bg-neutral-100 transition-colors">
          <div className="w-8 h-8 bg-gradient-to-br from-accent-400 to-accent-600 rounded-full flex items-center justify-center text-white font-bold text-sm">
            JS
          </div>
          <div className="text-sm text-left">
            <p className="font-semibold text-neutral-900">João Silva</p>
            <p className="text-xs text-neutral-500">Utilizador</p>
          </div>
        </button>
      </div>
    </header>
  )
}

export default Header
