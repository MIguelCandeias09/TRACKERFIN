import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { FiMapPin, FiShield, FiInfo, FiChevronRight } from 'react-icons/fi'
import zoneService from '../services/zoneService'
import ZoneMapEditor from '../components/features/Maps/ZoneMapEditor'
import { ErrorBanner } from '../components/ui'

function SafeZones() {
  const [selectedId, setSelectedId] = useState(null)

  // Load pre-defined zone templates (system-defined, read-only, from DB)
  const { data: templates = [], isLoading, isError, refetch } = useQuery({
    queryKey: ['zone-templates'],
    queryFn: zoneService.getTemplates,
  })

  const selectedTemplate = templates.find((t) => t.id === selectedId) || null

  // Templates now come from DB with real IDs — pass directly to map
  const zonesForMap = templates.map((t) => ({
    ...t,
    id: t.id,
  }))

  const selectedZoneId = selectedId

  return (
    <div className="h-full flex flex-col">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 mb-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Zonas Seguras</h1>
          <p className="text-gray-500 text-sm mt-0.5">
            Zonas de surf definidas ao longo das praias da Costa da Caparica
          </p>
        </div>
        <div className="flex items-center gap-2 px-3 py-1.5 bg-cyan-50 border border-cyan-200 rounded-lg text-xs text-cyan-700 font-medium">
          <FiShield size={13} />
          {isError ? 'zonas indisponíveis' : `${templates.length} zonas disponíveis`}
        </div>
      </div>

      {/* Info banner */}
      <div className="flex items-start gap-2.5 px-4 py-3 bg-blue-50 border border-blue-200 rounded-xl mb-4 text-xs text-blue-700">
        <FiInfo size={14} className="mt-0.5 flex-shrink-0 text-blue-500" />
        <p>
          As zonas de perigo são definidas pela TrackerFin ao longo das principais praias de surf.
          Quando inicias uma sessão, podes associar-te a uma zona — receberás um alerta se entrares na área de perigo.
        </p>
      </div>

      {/* Main layout: Map + Sidebar.
          Em telemóvel — o dispositivo provável na praia — empilha, com o mapa
          por cima da lista. Era `flex` sem variante, portanto o mapa ficava
          espremido ao lado de uma coluna fixa de 288px. */}
      <div className="flex-1 flex flex-col lg:flex-row gap-4 min-h-0">
        {/* Map */}
        <div className="flex-1 min-w-0">
          <ZoneMapEditor
            zones={zonesForMap}
            templates={[]}
            selectedZoneId={selectedZoneId}
            showTemplates={false}
            drawMode={false}
            onZoneClick={(id) => setSelectedId(id === selectedId ? null : id)}
            className="h-full min-h-[320px] lg:min-h-[500px]"
          />
        </div>

        {/* Sidebar: zone list */}
        <div className="w-full lg:w-72 flex-shrink-0 flex flex-col min-h-0 gap-3">
          <div className="bg-white rounded-xl border border-gray-200 flex-1 flex flex-col min-h-0">
            <div className="px-4 py-3 border-b border-gray-100 flex-shrink-0">
              <h3 className="text-sm font-bold text-gray-900">Praias da Costa da Caparica</h3>
              <p className="text-xs text-gray-400 mt-0.5">Clica para ver no mapa</p>
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-gray-50">
              {isLoading ? (
                <div className="p-6 text-center">
                  <div className="w-6 h-6 border-2 border-cyan-400 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
                  <p className="text-xs text-gray-400">A carregar zonas...</p>
                </div>
              ) : isError ? (
                <div className="p-4">
                  <ErrorBanner message="Não foi possível carregar as zonas." onRetry={refetch} />
                </div>
              ) : templates.length === 0 ? (
                <div className="p-6 text-center">
                  <FiShield size={24} className="text-gray-300 mx-auto mb-2" />
                  <p className="text-sm text-gray-500">Sem zonas disponíveis</p>
                </div>
              ) : (
                templates.map((template) => {
                  const isSelected = selectedId === template.id
                  return (
                    <button
                      key={template.id}
                      aria-pressed={isSelected}
                      onClick={() => setSelectedId(isSelected ? null : template.id)}
                      className={`w-full text-left px-4 py-3 transition-colors flex items-center gap-3 ${
                        isSelected
                          ? 'bg-cyan-50 border-l-[3px] border-l-cyan-500'
                          : 'hover:bg-gray-50 border-l-[3px] border-l-transparent'
                      }`}
                    >
                      <FiMapPin
                        size={14}
                        className={`flex-shrink-0 ${isSelected ? 'text-cyan-500' : 'text-gray-300'}`}
                      />
                      <div className="flex-1 min-w-0">
                        <p className={`text-sm font-medium truncate ${isSelected ? 'text-cyan-800' : 'text-gray-900'}`}>
                          {template.name}
                        </p>
                        <p className="text-xs text-gray-400 truncate mt-0.5 leading-relaxed">
                          {template.description}
                        </p>
                      </div>
                      <FiChevronRight
                        size={13}
                        className={`flex-shrink-0 transition-transform ${isSelected ? 'text-cyan-400 rotate-90' : 'text-gray-300'}`}
                      />
                    </button>
                  )
                })
              )}
            </div>
          </div>

          {/* Selected zone detail card */}
          {selectedTemplate && (
            <div className="bg-white rounded-xl border border-cyan-200 p-4 flex-shrink-0">
              <div className="flex items-start gap-2 mb-2">
                <div className="w-7 h-7 bg-cyan-100 rounded-lg flex items-center justify-center flex-shrink-0 mt-0.5">
                  <FiMapPin size={13} className="text-cyan-600" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-gray-900 leading-tight">{selectedTemplate.name}</p>
                  <p className="text-xs text-gray-500 mt-1 leading-relaxed">{selectedTemplate.description}</p>
                </div>
              </div>
              <div className="flex items-center gap-2 pt-2 border-t border-gray-100 mt-2">
                <span className="w-2 h-2 bg-cyan-400 rounded-full" />
                <span className="text-xs text-gray-500">
                  {selectedTemplate.coordinates?.length || 4} vértices · Geofencing ativo
                </span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export default SafeZones
