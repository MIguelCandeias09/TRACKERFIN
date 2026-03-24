import { useParams, Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { FiArrowLeft, FiClock, FiNavigation, FiZap, FiTarget, FiAlertTriangle } from 'react-icons/fi'
import sessionService from '../services/sessionService'
import { format } from 'date-fns'
import { pt } from 'date-fns/locale'

function SessionDetail() {
  const { id } = useParams()

  const { data: session, isLoading, error } = useQuery({
    queryKey: ['session', id],
    queryFn: () => sessionService.getById(id),
  })

  const formatDuration = (start, end) => {
    if (!start || !end) return '—'
    const ms = new Date(end) - new Date(start)
    const mins = Math.floor(ms / 60000)
    const hrs = Math.floor(mins / 60)
    const rem = mins % 60
    return hrs > 0 ? `${hrs}h ${rem}m` : `${rem}m`
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 border-4 border-gray-200 border-t-cyan-500 rounded-full animate-spin" />
      </div>
    )
  }

  if (error || !session) {
    return (
      <div className="text-center py-16">
        <p className="text-gray-500 mb-4">Sessão não encontrada.</p>
        <Link to="/sessions" className="text-cyan-500 font-medium text-sm hover:text-cyan-600">
          Voltar às sessões
        </Link>
      </div>
    )
  }

  const stats = [
    {
      label: 'Duração',
      value: formatDuration(session.startTime, session.endTime),
      icon: FiClock,
      color: 'text-cyan-500',
      bg: 'bg-cyan-50',
    },
    {
      label: 'Distância',
      value: session.totalDistance ? `${(session.totalDistance / 1000).toFixed(2)} km` : '—',
      icon: FiNavigation,
      color: 'text-emerald-500',
      bg: 'bg-emerald-50',
    },
    {
      label: 'Vel. Máxima',
      value: session.maxSpeed ? `${session.maxSpeed.toFixed(1)} km/h` : '—',
      icon: FiZap,
      color: 'text-amber-500',
      bg: 'bg-amber-50',
    },
    {
      label: 'Ondas',
      value: session.wavesCaught ?? '—',
      icon: FiTarget,
      color: 'text-violet-500',
      bg: 'bg-violet-50',
    },
  ]

  const trackingPoints = session.TrackingPoints || []
  const alerts = session.Alerts || []

  return (
    <div>
      {/* Back + Header */}
      <div className="mb-6">
        <Link to="/sessions" className="inline-flex items-center gap-1 text-sm text-gray-500 hover:text-gray-700 mb-3 transition-colors">
          <FiArrowLeft size={14} /> Voltar às sessões
        </Link>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">
              {session.startTime
                ? format(new Date(session.startTime), "EEEE, dd 'de' MMMM yyyy", { locale: pt })
                : 'Sessão'}
            </h1>
            <p className="text-gray-500 text-sm mt-0.5">
              {session.startTime ? format(new Date(session.startTime), "HH:mm", { locale: pt }) : ''}
              {session.endTime ? ` — ${format(new Date(session.endTime), "HH:mm", { locale: pt })}` : ' — em progresso'}
              {session.Fin && ` · Quilha: ${session.Fin.name}`}
            </p>
          </div>
          <span className={`self-start px-3 py-1 text-xs font-semibold rounded-full ${
            session.status === 'active'
              ? 'bg-cyan-50 text-cyan-700 border border-cyan-200'
              : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
          }`}>
            {session.status === 'active' ? 'Ativa' : 'Concluída'}
          </span>
        </div>
      </div>

      {/* Stats Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        {stats.map(({ label, value, icon: Icon, color, bg }) => (
          <div key={label} className="bg-white rounded-xl border border-gray-100 p-4">
            <div className="flex items-center gap-2 mb-2">
              <div className={`w-8 h-8 ${bg} rounded-lg flex items-center justify-center`}>
                <Icon size={16} className={color} />
              </div>
              <span className="text-xs text-gray-500">{label}</span>
            </div>
            <p className="text-xl font-bold text-gray-900">{value}</p>
          </div>
        ))}
      </div>

      {/* Map placeholder */}
      <div className="bg-white rounded-xl border border-gray-100 p-4 mb-6">
        <h2 className="text-sm font-semibold text-gray-900 mb-3">Percurso GPS</h2>
        {trackingPoints.length > 0 ? (
          <div className="h-80 bg-gray-100 rounded-lg flex items-center justify-center">
            <div className="text-center">
              <FiNavigation size={32} className="text-gray-300 mx-auto mb-2" />
              <p className="text-sm text-gray-500">{trackingPoints.length} pontos registados</p>
              <p className="text-xs text-gray-400 mt-1">Mapa disponível quando Mapbox estiver configurado</p>
            </div>
          </div>
        ) : (
          <div className="h-40 bg-gray-50 rounded-lg flex items-center justify-center">
            <p className="text-sm text-gray-400">Sem dados GPS registados nesta sessão.</p>
          </div>
        )}
      </div>

      {/* Speed chart placeholder */}
      {trackingPoints.length > 0 && (
        <div className="bg-white rounded-xl border border-gray-100 p-4 mb-6">
          <h2 className="text-sm font-semibold text-gray-900 mb-3">Velocidade ao longo do tempo</h2>
          <div className="h-48 flex items-end gap-px px-2">
            {trackingPoints.slice(0, 60).map((point, i) => {
              const speed = point.speed || 0
              const maxS = Math.max(...trackingPoints.map((p) => p.speed || 0), 1)
              const heightPct = (speed / maxS) * 100
              return (
                <div
                  key={point.id || i}
                  className="flex-1 bg-cyan-400 rounded-t-sm min-w-[2px] transition-all hover:bg-cyan-500"
                  style={{ height: `${Math.max(heightPct, 2)}%` }}
                  title={`${speed.toFixed(1)} km/h`}
                />
              )
            })}
          </div>
          <div className="flex justify-between mt-2 text-xs text-gray-400 px-2">
            <span>Início</span>
            <span>Fim</span>
          </div>
        </div>
      )}

      {/* Alerts */}
      {alerts.length > 0 && (
        <div className="bg-white rounded-xl border border-gray-100 p-4">
          <h2 className="text-sm font-semibold text-gray-900 mb-3 flex items-center gap-2">
            <FiAlertTriangle size={16} className="text-amber-500" />
            Alertas ({alerts.length})
          </h2>
          <div className="space-y-2">
            {alerts.map((alert) => (
              <div key={alert.id} className="flex items-start gap-3 p-3 bg-amber-50 border border-amber-100 rounded-lg">
                <FiAlertTriangle size={16} className="text-amber-500 mt-0.5 flex-shrink-0" />
                <div>
                  <p className="text-sm font-medium text-gray-900 capitalize">{alert.type?.replace('_', ' ')}</p>
                  <p className="text-xs text-gray-500 mt-0.5">{alert.message}</p>
                  {alert.createdAt && (
                    <p className="text-xs text-gray-400 mt-1">
                      {format(new Date(alert.createdAt), "HH:mm:ss", { locale: pt })}
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Notes */}
      {session.notes && (
        <div className="bg-white rounded-xl border border-gray-100 p-4 mt-6">
          <h2 className="text-sm font-semibold text-gray-900 mb-2">Notas</h2>
          <p className="text-sm text-gray-600">{session.notes}</p>
        </div>
      )}
    </div>
  )
}

export default SessionDetail
