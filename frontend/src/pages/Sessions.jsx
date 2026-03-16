import React from 'react'
import { FiLoader } from 'react-icons/fi'

function Sessions() {
  const sessions = [
    {
      id: 1,
      date: '16 Mar, 08:00',
      location: 'Praia Costa',
      duration: '1h 32m',
      distance: '2.5 km',
      waves: 8,
      avgSpeed: '18.2 km/h',
    },
    {
      id: 2,
      date: '15 Mar, 09:30',
      location: 'Praia da Rocha',
      duration: '2h 10m',
      distance: '3.2 km',
      waves: 12,
      avgSpeed: '19.5 km/h',
    },
    {
      id: 3,
      date: '14 Mar, 07:45',
      location: 'Praia Costa',
      duration: '1h 50m',
      distance: '2.8 km',
      waves: 10,
      avgSpeed: '18.9 km/h',
    },
  ]

  return (
    <div className="p-8">
      <div className="mb-8">
        <h1 className="text-4xl font-bold text-primary-900">Minhas Sessões</h1>
        <p className="text-neutral-600 mt-2">Histórico completo das tuas sessões de surf</p>
      </div>

      {/* Filter & Search */}
      <div className="flex gap-4 mb-6">
        <input
          type="text"
          placeholder="Procurar por local..."
          className="flex-1 px-4 py-2 border border-neutral-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-accent-500"
        />
        <select className="px-4 py-2 border border-neutral-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-accent-500">
          <option>Últimos 7 dias</option>
          <option>Últimos 30 dias</option>
          <option>Últimos 90 dias</option>
        </select>
      </div>

      {/* Sessions Grid */}
      <div className="grid grid-cols-1 gap-4">
        {sessions.map((session) => (
          <div
            key={session.id}
            className="bg-white rounded-lg shadow-md p-6 border border-neutral-200 hover:shadow-lg transition-shadow cursor-pointer hover:border-accent-300"
          >
            <div className="grid grid-cols-1 md:grid-cols-5 gap-4 items-center">
              <div>
                <p className="text-sm text-neutral-600">Data</p>
                <p className="text-lg font-semibold text-primary-900">{session.date}</p>
              </div>
              <div>
                <p className="text-sm text-neutral-600">Local</p>
                <p className="text-lg font-semibold text-primary-900">{session.location}</p>
              </div>
              <div>
                <p className="text-sm text-neutral-600">Duração</p>
                <p className="text-lg font-semibold text-primary-900">{session.duration}</p>
              </div>
              <div>
                <p className="text-sm text-neutral-600">Distância</p>
                <p className="text-lg font-semibold text-primary-900">{session.distance}</p>
              </div>
              <div>
                <p className="text-sm text-neutral-600">Ondas</p>
                <p className="text-lg font-semibold text-accent-500">{session.waves}</p>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

export default Sessions
