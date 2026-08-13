import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { FiActivity, FiChevronLeft, FiChevronRight, FiClock, FiNavigation } from 'react-icons/fi'
import sessionService from '../services/sessionService'
import { formatInterval } from '../utils/formatters'
import { ErrorBanner } from '../components/ui'
import { format } from 'date-fns'
import { pt } from 'date-fns/locale'

const PAGE_SIZE = 10

function Sessions() {
  const [page, setPage] = useState(0)
  const [statusFilter, setStatusFilter] = useState('')

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['sessions', { status: statusFilter || undefined, limit: PAGE_SIZE, offset: page * PAGE_SIZE }],
    queryFn: () => sessionService.getAll({
      status: statusFilter || undefined,
      limit: PAGE_SIZE,
      offset: page * PAGE_SIZE,
    }),
  })

  const sessions = data?.sessions ?? []
  const total = data?.total ?? 0
  // "Seguinte" era desativado por `sessions.length < PAGE_SIZE`: numa última
  // página com exactamente PAGE_SIZE itens, o botão ficava ativo e levava a uma
  // página vazia. Com o `total` do backend a fronteira é exacta.
  const hasNextPage = (page + 1) * PAGE_SIZE < total

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 border-4 border-gray-200 border-t-cyan-500 rounded-full animate-spin" />
      </div>
    )
  }

  return (
    <div>
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Sessões</h1>
          <p className="text-gray-500 text-sm mt-0.5">Histórico completo das tuas sessões de surf</p>
        </div>
        <select
          value={statusFilter}
          onChange={(e) => { setStatusFilter(e.target.value); setPage(0) }}
          className="px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-cyan-500"
        >
          <option value="">Todas</option>
          <option value="active">Ativas</option>
          <option value="completed">Concluídas</option>
        </select>
      </div>

      {/* Uma falha de rede não pode parecer "não tens sessões" */}
      {isError && (
        <ErrorBanner
          className="mb-4"
          message="Não foi possível carregar as tuas sessões."
          onRetry={refetch}
        />
      )}

      {/* Sessions list */}
      {isError ? null : sessions.length === 0 ? (
        <div className="bg-white rounded-xl border border-gray-100 p-12 text-center">
          <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <FiActivity size={28} className="text-gray-400" />
          </div>
          <h3 className="font-semibold text-gray-900 mb-1">Sem sessões</h3>
          <p className="text-sm text-gray-500">
            {statusFilter ? 'Nenhuma sessão encontrada com este filtro.' : 'Inicia a tua primeira sessão a partir do Dashboard.'}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {sessions.map((session) => (
            <Link
              key={session.id}
              to={`/sessions/${session.id}`}
              className="block bg-white rounded-xl border border-gray-100 p-4 sm:p-5 hover:shadow-md hover:border-cyan-100 transition-all"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-4">
                  <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${
                    session.status === 'active' ? 'bg-cyan-50' : 'bg-gray-50'
                  }`}>
                    <FiActivity size={18} className={session.status === 'active' ? 'text-cyan-500' : 'text-gray-400'} />
                  </div>
                  <div>
                    <p className="font-medium text-gray-900 text-sm">
                      {session.startTime ? format(new Date(session.startTime), "EEEE, dd 'de' MMMM", { locale: pt }) : 'Sessão'}
                    </p>
                    <p className="text-xs text-gray-500 mt-0.5">
                      {session.startTime ? format(new Date(session.startTime), "HH:mm", { locale: pt }) : ''}
                      {session.fin && ` · ${session.fin.name}`}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-4 sm:gap-6 text-sm">
                  <div className="flex items-center gap-1.5 text-gray-600">
                    <FiClock size={14} className="text-gray-400" />
                    <span>{formatInterval(session.startTime, session.endTime)}</span>
                  </div>
                  <div className="flex items-center gap-1.5 text-gray-600">
                    <FiNavigation size={14} className="text-gray-400" />
                    <span>{session.totalDistance ? `${(session.totalDistance / 1000).toFixed(1)} km` : '—'}</span>
                  </div>
                  <span className={`px-2 py-0.5 text-xs font-medium rounded-full ${
                    session.status === 'active'
                      ? 'bg-cyan-50 text-cyan-700 border border-cyan-200'
                      : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                  }`}>
                    {session.status === 'active' ? 'Ativa' : 'Concluída'}
                  </span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}

      {/* Pagination */}
      {sessions.length > 0 && (
        <div className="flex items-center justify-between mt-6">
          <button
            onClick={() => setPage((p) => Math.max(0, p - 1))}
            disabled={page === 0}
            className="flex items-center gap-1 px-3 py-2 text-sm text-gray-600 hover:text-gray-900 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
          >
            <FiChevronLeft size={16} /> Anterior
          </button>
          <span className="text-sm text-gray-500">
            Página {page + 1} de {Math.max(1, Math.ceil(total / PAGE_SIZE))}
          </span>
          <button
            onClick={() => setPage((p) => p + 1)}
            disabled={!hasNextPage}
            className="flex items-center gap-1 px-3 py-2 text-sm text-gray-600 hover:text-gray-900 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
          >
            Seguinte <FiChevronRight size={16} />
          </button>
        </div>
      )}
    </div>
  )
}

export default Sessions
