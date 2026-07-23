import { useRef, useEffect } from 'react'
import maplibregl from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import { TILE_STYLE, COSTA_CAPARICA_CENTER, DEFAULT_ZOOM } from '../../../config/mapConfig'

/**
 * Mapa operacional para o nadador-salvador: mostra todos os surfistas com sessão
 * ativa (última posição conhecida) como pontos pulsantes, com popup de identidade.
 * Os marcadores são reconstruídos sempre que a lista de surfistas muda.
 */
function LifeguardMap({ surfers = [], className = '' }) {
  const containerRef = useRef(null)
  const mapRef = useRef(null)
  const markersRef = useRef([])

  // Inicializar o mapa uma vez
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return
    const map = new maplibregl.Map({
      container: containerRef.current,
      style: TILE_STYLE,
      center: COSTA_CAPARICA_CENTER,
      zoom: DEFAULT_ZOOM,
      attributionControl: true,
    })
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right')
    mapRef.current = map
    return () => {
      map.remove()
      mapRef.current = null
      markersRef.current = []
    }
  }, [])

  // Reconstruir marcadores quando a lista de surfistas muda
  useEffect(() => {
    const map = mapRef.current
    if (!map) return

    const render = () => {
      // Limpar marcadores anteriores
      markersRef.current.forEach((m) => m.remove())
      markersRef.current = []

      const valid = surfers.filter(
        (s) =>
          s.lastPosition &&
          Number.isFinite(s.lastPosition.latitude) &&
          Number.isFinite(s.lastPosition.longitude)
      )
      if (valid.length === 0) return

      const bounds = new maplibregl.LngLatBounds()
      for (const s of valid) {
        const { latitude, longitude, speed } = s.lastPosition
        const el = document.createElement('div')
        el.innerHTML = `
          <div style="position:relative;width:22px;height:22px;">
            <div style="position:absolute;inset:0;background:rgba(6,182,212,0.25);border-radius:50%;animation:lgPulse 2s ease-out infinite;"></div>
            <div style="position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);width:11px;height:11px;background:#06b6d4;border:2.5px solid white;border-radius:50%;box-shadow:0 1px 4px rgba(0,0,0,0.35);"></div>
          </div>
          <style>@keyframes lgPulse{0%{transform:scale(1);opacity:1}100%{transform:scale(2.4);opacity:0}}</style>
        `
        const popupHtml = `
          <div style="font-family:sans-serif;min-width:140px;">
            <strong style="font-size:12px;color:#0c4a6e;">${s.user?.name || 'Surfista'}</strong>
            <p style="font-size:11px;color:#555;margin:3px 0 0;">${s.safeZone?.name || 'Sem zona'}${speed != null ? ` · ${speed.toFixed(1)} km/h` : ''}</p>
            ${s.user?.phone ? `<p style="font-size:11px;color:#888;margin:2px 0 0;">${s.user.phone}</p>` : ''}
          </div>
        `
        const marker = new maplibregl.Marker({ element: el })
          .setLngLat([longitude, latitude])
          .setPopup(new maplibregl.Popup({ offset: 14, maxWidth: '220px' }).setHTML(popupHtml))
          .addTo(map)
        markersRef.current.push(marker)
        bounds.extend([longitude, latitude])
      }

      if (valid.length === 1) {
        map.easeTo({ center: bounds.getCenter(), zoom: 15, duration: 600 })
      } else {
        map.fitBounds(bounds, { padding: 70, maxZoom: 16, duration: 600 })
      }
    }

    if (map.isStyleLoaded()) render()
    else map.once('load', render)
  }, [surfers])

  return (
    <div className={`relative rounded-xl overflow-hidden border border-gray-200 ${className}`}>
      <div ref={containerRef} className="w-full h-full min-h-[320px]" />
    </div>
  )
}

export default LifeguardMap
