import React from 'react'
import { FiPlus, FiEdit2, FiTrash2 } from 'react-icons/fi'

function SafeZones() {
  const zones = [
    {
      id: 1,
      name: 'Praia Costa',
      location: '37.0°N, 8.6°W',
      radius: '500 m',
      status: 'Ativa',
    },
    {
      id: 2,
      name: 'Praia da Rocha',
      location: '37.1°N, 8.5°W',
      radius: '300 m',
      status: 'Ativa',
    },
  ]

  return (
    <div className="p-8">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-4xl font-bold text-primary-900">Zonas Seguras</h1>
          <p className="text-neutral-600 mt-2">Gerencie as suas zonas de segurança</p>
        </div>
        <button className="flex items-center gap-2 px-6 py-3 bg-accent-500 text-white rounded-lg font-semibold hover:bg-accent-600 transition-colors shadow-lg">
          <FiPlus size={20} />
          Nova Zona
        </button>
      </div>

      {/* Zones Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {zones.map((zone) => (
          <div
            key={zone.id}
            className="bg-white rounded-lg shadow-md p-6 border border-neutral-200 hover:shadow-lg transition-shadow"
          >
            <div className="flex items-start justify-between mb-4">
              <div>
                <h3 className="text-xl font-bold text-primary-900">{zone.name}</h3>
                <p className="text-sm text-neutral-600 mt-1">{zone.location}</p>
              </div>
              <span className="px-3 py-1 bg-green-100 text-green-700 text-sm font-semibold rounded-full">
                {zone.status}
              </span>
            </div>

            <div className="flex items-center justify-between pt-4 border-t border-neutral-100">
              <span className="text-neutral-700 font-medium">Raio: {zone.radius}</span>
              <div className="flex gap-2">
                <button className="p-2 text-neutral-600 hover:text-accent-500 transition-colors">
                  <FiEdit2 size={20} />
                </button>
                <button className="p-2 text-neutral-600 hover:text-red-500 transition-colors">
                  <FiTrash2 size={20} />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

export default SafeZones
