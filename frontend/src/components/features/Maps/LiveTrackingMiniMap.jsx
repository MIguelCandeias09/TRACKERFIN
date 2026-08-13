import { useRef, useEffect, useState } from 'react'
import maplibregl from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import {
  TILE_STYLE,
  COSTA_CAPARICA_CENTER,
  ZONE_FILL_COLOR,
  ZONE_FILL_OPACITY,
  ZONE_BORDER_COLOR,
  ZONE_BORDER_WIDTH,
} from '../../../config/mapConfig'
import { formatSpeed } from '../../../utils/formatters'
import LiveStatusBadge from '../../common/LiveStatusBadge'

const EMPTY_FEATURE_COLLECTION = { type: 'FeatureCollection', features: [] }

/**
 * Compact real-time tracking map for the Dashboard active session banner.
 *
 * O trilho vem da `useSessionStore` pela prop `trail` e é desenhado tal como
 * chega. O componente já teve um `trailRef` próprio, que crescia sem teto
 * nenhum enquanto a store cortava aos 1 000 pontos — duas fontes de verdade a
 * discordar, e uma cópia completa do array a cada posição nova. Agora há uma
 * só, e o `setData` recebe a referência da store sem a copiar.
 */
function LiveTrackingMiniMap({ latitude, longitude, speed, safeZone = null, trail = [], lastUpdateAt = null, className = '' }) {
  const containerRef = useRef(null)
  const mapRef = useRef(null)
  const markerRef = useRef(null)
  const [styleReady, setStyleReady] = useState(false)

  // Enquadramento inicial, fotografado no primeiro render: se a sessão já
  // vinha a decorrer (navegámos para cá com trilho acumulado), abre no último
  // ponto conhecido em vez de saltar para o centro da Caparica.
  //
  // `useState` com inicializador preguiçoso em vez de uma ref escrita durante
  // o render — o valor é calculado uma vez e nunca mais muda, que é
  // exactamente o que o efeito de init precisa, sem o passar a depender do
  // trilho (senão recriava o mapa a cada posição nova).
  const [initialView] = useState(() => {
    const lastKnown = trail[trail.length - 1]
    return {
      center: lastKnown ?? (latitude && longitude ? [longitude, latitude] : COSTA_CAPARICA_CENTER),
      zoom: (lastKnown || (latitude && longitude)) ? 14.5 : 13,
    }
  })

  // Initialize map (once)
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return

    const map = new maplibregl.Map({
      container: containerRef.current,
      style: TILE_STYLE,
      center: initialView.center,
      zoom: initialView.zoom,
      attributionControl: false,
    })

    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right')
    mapRef.current = map

    map.on('load', () => {
      // Safe zone polygon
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

      // Trail line
      map.addSource('trail', { type: 'geojson', data: EMPTY_FEATURE_COLLECTION })
      map.addLayer({
        id: 'trail-glow',
        type: 'line',
        source: 'trail',
        paint: { 'line-color': '#06b6d4', 'line-width': 6, 'line-opacity': 0.15, 'line-blur': 2 },
      })
      map.addLayer({
        id: 'trail-line',
        type: 'line',
        source: 'trail',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': '#0891b2', 'line-width': 3 },
      })

      setStyleReady(true)
    })

    return () => {
      setStyleReady(false)
      map.remove()
      mapRef.current = null
      markerRef.current = null
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // Safe zone (reativa)
  useEffect(() => {
    const map = mapRef.current
    if (!map || !styleReady) return
    const src = map.getSource('safe-zone')
    if (!src) return

    src.setData(
      safeZone?.geometry?.coordinates
        ? { type: 'Feature', geometry: safeZone.geometry }
        : EMPTY_FEATURE_COLLECTION,
    )
  }, [safeZone, styleReady])

  // Trilho (reativo — sem cópia; a store nunca muta o array no sítio)
  useEffect(() => {
    const map = mapRef.current
    if (!map || !styleReady) return
    const src = map.getSource('trail')
    if (!src) return

    src.setData(
      trail.length >= 2
        ? { type: 'Feature', geometry: { type: 'LineString', coordinates: trail } }
        : EMPTY_FEATURE_COLLECTION,
    )
  }, [trail, styleReady])

  // Posição atual: marcador + pan suave
  useEffect(() => {
    const map = mapRef.current
    if (!map || !styleReady || !latitude || !longitude) return

    const pos = [longitude, latitude]

    if (markerRef.current) {
      markerRef.current.setLngLat(pos)
    } else {
      markerRef.current = new maplibregl.Marker({ element: createPulsingDot() })
        .setLngLat(pos)
        .addTo(map)
    }

    map.easeTo({ center: pos, duration: 800 })
  }, [latitude, longitude, styleReady])

  return (
    <div className={`relative rounded-xl overflow-hidden border border-gray-200 ${className}`}>
      <div ref={containerRef} className="w-full h-full min-h-[256px]" />

      {/* Speed badge overlay */}
      {speed != null && (
        <div className="absolute top-3 left-3 bg-white/90 backdrop-blur-sm rounded-lg px-2.5 py-1.5 shadow-sm z-10 flex items-center gap-1.5">
          <div className="w-2 h-2 bg-cyan-500 rounded-full animate-pulse" />
          <span className="text-xs font-bold text-gray-800 font-mono">
            {formatSpeed(speed)}
          </span>
        </div>
      )}

      {/* Estado da ligação — substitui o "Em direto" que era fixo no JSX */}
      <LiveStatusBadge lastUpdateAt={lastUpdateAt} className="absolute bottom-3 left-3 z-10" />
    </div>
  )
}

function createPulsingDot() {
  const el = document.createElement('div')
  el.innerHTML = `
    <div style="position:relative;width:24px;height:24px;">
      <div style="position:absolute;inset:0;background:rgba(6,182,212,0.25);border-radius:50%;animation:livePulse 2s ease-out infinite;"></div>
      <div style="position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);width:12px;height:12px;background:#06b6d4;border:2.5px solid white;border-radius:50%;box-shadow:0 1px 4px rgba(0,0,0,0.3);"></div>
    </div>
    <style>
      @keyframes livePulse {
        0% { transform: scale(1); opacity: 1; }
        100% { transform: scale(2.5); opacity: 0; }
      }
    </style>
  `
  return el
}

export default LiveTrackingMiniMap
