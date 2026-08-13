import { useEffect } from 'react'
import { Navigate } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { FiUsers, FiAlertTriangle, FiShield, FiDroplet } from 'react-icons/fi'
import { format, formatDistanceToNow } from 'date-fns'
import { pt } from 'date-fns/locale'
import useAuthStore from '../stores/useAuthStore'
import lifeguardService from '../services/lifeguardService'
import socketService from '../services/socketService'
import LifeguardMap from '../components/features/Maps/LifeguardMap'
import { formatSpeed } from '../utils/formatters'
import { Card, Badge, PageHeader, ErrorBanner, EmptyState } from '../components/ui'
import LiveStatusBadge from '../components/common/LiveStatusBadge'

/**
 * Posto de Vigilância — vista operacional do nadador-salvador.
 * Mostra os surfistas com sessão ativa (mapa + tabela com última posição e
 * contactos) e o registo de alertas do dia, com atualização em tempo real.
 */
function LifeguardDashboard() {
  const { user } = useAuthStore()
  const queryClient = useQueryClient()

  const { data, isLoading, isError, refetch, dataUpdatedAt } = useQuery({
    queryKey: ['lifeguard-overview'],
    queryFn: lifeguardService.getOverview,
    refetchInterval: 15_000,
    enabled: !!user && (user.role === 'admin' || user.isApproved),
  })

  // Atualizar imediatamente quando chega um alerta em tempo real (zona ou bateria)
  useEffect(() => {
    socketService.joinLifeguard()
    const invalidate = () => queryClient.invalidateQueries({ queryKey: ['lifeguard-overview'] })
    const unsubZone = socketService.onZoneAlert(invalidate)
    const unsubBattery = socketService.onLowBattery(invalidate)
    return () => {
      unsubZone()
      unsubBattery()
    }
  }, [queryClient])

  // Nadador-salvador por aprovar não tem acesso a dados de outros surfistas —
  // o Dashboard normal mostra-lhe o aviso de conta pendente.
  if (user?.role === 'lifeguard' && !user.isApproved) {
    return <Navigate to="/dashboard" replace />
  }

  const activeSessions = data?.activeSessions ?? []
  const alertsToday = data?.alertsToday ?? []

  return (
    <div className="animate-fadeInUp">
      <PageHeader
        title="Posto de Vigilância"
        subtitle="Surfistas na água e alertas em tempo real · Costa da Caparica"
        badge={<Badge variant="amber" icon={FiShield}>Nadador Salvador</Badge>}
      />

      {isError && (
        <ErrorBanner
          className="mb-6"
          message="Não foi possível obter a vista operacional. Verifica a ligação ao servidor."
          onRetry={refetch}
        />
      )}

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-4 mb-6">
        <Card hover className="p-4">
          <div className="w-8 h-8 bg-cyan-50 rounded-lg flex items-center justify-center relative mb-2">
            <FiUsers size={16} className="text-cyan-500" />
            {activeSessions.length > 0 && (
              <span className="absolute -top-0.5 -right-0.5 w-2 h-2 bg-cyan-500 rounded-full animate-pulse" />
            )}
          </div>
          <p className="text-2xl font-bold text-gray-900">{isLoading ? '—' : activeSessions.length}</p>
          <p className="text-xs text-gray-500 mt-0.5">Surfistas na água agora</p>
        </Card>
        <Card hover className="p-4">
          <div className="w-8 h-8 bg-red-50 rounded-lg flex items-center justify-center mb-2">
            <FiAlertTriangle size={16} className="text-red-500" />
          </div>
          <p className="text-2xl font-bold text-gray-900">{isLoading ? '—' : alertsToday.length}</p>
          <p className="text-xs text-gray-500 mt-0.5">Alertas hoje</p>
        </Card>
        <Card hover className="p-4 col-span-2 lg:col-span-1">
          <div className="w-8 h-8 bg-sky-50 rounded-lg flex items-center justify-center mb-2">
            <FiDroplet size={16} className="text-sky-500" />
          </div>
          <p className="text-2xl font-bold text-gray-900">{activeSessions.filter((s) => s.lastPosition).length}</p>
          <p className="text-xs text-gray-500 mt-0.5">Com sinal GPS</p>
        </Card>
      </div>

      {/* Mapa de surfistas ativos */}
      <div className="mb-6">
        <div className="flex items-center justify-between gap-3 mb-3">
          <h2 className="text-lg font-bold text-gray-900">Mapa em direto</h2>
          {/* A frescura desta vista vem do polling (15 s), não do socket —
              três falhas seguidas são 45 s sem saber quem está na água */}
          <LiveStatusBadge lastUpdateAt={dataUpdatedAt || null} staleAfterMs={45_000} />
        </div>
        <LifeguardMap surfers={activeSessions} className="h-80" />
      </div>

      {/* Tabela — quem está na água */}
      <div className="mb-6">
        <h2 className="text-lg font-bold text-gray-900 mb-3">Na água agora</h2>
        {activeSessions.length === 0 ? (
          <EmptyState icon={FiUsers} title="Nenhum surfista com sessão ativa neste momento." />
        ) : (
          <Card className="overflow-hidden overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-100">
                  <th className="text-left px-4 py-3 text-xs font-medium text-gray-500 uppercase">Surfista</th>
                  <th className="text-left px-4 py-3 text-xs font-medium text-gray-500 uppercase hidden sm:table-cell">Zona</th>
                  <th className="text-left px-4 py-3 text-xs font-medium text-gray-500 uppercase">Última posição</th>
                  <th className="text-left px-4 py-3 text-xs font-medium text-gray-500 uppercase hidden md:table-cell">Contacto</th>
                </tr>
              </thead>
              <tbody>
                {activeSessions.map((s) => (
                  <tr key={s.id} className="border-b border-gray-50 last:border-0 hover:bg-gray-50 transition-colors">
                    <td className="px-4 py-3">
                      <p className="font-medium text-gray-900">{s.user?.name || '—'}</p>
                      <p className="text-xs text-gray-400">
                        Desde {s.startTime ? format(new Date(s.startTime), 'HH:mm', { locale: pt }) : '—'}
                        {s.fin?.name ? ` · ${s.fin.name}` : ''}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-gray-600 hidden sm:table-cell">{s.safeZone?.name || 'Livre'}</td>
                    <td className="px-4 py-3">
                      {s.lastPosition ? (
                        <>
                          <p className="font-mono text-xs text-gray-700">
                            {s.lastPosition.latitude.toFixed(5)}, {s.lastPosition.longitude.toFixed(5)}
                          </p>
                          <p className="text-xs text-gray-400">
                            {formatDistanceToNow(new Date(s.lastPosition.recordedAt), { addSuffix: true, locale: pt })}
                            {s.lastPosition.speed != null ? ` · ${formatSpeed(s.lastPosition.speed)}` : ''}
                          </p>
                        </>
                      ) : (
                        <span className="text-xs text-gray-400">Sem sinal GPS</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-gray-600 hidden md:table-cell">
                      <p className="text-xs">{s.user?.phone || '—'}</p>
                      {s.user?.emergencyContactPhone && (
                        <p className="text-xs text-gray-400">Emerg.: {s.user.emergencyContactPhone}</p>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        )}
      </div>

      {/* Alertas de hoje */}
      <div>
        <h2 className="text-lg font-bold text-gray-900 mb-3">Alertas de hoje</h2>
        {alertsToday.length === 0 ? (
          <EmptyState icon={FiShield} title="Sem alertas hoje. Tudo calmo. 🌊" />
        ) : (
          <div className="space-y-2">
            {alertsToday.map((alert) => (
              <div key={alert.id} className="flex items-start gap-3 p-3 bg-white border border-red-100 rounded-xl">
                <div className="w-8 h-8 bg-red-50 rounded-lg flex items-center justify-center flex-shrink-0">
                  <FiAlertTriangle size={15} className="text-red-500" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-gray-900">
                    {alert.user?.name || 'Surfista'}
                    {alert.safeZone?.name ? ` · ${alert.safeZone.name}` : ''}
                  </p>
                  <p className="text-xs text-gray-500 mt-0.5">{alert.message}</p>
                </div>
                <span className="text-xs text-gray-400 flex-shrink-0">
                  {alert.createdAt ? format(new Date(alert.createdAt), 'HH:mm', { locale: pt }) : ''}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

export default LifeguardDashboard
