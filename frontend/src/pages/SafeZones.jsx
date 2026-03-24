import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { FiPlus, FiEdit2, FiTrash2, FiMapPin, FiShield, FiBell } from 'react-icons/fi'
import zoneService from '../services/zoneService'
import { Modal } from '../components/common/SharedComponents'

const DEFAULT_FORM = {
  name: '',
  description: '',
  coordinates: '',
  alertsEnabled: true,
  alertPush: true,
  alertEmail: false,
  alertSms: false,
}

function SafeZones() {
  const queryClient = useQueryClient()
  const [showModal, setShowModal] = useState(false)
  const [editingZone, setEditingZone] = useState(null)
  const [form, setForm] = useState(DEFAULT_FORM)

  const { data: zones = [], isLoading } = useQuery({
    queryKey: ['zones'],
    queryFn: zoneService.getAll,
  })

  const createMutation = useMutation({
    mutationFn: (data) => zoneService.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['zones'] })
      closeModal()
    },
  })

  const updateMutation = useMutation({
    mutationFn: ({ id, data }) => zoneService.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['zones'] })
      closeModal()
    },
  })

  const deleteMutation = useMutation({
    mutationFn: (id) => zoneService.delete(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['zones'] }),
  })

  const closeModal = () => {
    setShowModal(false)
    setEditingZone(null)
    setForm(DEFAULT_FORM)
  }

  const openEdit = (zone) => {
    setEditingZone(zone)
    setForm({
      name: zone.name || '',
      description: zone.description || '',
      coordinates: zone.coordinates
        ? JSON.stringify(zone.coordinates.coordinates?.[0] || zone.coordinates, null, 2)
        : '',
      alertsEnabled: zone.alertsEnabled ?? true,
      alertPush: zone.alertPush ?? true,
      alertEmail: zone.alertEmail ?? false,
      alertSms: zone.alertSms ?? false,
    })
    setShowModal(true)
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    let coordinates
    try {
      coordinates = JSON.parse(form.coordinates)
    } catch {
      alert('Coordenadas inválidas. Usa formato JSON: [[lng, lat], ...]')
      return
    }

    const payload = {
      name: form.name,
      description: form.description,
      coordinates,
      alertsEnabled: form.alertsEnabled,
      alertPush: form.alertPush,
      alertEmail: form.alertEmail,
      alertSms: form.alertSms,
    }

    if (editingZone) {
      updateMutation.mutate({ id: editingZone.id, data: payload })
    } else {
      createMutation.mutate(payload)
    }
  }

  const isPending = createMutation.isPending || updateMutation.isPending
  const mutationError = createMutation.error || updateMutation.error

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
          <h1 className="text-2xl font-bold text-gray-900">Zonas Seguras</h1>
          <p className="text-gray-500 text-sm mt-0.5">Define zonas de segurança com geofencing</p>
        </div>
        <button
          onClick={() => { setForm(DEFAULT_FORM); setShowModal(true) }}
          className="flex items-center gap-2 px-4 py-2 bg-cyan-500 text-white rounded-lg text-sm font-medium hover:bg-cyan-600 transition-colors"
        >
          <FiPlus size={16} />
          Nova Zona
        </button>
      </div>

      {/* Zones Grid */}
      {zones.length === 0 ? (
        <div className="bg-white rounded-xl border border-gray-100 p-12 text-center">
          <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <FiShield size={28} className="text-gray-400" />
          </div>
          <h3 className="font-semibold text-gray-900 mb-1">Sem zonas de segurança</h3>
          <p className="text-sm text-gray-500 mb-4">Cria a tua primeira zona para receber alertas de geofencing.</p>
          <button
            onClick={() => setShowModal(true)}
            className="px-4 py-2 bg-cyan-500 text-white rounded-lg text-sm font-medium hover:bg-cyan-600 transition-colors"
          >
            Criar Zona
          </button>
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {zones.map((zone) => (
            <div key={zone.id} className="bg-white rounded-xl border border-gray-100 p-5 hover:shadow-md transition-shadow">
              <div className="flex items-start justify-between mb-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-cyan-50 rounded-lg flex items-center justify-center">
                    <FiMapPin size={18} className="text-cyan-500" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-gray-900">{zone.name}</h3>
                    {zone.description && (
                      <p className="text-xs text-gray-500 mt-0.5 line-clamp-1">{zone.description}</p>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-3 mb-4">
                {zone.alertsEnabled && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-full">
                    <FiBell size={10} /> Alertas
                  </span>
                )}
                {zone.coordinates?.coordinates?.[0] && (
                  <span className="text-xs text-gray-400">
                    {zone.coordinates.coordinates[0].length} vértices
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1 pt-3 border-t border-gray-100">
                <button
                  onClick={() => openEdit(zone)}
                  className="flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-gray-600 hover:bg-gray-50 rounded-md transition-colors"
                >
                  <FiEdit2 size={12} /> Editar
                </button>
                <button
                  onClick={() => {
                    if (confirm(`Eliminar zona "${zone.name}"?`)) deleteMutation.mutate(zone.id)
                  }}
                  className="flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-red-500 hover:bg-red-50 rounded-md transition-colors"
                >
                  <FiTrash2 size={12} /> Eliminar
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create/Edit Modal */}
      <Modal isOpen={showModal} onClose={closeModal} title={editingZone ? 'Editar Zona' : 'Nova Zona Segura'}>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Nome</label>
            <input
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              placeholder="Praia da Costa da Caparica"
              required
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-cyan-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Descrição (opcional)</label>
            <input
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
              placeholder="Zona de surf principal"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-cyan-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Coordenadas (polígono JSON)
            </label>
            <textarea
              value={form.coordinates}
              onChange={(e) => setForm((f) => ({ ...f, coordinates: e.target.value }))}
              placeholder={'[[-9.23, 38.64], [-9.22, 38.64], [-9.22, 38.63], [-9.23, 38.63]]'}
              rows={4}
              required
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm font-mono focus:outline-none focus:ring-2 focus:ring-cyan-500"
            />
            <p className="text-xs text-gray-400 mt-1">Array de [longitude, latitude]. O polígono é fechado automaticamente.</p>
          </div>

          <div className="space-y-2">
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={form.alertsEnabled}
                onChange={(e) => setForm((f) => ({ ...f, alertsEnabled: e.target.checked }))}
                className="w-4 h-4 accent-cyan-500"
              />
              <span className="text-gray-700">Alertas ativados</span>
            </label>
            {form.alertsEnabled && (
              <div className="ml-6 space-y-1">
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={form.alertPush} onChange={(e) => setForm((f) => ({ ...f, alertPush: e.target.checked }))} className="w-3.5 h-3.5 accent-cyan-500" />
                  <span className="text-gray-600">Push</span>
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={form.alertEmail} onChange={(e) => setForm((f) => ({ ...f, alertEmail: e.target.checked }))} className="w-3.5 h-3.5 accent-cyan-500" />
                  <span className="text-gray-600">Email</span>
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={form.alertSms} onChange={(e) => setForm((f) => ({ ...f, alertSms: e.target.checked }))} className="w-3.5 h-3.5 accent-cyan-500" />
                  <span className="text-gray-600">SMS</span>
                </label>
              </div>
            )}
          </div>

          <button
            type="submit"
            disabled={isPending}
            className="w-full py-2.5 bg-cyan-500 text-white rounded-lg text-sm font-semibold hover:bg-cyan-600 disabled:opacity-50 transition-colors"
          >
            {isPending ? 'A guardar...' : editingZone ? 'Atualizar' : 'Criar Zona'}
          </button>
          {mutationError && (
            <p className="text-sm text-red-600">{mutationError?.response?.data?.message || 'Erro ao guardar.'}</p>
          )}
        </form>
      </Modal>
    </div>
  )
}

export default SafeZones
