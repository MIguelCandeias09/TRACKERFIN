import { useQuery } from '@tanstack/react-query'
import { FiClock, FiNavigation, FiZap, FiActivity, FiTrendingUp, FiCalendar } from 'react-icons/fi'
import sessionService from '../services/sessionService'
import { formatDuration, formatSpeed } from '../utils/formatters'
import { ErrorBanner } from '../components/ui'

// Teto de sessões trazidas para agregar no cliente. A agregação certa é um
// endpoint no backend, que não existe — até existir, os rótulos dizem sobre
// quantas sessões é que cada número foi calculado, em vez de mentirem
// "histórico completo". Ver DIVIDA_TECNICA.md.
const STATS_LIMIT = 100

// --- helpers ---
const monthName = (date) =>
  date.toLocaleDateString('pt-PT', { month: 'long', year: 'numeric' })

function Statistics() {
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['sessions-stats'],
    queryFn: () => sessionService.getAll({ limit: STATS_LIMIT }),
  })

  const sessions = data?.sessions ?? []
  const total = data?.total ?? 0
  const isTruncated = total > sessions.length
  // "últimas 100 de 247 sessões" quando há truncatura; nada quando não há
  const scopeLabel = isTruncated
    ? `últimas ${sessions.length} de ${total} sessões`
    : 'histórico completo'

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 border-4 border-gray-200 border-t-cyan-500 rounded-full animate-spin" />
      </div>
    )
  }

  if (isError) {
    return (
      <div className="animate-fadeInUp">
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-gray-900">Estatísticas</h1>
        </div>
        <ErrorBanner
          message="Não foi possível carregar as tuas sessões para analisar."
          onRetry={refetch}
        />
      </div>
    )
  }

  const completed = sessions.filter((s) => s.status === 'completed')
  const now = new Date()
  const thisMonth = completed.filter((s) => {
    const d = new Date(s.startTime)
    return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear()
  })

  // Global stats
  const totalMs = completed.reduce((sum, s) => {
    if (!s.startTime || !s.endTime) return sum
    return sum + (new Date(s.endTime) - new Date(s.startTime))
  }, 0)
  const totalDistanceKm = completed.reduce((sum, s) => sum + (s.totalDistance || 0), 0) / 1000
  const speeds = completed.filter((s) => s.avgSpeed > 0).map((s) => s.avgSpeed)
  const globalAvgSpeed = speeds.length ? speeds.reduce((a, b) => a + b, 0) / speeds.length : 0
  const globalMaxSpeed = completed.reduce((max, s) => Math.max(max, s.maxSpeed || 0), 0)

  // This month stats
  const monthMs = thisMonth.reduce((sum, s) => {
    if (!s.startTime || !s.endTime) return sum
    return sum + (new Date(s.endTime) - new Date(s.startTime))
  }, 0)
  const monthDistanceKm = thisMonth.reduce((sum, s) => sum + (s.totalDistance || 0), 0) / 1000

  // Bar chart — last 8 sessions by distance
  const chartData = completed
    .slice(0, 8)
    .reverse()
    .map((s) => ({
      label: s.startTime ? new Date(s.startTime).toLocaleDateString('pt-PT', { day: '2-digit', month: '2-digit' }) : '—',
      distance: (s.totalDistance || 0) / 1000,
      duration: s.startTime && s.endTime ? new Date(s.endTime) - new Date(s.startTime) : 0,
      speed: s.maxSpeed || 0,
    }))
  const maxDistance = Math.max(...chartData.map((d) => d.distance), 0.1)

  const statCards = [
    {
      label: 'Tempo na água este mês',
      value: monthMs > 0 ? formatDuration(monthMs) : '—',
      sub: monthName(now),
      icon: FiClock,
      color: 'text-cyan-500',
      bg: 'bg-cyan-50',
    },
    {
      label: 'Distância este mês',
      value: `${monthDistanceKm.toFixed(1)} km`,
      sub: `${thisMonth.length} sessões`,
      icon: FiCalendar,
      color: 'text-violet-500',
      bg: 'bg-violet-50',
    },
    {
      label: 'Velocidade Média',
      value: globalAvgSpeed > 0 ? formatSpeed(globalAvgSpeed) : '—',
      sub: scopeLabel,
      icon: FiZap,
      color: 'text-amber-500',
      bg: 'bg-amber-50',
    },
    {
      label: isTruncated ? 'Distância Percorrida' : 'Distância Total Percorrida',
      value: `${totalDistanceKm.toFixed(1)} km`,
      sub: `${completed.length} sessões concluídas · ${scopeLabel}`,
      icon: FiNavigation,
      color: 'text-emerald-500',
      bg: 'bg-emerald-50',
    },
    {
      label: isTruncated ? 'Tempo na Água' : 'Tempo Total na Água',
      value: totalMs > 0 ? formatDuration(totalMs) : '—',
      sub: scopeLabel,
      icon: FiActivity,
      color: 'text-rose-500',
      bg: 'bg-rose-50',
    },
    {
      label: 'Velocidade Máxima',
      value: globalMaxSpeed > 0 ? formatSpeed(globalMaxSpeed) : '—',
      sub: isTruncated ? scopeLabel : 'recorde pessoal',
      icon: FiTrendingUp,
      color: 'text-orange-500',
      bg: 'bg-orange-50',
    },
  ]

  return (
    <div className="animate-fadeInUp">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Estatísticas</h1>
        <p className="text-gray-500 text-sm mt-0.5">Análise do teu desempenho no surf</p>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-4 mb-8">
        {statCards.map(({ label, value, sub, icon: Icon, color, bg }, i) => (
          <div key={label} className={`bg-white rounded-xl border border-gray-100 p-5 hover-lift animate-fadeInUp stagger-${i + 1}`}>
            <div className="flex items-center gap-2 mb-3">
              <div className={`w-9 h-9 ${bg} rounded-lg flex items-center justify-center`}>
                <Icon size={18} className={color} />
              </div>
              <span className="text-xs text-gray-500 leading-tight">{label}</span>
            </div>
            <p className="text-2xl font-bold text-gray-900">{value}</p>
            <p className="text-xs text-gray-400 mt-1">{sub}</p>
          </div>
        ))}
      </div>

      {/* Bar chart — Distância por sessão */}
      <div className="bg-white rounded-xl border border-gray-100 p-5 mb-6">
        <h2 className="text-sm font-semibold text-gray-900 mb-1">Distância por Sessão</h2>
        <p className="text-xs text-gray-400 mb-5">Últimas {chartData.length} sessões concluídas (km)</p>

        {chartData.length === 0 ? (
          <div className="h-40 flex items-center justify-center text-sm text-gray-400">
            Sem sessões concluídas para mostrar.
          </div>
        ) : (
          <div className="flex items-end gap-2 h-40">
            {chartData.map((d, i) => {
              const heightPct = maxDistance > 0 ? (d.distance / maxDistance) * 100 : 0
              return (
                <div key={i} className="flex-1 flex flex-col items-center gap-1 group">
                  {/* Tooltip */}
                  <div className="opacity-0 group-hover:opacity-100 transition-opacity bg-gray-900 text-white text-xs rounded px-2 py-1 whitespace-nowrap pointer-events-none mb-1">
                    {d.distance.toFixed(2)} km
                    {d.speed > 0 && ` · ${formatSpeed(d.speed)}`}
                  </div>
                  {/* Bar */}
                  <div
                    className="w-full bg-cyan-400 hover:bg-cyan-500 rounded-t-md transition-colors animate-bar-grow"
                    style={{ height: `${Math.max(heightPct, 4)}%`, animationDelay: `${i * 0.06}s` }}
                  />
                  {/* Label */}
                  <span className="text-[10px] text-gray-400 mt-1 truncate w-full text-center">{d.label}</span>
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* Sessions breakdown table */}
      {completed.length > 0 && (
        <div className="bg-white rounded-xl border border-gray-100 overflow-hidden">
          <div className="px-5 py-4 border-b border-gray-100">
            <h2 className="text-sm font-semibold text-gray-900">Resumo por Sessão</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-100">
                  <th className="text-left px-5 py-3 text-xs font-medium text-gray-500 uppercase">Data</th>
                  <th className="text-left px-5 py-3 text-xs font-medium text-gray-500 uppercase">Duração</th>
                  <th className="text-left px-5 py-3 text-xs font-medium text-gray-500 uppercase">Distância</th>
                  <th className="text-left px-5 py-3 text-xs font-medium text-gray-500 uppercase hidden sm:table-cell">Vel. Máx.</th>
                  <th className="text-left px-5 py-3 text-xs font-medium text-gray-500 uppercase hidden md:table-cell">Quilha</th>
                </tr>
              </thead>
              <tbody>
                {completed.slice(0, 10).map((s) => {
                  const dur = s.startTime && s.endTime ? new Date(s.endTime) - new Date(s.startTime) : 0
                  return (
                    <tr key={s.id} className="border-b border-gray-50 last:border-0 hover:bg-gray-50 transition-colors">
                      <td className="px-5 py-3 text-gray-900 font-medium">
                        {s.startTime ? new Date(s.startTime).toLocaleDateString('pt-PT', { day: '2-digit', month: '2-digit', year: '2-digit' }) : '—'}
                      </td>
                      <td className="px-5 py-3 text-gray-600">{dur > 0 ? formatDuration(dur) : '—'}</td>
                      <td className="px-5 py-3 text-gray-600">
                        {s.totalDistance ? `${(s.totalDistance / 1000).toFixed(2)} km` : '—'}
                      </td>
                      <td className="px-5 py-3 text-gray-600 hidden sm:table-cell">
                        {s.maxSpeed ? formatSpeed(s.maxSpeed) : '—'}
                      </td>
                      <td className="px-5 py-3 text-gray-600 hidden md:table-cell">
                        {s.fin?.name || '—'}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {sessions.length === 0 && (
        <div className="bg-white rounded-xl border border-gray-100 p-12 text-center">
          <FiActivity size={28} className="text-gray-300 mx-auto mb-3" />
          <p className="text-sm text-gray-500">Ainda não tens sessões para analisar.</p>
        </div>
      )}
    </div>
  )
}

export default Statistics
