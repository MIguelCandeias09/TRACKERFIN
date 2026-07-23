import { useRef, useEffect } from 'react'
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

/**
 * Compact real-time tracking map for the Dashboard active session banner.
 * Shows the surfer's current position, accumulates a trail, and optionally
 * renders the associated safe zone polygon.
 */
function LiveTrackingMiniMap({ latitude, longitude, speed, safeZone = null, initialTrail = [], className = '' }) {
  const containerRef = useRef(null)
  const mapRef = useRef(null)
  const markerRef = useRef(null)
  // Seeded from store on mount — filtra pares [lng, lat] inválidos por segurança
  const trailRef = useRef(
    initialTrail.filter((c) => Array.isArray(c) && c.length === 2 && Number.isFinite(c[0]) && Number.isFinite(c[1]))
  )

  // Initialize map (once)
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return

    const lastKnown = trailRef.current[trailRef.current.length - 1]
    const center = lastKnown ?? (latitude && longitude ? [longitude, latitude] : COSTA_CAPARICA_CENTER)
    const zoom = (lastKnown || (latitude && longitude)) ? 14.5 : 13

    const map = new maplibregl.Map({
      container: containerRef.current,
      style: TILE_STYLE,
      center,
      zoom,
      attributionControl: false,
    })

    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right')
    mapRef.current = map

    map.on('load', () => {
      // Safe zone polygon
      if (safeZone?.geometry?.coordinates) {
        map.addSource('safe-zone', {
          type: 'geojson',
          data: { type: 'Feature', geometry: safeZone.geometry },
        })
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
      }

      // Trail line source (pre-filled if resuming an existing session)
      const seedCoords = trailRef.current.length >= 2 ? [...trailRef.current] : []
      map.addSource('trail', {
        type: 'geojson',
        data: { type: 'Feature', geometry: { type: 'LineString', coordinates: seedCoords } },
      })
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

      // Pulsing marker for current position
      if (latitude && longitude) {
        const el = createPulsingDot()
        markerRef.current = new maplibregl.Marker({ element: el })
          .setLngLat([longitude, latitude])
          .addTo(map)

        trailRef.current = [[longitude, latitude]]
      }
    })

    return () => {
      map.remove()
      mapRef.current = null
      markerRef.current = null
      trailRef.current = []
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // Update position when lat/lng change
  useEffect(() => {
    const map = mapRef.current
    if (!map || !latitude || !longitude) return

    const pos = [longitude, latitude]

    // Update or create marker
    if (markerRef.current) {
      markerRef.current.setLngLat(pos)
    } else if (map.isStyleLoaded()) {
      const el = createPulsingDot()
      markerRef.current = new maplibregl.Marker({ element: el })
        .setLngLat(pos)
        .addTo(map)
    }

    // Accumulate trail
    const trail = trailRef.current
    const last = trail[trail.length - 1]
    if (!last || last[0] !== pos[0] || last[1] !== pos[1]) {
      trail.push(pos)
    }

    // Update trail line on map
    const updateTrail = () => {
      const src = map.getSource('trail')
      if (src && trail.length >= 2) {
        src.setData({
          type: 'Feature',
          geometry: { type: 'LineString', coordinates: [...trail] },
        })
      }
    }
    if (map.isStyleLoaded()) updateTrail()
    else map.once('load', updateTrail)

    // Smooth pan to new position
    map.easeTo({ center: pos, duration: 800 })
  }, [latitude, longitude])

  return (
    <div className={`relative rounded-xl overflow-hidden border border-gray-200 ${className}`}>
      <div ref={containerRef} className="w-full h-full min-h-[256px]" />

      {/* Speed badge overlay */}
      {speed != null && (
        <div className="absolute top-3 left-3 bg-white/90 backdrop-blur-sm rounded-lg px-2.5 py-1.5 shadow-sm z-10 flex items-center gap-1.5">
          <div className="w-2 h-2 bg-cyan-500 rounded-full animate-pulse" />
          <span className="text-xs font-bold text-gray-800 font-mono">
            {speed.toFixed(1)} km/h
          </span>
        </div>
      )}

      {/* Live indicator */}
      <div className="absolute bottom-3 left-3 bg-white/90 backdrop-blur-sm rounded-lg px-2.5 py-1.5 shadow-sm z-10 flex items-center gap-1.5">
        <div className="w-2 h-2 bg-red-500 rounded-full animate-pulse" />
        <span className="text-[10px] font-semibold text-gray-600 uppercase tracking-wide">Em direto</span>
      </div>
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
