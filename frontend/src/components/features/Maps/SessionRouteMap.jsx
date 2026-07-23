import { useRef, useEffect } from 'react'
import maplibregl from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import {
  TILE_STYLE,
  COSTA_CAPARICA_CENTER,
  DEFAULT_ZOOM,
  ZONE_FILL_COLOR,
  ZONE_FILL_OPACITY,
  ZONE_BORDER_COLOR,
  ZONE_BORDER_WIDTH,
} from '../../../config/mapConfig'

/**
 * Renders a completed session's GPS route on a MapLibre map.
 * Shows: polyline trail, start/end markers, safe zone polygon, alert markers.
 */
function SessionRouteMap({ trackingPoints = [], alerts = [], safeZone = null, className = '' }) {
  const containerRef = useRef(null)
  const mapRef = useRef(null)

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return

    const map = new maplibregl.Map({
      container: containerRef.current,
      style: TILE_STYLE,
      center: COSTA_CAPARICA_CENTER,
      zoom: DEFAULT_ZOOM,
      attributionControl: true,
    })

    map.addControl(new maplibregl.NavigationControl(), 'top-right')
    mapRef.current = map

    map.on('load', () => {
      // --- Safe zone polygon (render first, behind route) ---
      if (safeZone?.geometry?.coordinates) {
        map.addSource('safe-zone', {
          type: 'geojson',
          data: {
            type: 'Feature',
            geometry: safeZone.geometry,
          },
        })
        map.addLayer({
          id: 'safe-zone-fill',
          type: 'fill',
          source: 'safe-zone',
          paint: {
            'fill-color': ZONE_FILL_COLOR,
            'fill-opacity': ZONE_FILL_OPACITY,
          },
        })
        map.addLayer({
          id: 'safe-zone-border',
          type: 'line',
          source: 'safe-zone',
          paint: {
            'line-color': ZONE_BORDER_COLOR,
            'line-width': ZONE_BORDER_WIDTH,
            'line-dasharray': [4, 2],
          },
        })
        // Zone label
        map.addLayer({
          id: 'safe-zone-label',
          type: 'symbol',
          source: 'safe-zone',
          layout: {
            'text-field': safeZone.name || 'Zona Segura',
            'text-size': 11,
            'text-font': ['Open Sans Regular'],
            'text-anchor': 'center',
          },
          paint: {
            'text-color': '#0c4a6e',
            'text-halo-color': '#ffffff',
            'text-halo-width': 1.5,
          },
        })
      }

      // Descartar pontos malformados (sem location.coordinates) antes de desenhar —
      // um único ponto inválido vindo do socket/API rebentava todo o mapa.
      const validCoords = trackingPoints
        .map((p) => p?.location?.coordinates)
        .filter((c) => Array.isArray(c) && c.length === 2)

      // --- Route polyline ---
      if (validCoords.length >= 2) {
        const coordinates = validCoords

        map.addSource('route', {
          type: 'geojson',
          data: {
            type: 'Feature',
            geometry: {
              type: 'LineString',
              coordinates,
            },
          },
        })

        // Glow effect (wider, transparent line behind main line)
        map.addLayer({
          id: 'route-glow',
          type: 'line',
          source: 'route',
          paint: {
            'line-color': '#06b6d4',
            'line-width': 8,
            'line-opacity': 0.15,
            'line-blur': 3,
          },
        })

        // Main route line
        map.addLayer({
          id: 'route-line',
          type: 'line',
          source: 'route',
          layout: {
            'line-cap': 'round',
            'line-join': 'round',
          },
          paint: {
            'line-color': '#0891b2',
            'line-width': 3.5,
          },
        })

        // --- Start marker (green) ---
        const startEl = document.createElement('div')
        startEl.innerHTML = `
          <div style="display:flex;align-items:center;gap:6px;">
            <div style="width:14px;height:14px;background:#10b981;border:2.5px solid white;border-radius:50%;box-shadow:0 1px 4px rgba(0,0,0,0.3);"></div>
            <span style="background:white;padding:2px 7px;border-radius:6px;font-size:11px;font-weight:600;color:#059669;box-shadow:0 1px 3px rgba(0,0,0,0.15);white-space:nowrap;">Início</span>
          </div>
        `
        new maplibregl.Marker({ element: startEl, anchor: 'left' })
          .setLngLat(coordinates[0])
          .addTo(map)

        // --- End marker (red) ---
        const endEl = document.createElement('div')
        endEl.innerHTML = `
          <div style="display:flex;align-items:center;gap:6px;">
            <div style="width:14px;height:14px;background:#ef4444;border:2.5px solid white;border-radius:50%;box-shadow:0 1px 4px rgba(0,0,0,0.3);"></div>
            <span style="background:white;padding:2px 7px;border-radius:6px;font-size:11px;font-weight:600;color:#dc2626;box-shadow:0 1px 3px rgba(0,0,0,0.15);white-space:nowrap;">Fim</span>
          </div>
        `
        new maplibregl.Marker({ element: endEl, anchor: 'left' })
          .setLngLat(coordinates[coordinates.length - 1])
          .addTo(map)

        // --- Fit bounds to route ---
        const bounds = new maplibregl.LngLatBounds()
        coordinates.forEach((c) => bounds.extend(c))
        // Also include safe zone in bounds if present
        if (safeZone?.geometry?.coordinates) {
          safeZone.geometry.coordinates[0].forEach((c) => bounds.extend(c))
        }
        map.fitBounds(bounds, { padding: 60, maxZoom: 16, duration: 800 })
      } else if (validCoords.length === 1) {
        // Single point — show as a marker
        const coord = validCoords[0]
        const el = document.createElement('div')
        el.innerHTML = `<div style="width:16px;height:16px;background:#06b6d4;border:3px solid white;border-radius:50%;box-shadow:0 1px 4px rgba(0,0,0,0.3);"></div>`
        new maplibregl.Marker({ element: el })
          .setLngLat(coord)
          .addTo(map)
        map.flyTo({ center: coord, zoom: 15, duration: 600 })
      }

      // --- Alert markers (amber triangles with popups) ---
      alerts.forEach((alert) => {
        if (!alert.location?.coordinates) return

        const alertEl = document.createElement('div')
        alertEl.innerHTML = `
          <div style="width:24px;height:24px;display:flex;align-items:center;justify-content:center;cursor:pointer;">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="#f59e0b" stroke="#92400e" stroke-width="1.5">
              <path d="M12 2L2 22h20L12 2z"/>
              <line x1="12" y1="9" x2="12" y2="14" stroke="#92400e" stroke-width="2" stroke-linecap="round"/>
              <circle cx="12" cy="17.5" r="1" fill="#92400e"/>
            </svg>
          </div>
        `
        alertEl.style.cursor = 'pointer'

        const typeLabels = {
          zone_exit: 'Saída de zona',
          zone_enter: 'Entrada na zona de perigo',
          device_disconnect: 'Dispositivo desconectado',
          low_battery: 'Bateria fraca',
          sos: 'SOS',
        }

        new maplibregl.Marker({ element: alertEl })
          .setLngLat(alert.location.coordinates)
          .setPopup(
            new maplibregl.Popup({ offset: 12, maxWidth: '220px' }).setHTML(`
              <div style="font-family:sans-serif;">
                <strong style="font-size:12px;color:#92400e;">${typeLabels[alert.type] || alert.type}</strong>
                <p style="font-size:11px;color:#666;margin:4px 0 0;">${alert.message || ''}</p>
              </div>
            `)
          )
          .addTo(map)
      })
    })

    return () => {
      map.remove()
      mapRef.current = null
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  if (trackingPoints.length === 0) {
    return (
      <div className={`bg-gray-50 rounded-lg flex items-center justify-center h-40 ${className}`}>
        <p className="text-sm text-gray-400">Sem dados GPS registados nesta sessão.</p>
      </div>
    )
  }

  return (
    <div className={`relative rounded-xl overflow-hidden border border-gray-200 ${className}`}>
      <div ref={containerRef} className="w-full h-full min-h-[320px]" />

      {/* Route info overlay */}
      <div className="absolute bottom-3 left-3 bg-white/90 backdrop-blur-sm rounded-lg px-3 py-2 text-[11px] space-y-1 shadow-sm z-10">
        <div className="flex items-center gap-2">
          <span className="w-5 h-0.5 rounded bg-[#0891b2]" />
          <span className="text-gray-700">Percurso ({trackingPoints.length} pontos)</span>
        </div>
        {safeZone && (
          <div className="flex items-center gap-2">
            <span
              className="w-3 h-3 rounded-sm"
              style={{ background: ZONE_FILL_COLOR, opacity: 0.6 }}
            />
            <span className="text-gray-700">Zona segura</span>
          </div>
        )}
        {alerts.length > 0 && (
          <div className="flex items-center gap-2">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="#f59e0b" stroke="#92400e" strokeWidth="1.5">
              <path d="M12 2L2 22h20L12 2z" />
            </svg>
            <span className="text-gray-700">{alerts.length} alerta{alerts.length !== 1 ? 's' : ''}</span>
          </div>
        )}
      </div>
    </div>
  )
}

export default SessionRouteMap
