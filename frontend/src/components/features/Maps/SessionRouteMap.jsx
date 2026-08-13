import { useState, useMemo, useRef, useEffect } from 'react'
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
  MAP_FONT,
} from '../../../config/mapConfig'
import { buildPopupContent } from './popupContent'

const EMPTY_FEATURE_COLLECTION = { type: 'FeatureCollection', features: [] }

const ALERT_TYPE_LABELS = {
  zone_exit: 'Saída de zona',
  zone_enter: 'Entrada na zona de perigo',
  device_disconnect: 'Dispositivo desconectado',
  low_battery: 'Bateria fraca',
  sos: 'SOS',
}

/**
 * Renders a session's GPS route on a MapLibre map.
 * Shows: polyline trail, start/end markers, safe zone polygon, alert markers.
 *
 * A inicialização (uma vez) está separada da atualização de dados (reativa às
 * props). Antes era tudo um `useEffect` com deps `[]`: o mapa desenhava-se no
 * mount e nunca mais, portanto um refetch do React Query não se via, e abrir
 * uma sessão **ativa** mostrava a rota congelada no instante em que a página
 * abriu em vez de a ver crescer.
 */
function SessionRouteMap({ trackingPoints = [], alerts = [], safeZone = null, className = '' }) {
  // Callback ref em vez de useRef: o efeito de init precisa de correr quando o
  // contentor aparece, e ele só aparece depois de haver dados (ver o
  // early-return lá em baixo). Com `useRef` + deps `[]` o mapa nunca chegava a
  // ser criado na transição "sem pontos" → "com pontos".
  const [container, setContainer] = useState(null)
  const [styleReady, setStyleReady] = useState(false)
  const mapRef = useRef(null)
  const routeMarkersRef = useRef([])
  const alertMarkersRef = useRef([])
  const hasFittedRef = useRef(false)

  // Descartar pontos malformados (sem location.coordinates) antes de desenhar —
  // um único ponto inválido vindo do socket/API rebentava todo o mapa.
  const coordinates = useMemo(
    () =>
      trackingPoints
        .map((p) => p?.location?.coordinates)
        .filter((c) => Array.isArray(c) && c.length === 2),
    [trackingPoints],
  )

  // --- Init (uma vez por contentor) ---
  useEffect(() => {
    if (!container) return

    const map = new maplibregl.Map({
      container,
      style: TILE_STYLE,
      center: COSTA_CAPARICA_CENTER,
      zoom: DEFAULT_ZOOM,
      attributionControl: true,
    })
    map.addControl(new maplibregl.NavigationControl(), 'top-right')
    mapRef.current = map

    map.on('load', () => {
      // Zona segura primeiro, para ficar por baixo da rota
      map.addSource('safe-zone', { type: 'geojson', data: EMPTY_FEATURE_COLLECTION })
      map.addLayer({
        id: 'safe-zone-fill',
        type: 'fill',
        source: 'safe-zone',
        paint: { 'fill-color': ZONE_FILL_COLOR, 'fill-opacity': ZONE_FILL_OPACITY },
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
      map.addLayer({
        id: 'safe-zone-label',
        type: 'symbol',
        source: 'safe-zone',
        layout: {
          // O nome vem das properties da feature em vez de ser literal, para
          // acompanhar mudanças de props sem recriar a layer
          'text-field': ['get', 'name'],
          'text-size': 11,
          'text-font': MAP_FONT,
          'text-anchor': 'center',
        },
        paint: {
          'text-color': '#0c4a6e',
          'text-halo-color': '#ffffff',
          'text-halo-width': 1.5,
        },
      })

      map.addSource('route', { type: 'geojson', data: EMPTY_FEATURE_COLLECTION })
      map.addLayer({
        id: 'route-glow',
        type: 'line',
        source: 'route',
        paint: { 'line-color': '#06b6d4', 'line-width': 8, 'line-opacity': 0.15, 'line-blur': 3 },
      })
      map.addLayer({
        id: 'route-line',
        type: 'line',
        source: 'route',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': '#0891b2', 'line-width': 3.5 },
      })

      setStyleReady(true)
    })

    return () => {
      routeMarkersRef.current.forEach((m) => m.remove())
      alertMarkersRef.current.forEach((m) => m.remove())
      routeMarkersRef.current = []
      alertMarkersRef.current = []
      hasFittedRef.current = false
      setStyleReady(false)
      map.remove()
      mapRef.current = null
    }
  }, [container])

  // --- Zona segura (reativa) ---
  useEffect(() => {
    const map = mapRef.current
    if (!map || !styleReady) return

    const src = map.getSource('safe-zone')
    if (!src) return

    src.setData(
      safeZone?.geometry?.coordinates
        ? {
            type: 'Feature',
            properties: { name: safeZone.name || 'Zona Segura' },
            geometry: safeZone.geometry,
          }
        : EMPTY_FEATURE_COLLECTION,
    )
  }, [safeZone, styleReady])

  // --- Rota + marcadores de início/fim (reativos) ---
  useEffect(() => {
    const map = mapRef.current
    if (!map || !styleReady) return

    const src = map.getSource('route')
    if (!src) return

    src.setData(
      coordinates.length >= 2
        ? { type: 'Feature', geometry: { type: 'LineString', coordinates } }
        : EMPTY_FEATURE_COLLECTION,
    )

    // Os marcadores são poucos (2) — recriar é mais simples e mais barato do
    // que reconciliar, e evita marcadores órfãos quando a rota encolhe
    routeMarkersRef.current.forEach((m) => m.remove())
    routeMarkersRef.current = []

    if (coordinates.length >= 2) {
      routeMarkersRef.current.push(
        new maplibregl.Marker({ element: createEndpointMarker('Início', '#10b981', '#059669'), anchor: 'left' })
          .setLngLat(coordinates[0])
          .addTo(map),
        new maplibregl.Marker({ element: createEndpointMarker('Fim', '#ef4444', '#dc2626'), anchor: 'left' })
          .setLngLat(coordinates[coordinates.length - 1])
          .addTo(map),
      )
    } else if (coordinates.length === 1) {
      const el = document.createElement('div')
      el.style.cssText =
        'width:16px;height:16px;background:#06b6d4;border:3px solid white;border-radius:50%;box-shadow:0 1px 4px rgba(0,0,0,0.3);'
      routeMarkersRef.current.push(
        new maplibregl.Marker({ element: el }).setLngLat(coordinates[0]).addTo(map),
      )
    }

    // Enquadrar só na primeira vez que há dados. Um refetch em segundo plano
    // não deve arrastar o mapa por baixo de quem estava a arrastá-lo à mão.
    if (hasFittedRef.current || coordinates.length === 0) return

    if (coordinates.length === 1) {
      map.flyTo({ center: coordinates[0], zoom: 15, duration: 600 })
    } else {
      const bounds = new maplibregl.LngLatBounds()
      coordinates.forEach((c) => bounds.extend(c))
      if (safeZone?.geometry?.coordinates) {
        safeZone.geometry.coordinates[0].forEach((c) => bounds.extend(c))
      }
      map.fitBounds(bounds, { padding: 60, maxZoom: 16, duration: 800 })
    }
    hasFittedRef.current = true
  }, [coordinates, safeZone, styleReady])

  // --- Marcadores de alerta (reativos) ---
  useEffect(() => {
    const map = mapRef.current
    if (!map || !styleReady) return

    alertMarkersRef.current.forEach((m) => m.remove())
    alertMarkersRef.current = []

    for (const alert of alerts) {
      if (!alert.location?.coordinates) continue

      const el = document.createElement('div')
      el.style.cssText =
        'width:24px;height:24px;display:flex;align-items:center;justify-content:center;cursor:pointer;'
      el.innerHTML = ALERT_ICON_SVG // constante, sem dados

      // alert.message vem do backend e pode conter dados do utilizador
      const popup = new maplibregl.Popup({ offset: 12, maxWidth: '220px' }).setDOMContent(
        buildPopupContent({
          title: ALERT_TYPE_LABELS[alert.type] || alert.type,
          lines: [alert.message],
          titleColor: '#92400e',
        }),
      )

      alertMarkersRef.current.push(
        new maplibregl.Marker({ element: el })
          .setLngLat(alert.location.coordinates)
          .setPopup(popup)
          .addTo(map),
      )
    }
  }, [alerts, styleReady])

  if (trackingPoints.length === 0) {
    return (
      <div className={`bg-gray-50 rounded-lg flex items-center justify-center h-40 ${className}`}>
        <p className="text-sm text-gray-400">Sem dados GPS registados nesta sessão.</p>
      </div>
    )
  }

  return (
    <div className={`relative rounded-xl overflow-hidden border border-gray-200 ${className}`}>
      <div ref={setContainer} className="w-full h-full min-h-[320px]" />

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

const ALERT_ICON_SVG = `
  <svg width="20" height="20" viewBox="0 0 24 24" fill="#f59e0b" stroke="#92400e" stroke-width="1.5">
    <path d="M12 2L2 22h20L12 2z"/>
    <line x1="12" y1="9" x2="12" y2="14" stroke="#92400e" stroke-width="2" stroke-linecap="round"/>
    <circle cx="12" cy="17.5" r="1" fill="#92400e"/>
  </svg>
`

// Marcador de início/fim: ponto colorido + etiqueta. `label` é sempre uma
// constante deste ficheiro, nunca dados.
function createEndpointMarker(label, dotColor, textColor) {
  const wrapper = document.createElement('div')
  wrapper.style.cssText = 'display:flex;align-items:center;gap:6px;'

  const dot = document.createElement('div')
  dot.style.cssText = `width:14px;height:14px;background:${dotColor};border:2.5px solid white;border-radius:50%;box-shadow:0 1px 4px rgba(0,0,0,0.3);`

  const tag = document.createElement('span')
  tag.style.cssText = `background:white;padding:2px 7px;border-radius:6px;font-size:11px;font-weight:600;color:${textColor};box-shadow:0 1px 3px rgba(0,0,0,0.15);white-space:nowrap;`
  tag.textContent = label

  wrapper.append(dot, tag)
  return wrapper
}

export default SessionRouteMap
