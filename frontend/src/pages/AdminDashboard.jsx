import { useQuery } from '@tanstack/react-query'
import { FiUsers, FiActivity, FiCrosshair, FiShield } from 'react-icons/fi'
import sessionService from '../services/sessionService'
import finService from '../services/finService'
import zoneService from '../services/zoneService'

function AdminDashboard() {
  const { data: sessions = [] } = useQuery({
    queryKey: ['admin-sessions'],
    queryFn: () => sessionService.getAll({ limit: 50 }),
  })

  const { data: fins = [] } = useQuery({
    queryKey: ['admin-fins'],
    queryFn: finService.getMyFins,
  })

  const { data: zones = [] } = useQuery({
    queryKey: ['admin-zones'],
    queryFn: zoneService.getAll,
  })

  const activeSessions = sessions.filter((s) => s.status === 'active').length

  const stats = [
    { label: 'Total Sessões', value: sessions.length, icon: FiActivity, color: 'text-cyan-500', bg: 'bg-cyan-50' },
    { label: 'Sessões Ativas', value: activeSessions, icon: FiActivity, color: 'text-emerald-500', bg: 'bg-emerald-50' },
    { label: 'Quilhas Registadas', value: fins.length, icon: FiCrosshair, color: 'text-amber-500', bg: 'bg-amber-50' },
    { label: 'Zonas Seguras', value: zones.length, icon: FiShield, color: 'text-violet-500', bg: 'bg-violet-50' },
  ]

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Administração</h1>
        <p className="text-gray-500 text-sm mt-0.5">Visão geral do sistema TrackerFin</p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        {stats.map(({ label, value, icon: Icon, color, bg }) => (
          <div key={label} className="bg-white rounded-xl border border-gray-100 p-4">
            <div className="flex items-center gap-3 mb-2">
              <div className={`w-9 h-9 ${bg} rounded-lg flex items-center justify-center`}>
                <Icon size={18} className={color} />
              </div>
            </div>
            <p className="text-2xl font-bold text-gray-900">{value}</p>
            <p className="text-xs text-gray-500 mt-0.5">{label}</p>
          </div>
        ))}
      </div>

      {/* Recent Sessions */}
      <div className="bg-white rounded-xl border border-gray-100 overflow-hidden">
        <div className="px-4 py-3 border-b border-gray-100">
          <h2 className="font-semibold text-gray-900 text-sm">Sessões Recentes (sistema)</h2>
        </div>
        {sessions.length === 0 ? (
          <div className="p-8 text-center text-sm text-gray-400">Sem sessões registadas no sistema.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-gray-100">
                  <th className="text-left px-4 py-2 text-xs font-medium text-gray-500 uppercase">ID</th>
                  <th className="text-left px-4 py-2 text-xs font-medium text-gray-500 uppercase">Utilizador</th>
                  <th className="text-left px-4 py-2 text-xs font-medium text-gray-500 uppercase">Quilha</th>
                  <th className="text-left px-4 py-2 text-xs font-medium text-gray-500 uppercase">Status</th>
                  <th className="text-left px-4 py-2 text-xs font-medium text-gray-500 uppercase">Distância</th>
                </tr>
              </thead>
              <tbody>
                {sessions.slice(0, 20).map((session) => (
                  <tr key={session.id} className="border-b border-gray-50 last:border-0">
                    <td className="px-4 py-2.5 text-sm text-gray-900 font-mono">#{session.id}</td>
                    <td className="px-4 py-2.5 text-sm text-gray-600">{session.User?.name || `User #${session.userId}`}</td>
                    <td className="px-4 py-2.5 text-sm text-gray-600">{session.Fin?.name || '—'}</td>
                    <td className="px-4 py-2.5">
                      <span className={`inline-block px-2 py-0.5 text-xs font-medium rounded-full ${
                        session.status === 'active'
                          ? 'bg-cyan-50 text-cyan-700'
                          : 'bg-emerald-50 text-emerald-700'
                      }`}>
                        {session.status === 'active' ? 'Ativa' : 'Concluída'}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-sm text-gray-600">
                      {session.totalDistance ? `${(session.totalDistance / 1000).toFixed(1)} km` : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}

export default AdminDashboard
