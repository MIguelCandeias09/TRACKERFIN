import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { FiPlay, FiSquare, FiActivity, FiNavigation, FiZap, FiClock, FiChevronRight, FiCrosshair } from 'react-icons/fi'
import useAuthStore from '../stores/useAuthStore'
import useSessionStore from '../stores/useSessionStore'
import useSocketStore from '../stores/useSocketStore'
import sessionService from '../services/sessionService'
import finService from '../services/finService'
import socketService from '../services/socketService'
import { Modal } from '../components/common/SharedComponents'
import { format } from 'date-fns'
import { pt } from 'date-fns/locale'

function Dashboard() {
  const queryClient = useQueryClient()
  const { user } = useAuthStore()
  const { activeSession, setActiveSession, clearActiveSession } = useSessionStore()
  const { joinSession, leaveSession } = useSocketStore()
  const [startModal, setStartModal] = useState(false)
  const [selectedFin, setSelectedFin] = useState('')
  const [livePosition, setLivePosition] = useState(null)

  // Join/leave socket room for active session and listen for GPS updates
  useEffect(() => {
    if (!activeSession?.id) {
      setLivePosition(null)
      return
    }

    joinSession(activeSession.id)

    const unsub = socketService.onTrackingUpdate((data) => {
      if (data.sessionId === activeSession.id) {
        setLivePosition({
          lat: data.latitude,
          lng: data.longitude,
          speed: data.speed,
          time: data.recordedAt,
        })
      }
    })

    return () => {
      leaveSession(activeSession.id)
      unsub?.()
    }
  }, [activeSession?.id])

  const { data: fins = [] } = useQuery({
    queryKey: ['fins'],
    queryFn: finService.getMyFins,
  })

  const { data: sessions = [] } = useQuery({
    queryKey: ['sessions', { limit: 5 }],
    queryFn: () => sessionService.getAll({ limit: 5 }),
  })

  const startMutation = useMutation({
    mutationFn: (data) => sessionService.create(data),
    onSuccess: (session) => {
      setActiveSession(session)
      setStartModal(false)
      queryClient.invalidateQueries({ queryKey: ['sessions'] })
    },
  })

  const endMutation = useMutation({
    mutationFn: (id) => sessionService.end(id),
    onSuccess: () => {
      clearActiveSession()
      queryClient.invalidateQueries({ queryKey: ['sessions'] })
    },
  })

  const handleStartSession = (e) => {
    e.preventDefault()
    if (!selectedFin) return
    startMutation.mutate({ finId: parseInt(selectedFin) })
  }

  // Calculate stats from recent sessions
  const totalSessions = sessions.length
  const totalDistance = sessions.reduce((sum, s) => sum + (s.totalDistance || 0), 0)
  const maxSpeed = sessions.reduce((max, s) => Math.max(max, s.maxSpeed || 0), 0)
  const totalWaves = sessions.reduce((sum, s) => sum + (s.wavesCaught || 0), 0)

  const stats = [
    { label: 'Sessões', value: totalSessions, icon: FiActivity, color: 'text-cyan-500', bg: 'bg-cyan-50' },
    { label: 'Distância Total', value: `${(totalDistance / 1000).toFixed(1)} km`, icon: FiNavigation, color: 'text-emerald-500', bg: 'bg-emerald-50' },
    { label: 'Vel. Máxima', value: `${maxSpeed.toFixed(1)} km/h`, icon: FiZap, color: 'text-amber-500', bg: 'bg-amber-50' },
    { label: 'Ondas', value: totalWaves, icon: FiCrosshair, color: 'text-violet-500', bg: 'bg-violet-50' },
  ]

  return (
    <div>
      {/* Welcome + Start Session */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">
            Olá, {user?.name?.split(' ')[0] || 'Surfista'}!
          </h1>
          <p className="text-gray-500 text-sm mt-0.5">Resumo das tuas sessões de surf</p>
        </div>

        {!activeSession ? (
          <button
            onClick={() => setStartModal(true)}
            className="flex items-center gap-2 px-5 py-2.5 bg-cyan-500 text-white rounded-lg text-sm font-semibold hover:bg-cyan-600 transition-colors shadow-sm"
          >
            <FiPlay size={16} />
            Iniciar Sessão
          </button>
        ) : (
          <button
            onClick={() => endMutation.mutate(activeSession.id)}
            disabled={endMutation.isPending}
            className="flex items-center gap-2 px-5 py-2.5 bg-red-500 text-white rounded-lg text-sm font-semibold hover:bg-red-600 disabled:opacity-50 transition-colors"
          >
            <FiSquare size={16} />
            {endMutation.isPending ? 'A terminar...' : 'Terminar Sessão'}
          </button>
        )}
      </div>

      {/* Active Session Banner */}
      {activeSession && (
        <div className="mb-6 bg-cyan-50 border border-cyan-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center gap-3">
          <div className="flex items-center gap-3 flex-1">
            <div className="w-3 h-3 bg-cyan-500 rounded-full animate-pulse-dot" />
            <div>
              <p className="text-sm font-semibold text-cyan-800">Sessão em direto</p>
              <p className="text-xs text-cyan-600">
                Quilha: {activeSession.Fin?.name || `#${activeSession.finId}`}
                {activeSession.SafeZone && ` · Zona: ${activeSession.SafeZone.name}`}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-4 text-xs">
            {livePosition && (
              <span className="text-cyan-700 font-mono">
                {livePosition.lat.toFixed(5)}, {livePosition.lng.toFixed(5)}
                {livePosition.speed != null && ` · ${livePosition.speed.toFixed(1)} km/h`}
              </span>
            )}
            <div className="flex items-center gap-1 text-sm font-mono text-cyan-700">
              <FiClock size={14} />
              <span>A decorrer</span>
            </div>
          </div>
        </div>
      )}

      {/* Stats Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        {stats.map(({ label, value, icon: Icon, color, bg }) => (
          <div key={label} className="bg-white rounded-xl border border-gray-100 p-4 hover:shadow-sm transition-shadow">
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

      {/* My Fins */}
      <div className="mb-6">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-lg font-bold text-gray-900">Minhas Quilhas</h2>
          <Link to="/fins" className="text-sm text-cyan-500 hover:text-cyan-600 font-medium flex items-center gap-1">
            Ver todas <FiChevronRight size={14} />
          </Link>
        </div>
        {fins.length === 0 ? (
          <div className="bg-white rounded-xl border border-gray-100 p-6 text-center">
            <p className="text-sm text-gray-500">Sem quilhas registadas.</p>
            <Link to="/fins" className="text-sm text-cyan-500 font-medium mt-1 inline-block">Registar quilha</Link>
          </div>
        ) : (
          <div className="flex gap-3 overflow-x-auto pb-1">
            {fins.map((fin) => (
              <div key={fin.id} className="flex-shrink-0 w-48 bg-white rounded-xl border border-gray-100 p-4">
                <p className="font-medium text-gray-900 text-sm truncate">{fin.name}</p>
                <p className="text-xs text-gray-400 font-mono mt-0.5">{fin.finUid}</p>
                <div className="flex items-center gap-1 mt-2">
                  <span className={`w-1.5 h-1.5 rounded-full ${fin.status === 'active' ? 'bg-emerald-400' : 'bg-gray-300'}`} />
                  <span className="text-xs text-gray-500 capitalize">{fin.status === 'active' ? 'Ativa' : 'Inativa'}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Recent Sessions */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-lg font-bold text-gray-900">Sessões Recentes</h2>
          <Link to="/sessions" className="text-sm text-cyan-500 hover:text-cyan-600 font-medium flex items-center gap-1">
            Ver todas <FiChevronRight size={14} />
          </Link>
        </div>
        {sessions.length === 0 ? (
          <div className="bg-white rounded-xl border border-gray-100 p-6 text-center">
            <p className="text-sm text-gray-500">Ainda não tens sessões registadas. Inicia a tua primeira sessão!</p>
          </div>
        ) : (
          <div className="bg-white rounded-xl border border-gray-100 overflow-hidden">
            <table className="w-full">
              <thead>
                <tr className="border-b border-gray-100">
                  <th className="text-left px-4 py-3 text-xs font-medium text-gray-500 uppercase">Data</th>
                  <th className="text-left px-4 py-3 text-xs font-medium text-gray-500 uppercase hidden sm:table-cell">Quilha</th>
                  <th className="text-left px-4 py-3 text-xs font-medium text-gray-500 uppercase">Distância</th>
                  <th className="text-left px-4 py-3 text-xs font-medium text-gray-500 uppercase hidden md:table-cell">Vel. Máx</th>
                  <th className="text-left px-4 py-3 text-xs font-medium text-gray-500 uppercase">Status</th>
                </tr>
              </thead>
              <tbody>
                {sessions.map((session) => (
                  <tr key={session.id} className="border-b border-gray-50 last:border-0 hover:bg-gray-50 transition-colors">
                    <td className="px-4 py-3">
                      <Link to={`/sessions/${session.id}`} className="text-sm font-medium text-gray-900 hover:text-cyan-500">
                        {session.startTime ? format(new Date(session.startTime), "dd MMM, HH:mm", { locale: pt }) : '—'}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-600 hidden sm:table-cell">
                      {session.Fin?.name || '—'}
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-900 font-medium">
                      {session.totalDistance ? `${(session.totalDistance / 1000).toFixed(1)} km` : '—'}
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-600 hidden md:table-cell">
                      {session.maxSpeed ? `${session.maxSpeed.toFixed(1)} km/h` : '—'}
                    </td>
                    <td className="px-4 py-3">
                      <span className={`inline-block px-2 py-0.5 text-xs font-medium rounded-full ${
                        session.status === 'active'
                          ? 'bg-cyan-50 text-cyan-700 border border-cyan-200'
                          : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      }`}>
                        {session.status === 'active' ? 'Ativa' : 'Concluída'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Start Session Modal */}
      <Modal isOpen={startModal} onClose={() => setStartModal(false)} title="Iniciar Sessão">
        <form onSubmit={handleStartSession} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Seleciona uma quilha</label>
            <select
              value={selectedFin}
              onChange={(e) => setSelectedFin(e.target.value)}
              required
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-cyan-500"
            >
              <option value="">Escolher quilha...</option>
              {fins.map((fin) => (
                <option key={fin.id} value={fin.id}>
                  {fin.name} ({fin.finUid})
                </option>
              ))}
            </select>
          </div>
          {fins.length === 0 && (
            <p className="text-sm text-amber-600">Precisas de registar uma quilha primeiro.</p>
          )}
          <button
            type="submit"
            disabled={startMutation.isPending || fins.length === 0}
            className="w-full py-2.5 bg-cyan-500 text-white rounded-lg text-sm font-semibold hover:bg-cyan-600 disabled:opacity-50 transition-colors"
          >
            {startMutation.isPending ? 'A iniciar...' : 'Iniciar'}
          </button>
          {startMutation.isError && (
            <p className="text-sm text-red-600">{startMutation.error?.response?.data?.message || 'Erro ao iniciar sessão.'}</p>
          )}
        </form>
      </Modal>
    </div>
  )
}

export default Dashboard
