import React from 'react'

function StatsCard({ title, value, subtitle, icon, trend }) {
  return (
    <div className="bg-white rounded-lg shadow-md p-6 border border-neutral-200 hover:shadow-lg transition-shadow">
      <div className="flex items-start justify-between mb-4">
        <div className="flex-1">
          <p className="text-neutral-600 text-sm font-medium">{title}</p>
          <h3 className="text-3xl font-bold text-primary-900 mt-2">{value}</h3>
          <p className="text-neutral-500 text-sm mt-1">{subtitle}</p>
        </div>
        <div className="text-4xl">{icon}</div>
      </div>

      <div className="flex items-center gap-2 mt-4 pt-4 border-t border-neutral-100">
        <span className="text-green-600 font-semibold text-sm">{trend}</span>
      </div>
    </div>
  )
}

export default StatsCard
