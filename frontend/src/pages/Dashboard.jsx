import React, { useState } from 'react'
import { FiPlay, FiPause, FiStop2, FiTrendingUp } from 'react-icons/fi'
import MapContainer from '../features/Maps/MapContainer'
import StatsCard from '../features/Dashboard/StatsCard'

function Dashboard() {
  const [isSessionActive, setIsSessionActive] = useState(false)

  return (
    <div className="p-8">
      {/* Top Section - Welcome & Quick Actions */}
      <div className="mb-8">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-4xl font-bold text-primary-900">Dashboard</h1>
            <p className="text-neutral-600 mt-2">Bem-vindo de volta, João! Aqui está um resumo das tuas sessões.</p>
          </div>

          {/* Quick Actions */}
          <div className="flex gap-3">
            {!isSessionActive ? (
              <button
                onClick={() => setIsSessionActive(true)}
                className="flex items-center gap-2 px-6 py-3 bg-accent-500 text-white rounded-lg font-semibold hover:bg-accent-600 transition-colors shadow-lg"
              >
                <FiPlay size={20} />
                Iniciar Sessão
              </button>
            ) : (
              <>
                <button className="flex items-center gap-2 px-6 py-3 bg-yellow-500 text-white rounded-lg font-semibold hover:bg-yellow-600 transition-colors">
                  <FiPause size={20} />
                  Pausar
                </button>
                <button
                  onClick={() => setIsSessionActive(false)}
                  className="flex items-center gap-2 px-6 py-3 bg-red-500 text-white rounded-lg font-semibold hover:bg-red-600 transition-colors"
                >
                  <FiStop2 size={20} />
                  Terminar
                </button>
              </>
            )}
          </div>
        </div>

        {/* Status Badge */}
        {isSessionActive && (
          <div className="bg-accent-50 border border-accent-200 rounded-lg p-4 flex items-center gap-3">
            <div className="w-3 h-3 bg-accent-500 rounded-full animate-pulse"></div>
            <p className="text-accent-700 font-medium">Sessão em direto - Tempo: 00:23:45</p>
          </div>
        )}
      </div>

      {/* Maps Section */}
      <div className="mb-8">
        <h2 className="text-xl font-bold text-primary-900 mb-4">Localização em Tempo Real</h2>
        <div className="bg-white rounded-lg shadow-md overflow-hidden border border-neutral-200 h-96">
          <MapContainer isLive={isSessionActive} />
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        <StatsCard
          title="Distância"
          value="2.5 km"
          subtitle="Última sessão"
          icon={<FiTrendingUp className="text-blue-500" size={24} />}
          trend="+12%"
        />
        <StatsCard
          title="Velocidade Máxima"
          value="25.3 km/h"
          subtitle="Última sessão"
          icon={<FiTrendingUp className="text-green-500" size={24} />}
          trend="Top pessoal"
        />
        <StatsCard
          title="Ondas"
          value="8"
          subtitle="Última sessão"
          icon={<FiTrendingUp className="text-purple-500" size={24} />}
          trend="Ótima sessão!"
        />
        <StatsCard
          title="Tempo Total"
          value="1h 32m"
          subtitle="Última sessão"
          icon={<FiTrendingUp className="text-orange-500" size={24} />}
          trend="+15 min"
        />
      </div>

      {/* Recent Sessions */}
      <div>
        <h2 className="text-xl font-bold text-primary-900 mb-4">Últimas Sessões</h2>
        <div className="bg-white rounded-lg shadow-md overflow-hidden border border-neutral-200">
          <table className="w-full">
            <thead className="bg-neutral-50 border-b border-neutral-200">
              <tr>
                <th className="text-left px-6 py-4 font-semibold text-neutral-700">Data</th>
                <th className="text-left px-6 py-4 font-semibold text-neutral-700">Local</th>
                <th className="text-left px-6 py-4 font-semibold text-neutral-700">Duração</th>
                <th className="text-left px-6 py-4 font-semibold text-neutral-700">Distância</th>
                <th className="text-left px-6 py-4 font-semibold text-neutral-700">Status</th>
              </tr>
            </thead>
            <tbody>
              {[1, 2, 3, 4, 5].map((item) => (
                <tr key={item} className="border-b border-neutral-100 hover:bg-neutral-50 transition-colors">
                  <td className="px-6 py-4 text-neutral-900">16 Mar, 08:00</td>
                  <td className="px-6 py-4 text-neutral-600">Praia Costa</td>
                  <td className="px-6 py-4 text-neutral-900 font-medium">1h 32m</td>
                  <td className="px-6 py-4 text-neutral-900">2.5 km</td>
                  <td className="px-6 py-4">
                    <span className="px-3 py-1 bg-green-100 text-green-700 text-sm font-semibold rounded-full">
                      Concluída
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}

export default Dashboard
