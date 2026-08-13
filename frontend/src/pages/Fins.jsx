import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { FiPlus, FiLink, FiEdit2, FiTrash2, FiBluetooth, FiBattery, FiClock } from 'react-icons/fi'
import finService from '../services/finService'
import { Modal } from '../components/common/SharedComponents'
import { ErrorBanner } from '../components/ui'
import { format } from 'date-fns'
import { pt } from 'date-fns/locale'

function Fins() {
  const queryClient = useQueryClient()
  const [registerModal, setRegisterModal] = useState(false)
  const [pairModal, setPairModal] = useState(false)
  const [editingFin, setEditingFin] = useState(null)
  const [form, setForm] = useState({ finUid: '', name: '' })

  const { data: fins = [], isLoading, isError, refetch } = useQuery({
    queryKey: ['fins'],
    queryFn: finService.getMyFins,
  })

  const registerMutation = useMutation({
    mutationFn: () => finService.registerFin(form.finUid, form.name),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['fins'] })
      setRegisterModal(false)
      setForm({ finUid: '', name: '' })
    },
  })

  const pairMutation = useMutation({
    mutationFn: () => finService.pairFin(form.finUid),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['fins'] })
      setPairModal(false)
      setForm({ finUid: '', name: '' })
    },
  })

  const updateMutation = useMutation({
    mutationFn: ({ id, data }) => finService.updateFin(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['fins'] })
      setEditingFin(null)
    },
  })

  const unpairMutation = useMutation({
    mutationFn: (id) => finService.unpairFin(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['fins'] }),
  })

  const statusColor = {
    active: 'bg-emerald-50 text-emerald-700 border border-emerald-200',
    inactive: 'bg-gray-50 text-gray-500 border border-gray-200',
    maintenance: 'bg-amber-50 text-amber-700 border border-amber-200',
  }

  const statusLabel = {
    active: 'Ativa',
    inactive: 'Inativa',
    maintenance: 'Manutenção',
  }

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
          <h1 className="text-2xl font-bold text-gray-900">Minhas Quilhas</h1>
          <p className="text-gray-500 text-sm mt-1">Gere as tuas quilhas inteligentes TrackerFin</p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => setPairModal(true)}
            className="flex items-center gap-2 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg text-sm font-medium hover:bg-gray-50 transition-colors"
          >
            <FiLink size={16} />
            Emparelhar
          </button>
          <button
            onClick={() => setRegisterModal(true)}
            className="flex items-center gap-2 px-4 py-2 bg-cyan-500 text-white rounded-lg text-sm font-medium hover:bg-cyan-600 transition-colors"
          >
            <FiPlus size={16} />
            Registar Quilha
          </button>
        </div>
      </div>

      {/* Uma API em baixo não pode parecer "não tens quilhas" */}
      {isError && (
        <ErrorBanner
          className="mb-4"
          message="Não foi possível carregar as tuas quilhas."
          onRetry={refetch}
        />
      )}

      {/* Fins Grid */}
      {isError ? null : fins.length === 0 ? (
        <div className="bg-white rounded-xl border border-gray-100 p-12 text-center">
          <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <FiBluetooth size={28} className="text-gray-400" />
          </div>
          <h3 className="font-semibold text-gray-900 mb-1">Sem quilhas registadas</h3>
          <p className="text-sm text-gray-500 mb-4">Regista a tua primeira quilha TrackerFin para começar a monitorizar sessões.</p>
          <button
            onClick={() => setRegisterModal(true)}
            className="px-4 py-2 bg-cyan-500 text-white rounded-lg text-sm font-medium hover:bg-cyan-600 transition-colors"
          >
            Registar Quilha
          </button>
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {fins.map((fin) => (
            <div key={fin.id} className="bg-white rounded-xl border border-gray-100 p-5 hover:shadow-md transition-shadow">
              <div className="flex items-start justify-between mb-3">
                <div>
                  <h3 className="font-semibold text-gray-900">{fin.name || 'Quilha sem nome'}</h3>
                  <p className="text-xs text-gray-400 font-mono mt-0.5">{fin.finUid}</p>
                </div>
                <span className={`px-2 py-0.5 text-xs font-medium rounded-full ${statusColor[fin.status] || statusColor.inactive}`}>
                  {statusLabel[fin.status] || fin.status}
                </span>
              </div>

              <div className="space-y-2 mb-4">
                {fin.batteryLevel != null && (
                  <div className="flex items-center gap-2 text-sm text-gray-600">
                    <FiBattery size={14} className="text-gray-400" />
                    <span>Bateria: {fin.batteryLevel}%</span>
                    <div className="flex-1 h-1.5 bg-gray-100 rounded-full overflow-hidden ml-1">
                      <div
                        className={`h-full rounded-full ${fin.batteryLevel > 20 ? 'bg-emerald-400' : 'bg-red-400'}`}
                        style={{ width: `${fin.batteryLevel}%` }}
                      />
                    </div>
                  </div>
                )}
                {fin.lastSeen && (
                  <div className="flex items-center gap-2 text-sm text-gray-500">
                    <FiClock size={14} className="text-gray-400" />
                    <span>Visto: {format(new Date(fin.lastSeen), "dd MMM, HH:mm", { locale: pt })}</span>
                  </div>
                )}
              </div>

              <div className="flex items-center gap-1 pt-3 border-t border-gray-100">
                <button
                  onClick={() => setEditingFin(fin)}
                  className="flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-gray-600 hover:bg-gray-50 rounded-md transition-colors"
                >
                  <FiEdit2 size={12} /> Editar
                </button>
                <button
                  onClick={() => {
                    if (confirm('Desemparelhar esta quilha?')) unpairMutation.mutate(fin.id)
                  }}
                  className="flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-red-500 hover:bg-red-50 rounded-md transition-colors"
                >
                  <FiTrash2 size={12} /> Desemparelhar
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Register Modal */}
      <Modal isOpen={registerModal} onClose={() => setRegisterModal(false)} title="Registar Quilha">
        <form
          onSubmit={(e) => { e.preventDefault(); registerMutation.mutate() }}
          className="space-y-4"
        >
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">UID da Quilha</label>
            <input
              value={form.finUid}
              onChange={(e) => setForm((f) => ({ ...f, finUid: e.target.value }))}
              placeholder="FIN-XXXX-XXXX"
              required
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-cyan-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Nome</label>
            <input
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              placeholder="Minha quilha principal"
              required
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-cyan-500"
            />
          </div>
          <button
            type="submit"
            disabled={registerMutation.isPending}
            className="w-full py-2.5 bg-cyan-500 text-white rounded-lg text-sm font-semibold hover:bg-cyan-600 disabled:opacity-50 transition-colors"
          >
            {registerMutation.isPending ? 'A registar...' : 'Registar'}
          </button>
          {registerMutation.isError && (
            <p className="text-sm text-red-600">{registerMutation.error?.response?.data?.message || 'Erro ao registar.'}</p>
          )}
        </form>
      </Modal>

      {/* Pair Modal */}
      <Modal isOpen={pairModal} onClose={() => setPairModal(false)} title="Emparelhar Quilha">
        <form
          onSubmit={(e) => { e.preventDefault(); pairMutation.mutate() }}
          className="space-y-4"
        >
          <p className="text-sm text-gray-500">Emparelha uma quilha já registada no sistema à tua conta.</p>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">UID da Quilha</label>
            <input
              value={form.finUid}
              onChange={(e) => setForm((f) => ({ ...f, finUid: e.target.value }))}
              placeholder="FIN-XXXX-XXXX"
              required
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-cyan-500"
            />
          </div>
          <button
            type="submit"
            disabled={pairMutation.isPending}
            className="w-full py-2.5 bg-cyan-500 text-white rounded-lg text-sm font-semibold hover:bg-cyan-600 disabled:opacity-50 transition-colors"
          >
            {pairMutation.isPending ? 'A emparelhar...' : 'Emparelhar'}
          </button>
          {pairMutation.isError && (
            <p className="text-sm text-red-600">{pairMutation.error?.response?.data?.message || 'Erro ao emparelhar.'}</p>
          )}
        </form>
      </Modal>

      {/* Edit Modal */}
      <Modal isOpen={!!editingFin} onClose={() => setEditingFin(null)} title="Editar Quilha">
        {editingFin && (
          <form
            onSubmit={(e) => {
              e.preventDefault()
              const formData = new FormData(e.target)
              updateMutation.mutate({ id: editingFin.id, data: { name: formData.get('name') } })
            }}
            className="space-y-4"
          >
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Nome</label>
              <input
                name="name"
                defaultValue={editingFin.name}
                required
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-cyan-500"
              />
            </div>
            <button
              type="submit"
              disabled={updateMutation.isPending}
              className="w-full py-2.5 bg-cyan-500 text-white rounded-lg text-sm font-semibold hover:bg-cyan-600 disabled:opacity-50 transition-colors"
            >
              {updateMutation.isPending ? 'A guardar...' : 'Guardar'}
            </button>
          </form>
        )}
      </Modal>
    </div>
  )
}

export default Fins
