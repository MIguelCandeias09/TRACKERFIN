import { useState, useRef, useEffect } from 'react'
import { useParams, Link, useNavigate } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  FiArrowLeft, FiClock, FiNavigation, FiZap, FiTarget,
  FiAlertTriangle, FiMoreVertical, FiShare2, FiTrash2,
  FiThermometer, FiWind, FiDroplet,
} from 'react-icons/fi'
import sessionService from '../services/sessionService'
import SessionRouteMap from '../components/features/Maps/SessionRouteMap'
import SpeedChart from '../components/features/Charts/SpeedChart'
import { format } from 'date-fns'
import { pt } from 'date-fns/locale'

function SessionDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [menuOpen, setMenuOpen] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const menuRef = useRef(null)

  const { data: session, isLoading, error } = useQuery({
    queryKey: ['session', id],
    queryFn: () => sessionService.getById(id),
  })

  // Close menu when clicking outside
  useEffect(() => {
    const handler = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setMenuOpen(false)
      }
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [])

  const formatDuration = (start, end) => {
    if (!start || !end) return '—'
    const ms = new Date(end) - new Date(start)
    const mins = Math.floor(ms / 60000)
    const hrs = Math.floor(mins / 60)
    const rem = mins % 60
    return hrs > 0 ? `${hrs}h ${rem}m` : `${rem}m`
  }

  const handleShare = async () => {
    setMenuOpen(false)
    const text = session
      ? `TrackerFin — Sessão de surf ${format(new Date(session.startTime), "dd/MM/yyyy", { locale: pt })}\n` +
        `Duração: ${formatDuration(session.startTime, session.endTime)}\n` +
        `Distância: ${session.totalDistance ? (session.totalDistance / 1000).toFixed(2) + ' km' : '—'}\n` +
        `Vel. máx: ${session.maxSpeed ? session.maxSpeed.toFixed(1) + ' km/h' : '—'}`
      : ''
    if (navigator.share) {
      await navigator.share({ title: 'TrackerFin', text }).catch(() => {})
    } else {
      await navigator.clipboard.writeText(text)
      alert('Resultados copiados para a área de transferência!')
    }
  }

  const handleDelete = async () => {
    setMenuOpen(false)
    if (!window.confirm('Tens a certeza que queres eliminar esta sessão? Esta ação é irreversível.')) return
    setDeleting(true)
    try {
      await sessionService.delete(id)
      queryClient.invalidateQueries({ queryKey: ['sessions'] })
      navigate('/sessions')
    } catch {
      alert('Erro ao eliminar sessão.')
      setDeleting(false)
    }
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
      value: session.wavesCaught ?? '0',
      icon: FiTarget,
      color: 'text-violet-500',
      bg: 'bg-violet-50',
    },
  ]

  const trackingPoints = session.trackingPoints || []
  const alerts = session.alerts || []

  return (
    <div className="animate-fadeInUp">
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
              {session.fin && ` · Quilha: ${session.fin.name}`}
            </p>
          </div>

          {/* Status badge + actions menu */}
          <div className="flex items-center gap-2 self-start">
            <span className={`px-3 py-1 text-xs font-semibold rounded-full ${
              session.status === 'active'
                ? 'bg-cyan-50 text-cyan-700 border border-cyan-200'
                : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
            }`}>
              {session.status === 'active' ? 'Ativa' : 'Concluída'}
            </span>

            {/* ⋮ menu */}
            <div className="relative" ref={menuRef}>
              <button
                onClick={() => setMenuOpen((o) => !o)}
                disabled={deleting}
                className="w-8 h-8 flex items-center justify-center rounded-lg border border-gray-200 text-gray-500 hover:text-gray-700 hover:border-gray-300 hover:bg-gray-50 transition-all disabled:opacity-50"
              >
                {deleting
                  ? <div className="w-3.5 h-3.5 border-2 border-gray-400 border-t-transparent rounded-full animate-spin" />
                  : <FiMoreVertical size={15} />
                }
              </button>

              {menuOpen && (
                <div className="absolute right-0 top-full mt-1.5 w-44 bg-white border border-gray-200 rounded-xl shadow-lg z-50 overflow-hidden">
                  <button
                    onClick={handleShare}
                    className="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm text-gray-700 hover:bg-gray-50 transition-colors"
                  >
                    <FiShare2 size={14} className="text-gray-400" />
                    Partilhar
                  </button>
                  <div className="border-t border-gray-100" />
                  <button
                    onClick={handleDelete}
                    className="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm text-red-600 hover:bg-red-50 transition-colors"
                  >
                    <FiTrash2 size={14} />
                    Eliminar sessão
                  </button>
                </div>
              )}
            </div>
          </div>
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

      {/* Weather conditions during session */}
      {(session.weatherTemp != null || session.weatherWaveHeight != null || session.weatherWindSpeed != null) && (
        <div className="bg-white rounded-xl border border-gray-100 p-4 mb-6">
          <h2 className="text-sm font-semibold text-gray-900 mb-3">Condições durante a sessão</h2>
          <div className="grid grid-cols-3 gap-3">
            {session.weatherTemp != null && (
              <div className="flex items-center gap-2.5 bg-orange-50 rounded-lg px-3 py-2.5">
                <FiThermometer size={18} className="text-orange-400 flex-shrink-0" />
                <div>
                  <p className="text-lg font-bold text-gray-900 leading-none">{Math.round(session.weatherTemp)}°C</p>
                  <p className="text-xs text-gray-400 mt-0.5">Temperatura</p>
                </div>
              </div>
            )}
            {session.weatherWindSpeed != null && (
              <div className="flex items-center gap-2.5 bg-sky-50 rounded-lg px-3 py-2.5">
                <FiWind size={18} className="text-sky-400 flex-shrink-0" />
                <div>
                  <p className="text-lg font-bold text-gray-900 leading-none">{Math.round(session.weatherWindSpeed)} km/h</p>
                  <p className="text-xs text-gray-400 mt-0.5">Vento</p>
                </div>
              </div>
            )}
            {session.weatherWaveHeight != null && (
              <div className="flex items-center gap-2.5 bg-cyan-50 rounded-lg px-3 py-2.5">
                <FiDroplet size={18} className="text-cyan-500 flex-shrink-0" />
                <div>
                  <p className="text-lg font-bold text-gray-900 leading-none">{session.weatherWaveHeight.toFixed(1)} m</p>
                  <p className="text-xs text-gray-400 mt-0.5">
                    Ondas{session.weatherSwellHeight != null ? ` · total ${session.weatherSwellHeight.toFixed(1)}m` : ''}
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* GPS Route Map */}
      <div className="bg-white rounded-xl border border-gray-100 p-4 mb-6">
        <h2 className="text-sm font-semibold text-gray-900 mb-3">Percurso GPS</h2>
        <SessionRouteMap
          trackingPoints={trackingPoints}
          alerts={alerts}
          safeZone={session.safeZone}
          className="h-80"
        />
      </div>

      {/* Speed Chart */}
      {trackingPoints.length > 0 && (
        <div className="bg-white rounded-xl border border-gray-100 p-4 mb-6">
          <h2 className="text-sm font-semibold text-gray-900 mb-3">Velocidade ao longo do tempo</h2>
          <SpeedChart trackingPoints={trackingPoints} className="h-48" />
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
