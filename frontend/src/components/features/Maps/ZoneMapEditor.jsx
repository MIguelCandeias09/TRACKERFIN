import { useRef, useEffect, useCallback } from 'react'
import maplibregl from 'maplibre-gl'
import MapboxDraw from '@mapbox/mapbox-gl-draw'
import 'maplibre-gl/dist/maplibre-gl.css'
import '@mapbox/mapbox-gl-draw/dist/mapbox-gl-draw.css'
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
const TEMPLATE_FILL_COLOR = '#f59e0b'
const TEMPLATE_FILL_OPACITY = 0.12
const TEMPLATE_BORDER_COLOR = '#d97706'

function ZoneMapEditor({
  zones = [],
  templates = [],
  selectedZoneId = null,
  showTemplates = false,
  drawMode = false,
  onPolygonDrawn = null,
  onZoneClick = null,
  className = '',
}) {
  const containerRef = useRef(null)
  const mapRef = useRef(null)
  const drawRef = useRef(null)

  // Convert a zone (with PostGIS geometry or raw coordinates array) to GeoJSON Feature
  const zoneToFeature = useCallback((zone, idx) => {
    let coordinates
    if (zone.geometry?.coordinates) {
      coordinates = zone.geometry.coordinates
    } else if (zone.coordinates) {
      // Template format: array of [lng, lat]
      const ring = [...zone.coordinates]
      const first = ring[0]
      const last = ring[ring.length - 1]
      if (first[0] !== last[0] || first[1] !== last[1]) ring.push([...first])
      coordinates = [ring]
    } else {
      return null
    }

    return {
      type: 'Feature',
      id: zone.id || `zone-${idx}`,
      properties: {
        id: zone.id || idx,
        name: zone.name || '',
        description: zone.description || '',
        isSelected: zone.id === selectedZoneId,
      },
      geometry: { type: 'Polygon', coordinates },
    }
  }, [selectedZoneId])

  // Initialize map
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
    map.addControl(
      new maplibregl.GeolocateControl({ positionOptions: { enableHighAccuracy: true }, trackUserLocation: false }),
      'top-right',
    )

    mapRef.current = map

    map.on('load', () => {
      // Zone layers (user zones)
      map.addSource('zones', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } })
      map.addLayer({
        id: 'zones-fill',
        type: 'fill',
        source: 'zones',
        paint: {
          'fill-color': ['case', ['get', 'isSelected'], '#0ea5e9', ZONE_FILL_COLOR],
          'fill-opacity': ['case', ['get', 'isSelected'], 0.3, ZONE_FILL_OPACITY],
        },
      })
      map.addLayer({
        id: 'zones-border',
        type: 'line',
        source: 'zones',
        paint: {
          'line-color': ['case', ['get', 'isSelected'], '#0284c7', ZONE_BORDER_COLOR],
          'line-width': ['case', ['get', 'isSelected'], 3.5, ZONE_BORDER_WIDTH],
        },
      })
      map.addLayer({
        id: 'zones-label',
        type: 'symbol',
        source: 'zones',
        layout: {
          'text-field': ['get', 'name'],
          'text-size': 12,
          'text-font': MAP_FONT,
          'text-anchor': 'center',
          'text-allow-overlap': false,
        },
        paint: {
          'text-color': '#0c4a6e',
          'text-halo-color': '#ffffff',
          'text-halo-width': 1.5,
        },
      })

      // Template layers
      map.addSource('templates', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } })
      map.addLayer({
        id: 'templates-fill',
        type: 'fill',
        source: 'templates',
        paint: { 'fill-color': TEMPLATE_FILL_COLOR, 'fill-opacity': TEMPLATE_FILL_OPACITY },
      })
      map.addLayer({
        id: 'templates-border',
        type: 'line',
        source: 'templates',
        paint: {
          'line-color': TEMPLATE_BORDER_COLOR,
          'line-width': 2,
          'line-dasharray': [3, 2],
        },
      })
      map.addLayer({
        id: 'templates-label',
        type: 'symbol',
        source: 'templates',
        layout: {
          'text-field': ['get', 'name'],
          'text-size': 11,
          'text-font': MAP_FONT,
          'text-anchor': 'center',
          'text-allow-overlap': false,
        },
        paint: {
          'text-color': '#92400e',
          'text-halo-color': '#ffffff',
          'text-halo-width': 1.5,
        },
      })

      // Click handler for zone polygons
      map.on('click', 'zones-fill', (e) => {
        if (e.features?.[0] && onZoneClick) {
          onZoneClick(e.features[0].properties.id)
        }
      })
      map.on('mouseenter', 'zones-fill', () => { map.getCanvas().style.cursor = 'pointer' })
      map.on('mouseleave', 'zones-fill', () => { map.getCanvas().style.cursor = '' })

      // Click handler for template polygons
      map.on('click', 'templates-fill', (e) => {
        if (e.features?.[0]) {
          const props = e.features[0].properties
          // Nome e descrição podem vir de zonas criadas por utilizadores
          new maplibregl.Popup({ closeButton: true, maxWidth: '240px' })
            .setLngLat(e.lngLat)
            .setDOMContent(buildPopupContent({ title: props.name, lines: [props.description] }))
            .addTo(map)
        }
      })
      map.on('mouseenter', 'templates-fill', () => { map.getCanvas().style.cursor = 'pointer' })
      map.on('mouseleave', 'templates-fill', () => { map.getCanvas().style.cursor = '' })
    })

    return () => {
      if (drawRef.current) {
        map.removeControl(drawRef.current)
        drawRef.current = null
      }
      map.remove()
      mapRef.current = null
    }
  }, [])

  // Update zone data on map
  useEffect(() => {
    const map = mapRef.current
    if (!map) return

    const update = () => {
      const src = map.getSource('zones')
      if (!src) return
      const features = zones.map(zoneToFeature).filter(Boolean)
      src.setData({ type: 'FeatureCollection', features })

      // Fit bounds to zones if we have them and no selectedZone
      if (features.length > 0 && !selectedZoneId) {
        const bounds = new maplibregl.LngLatBounds()
        features.forEach((f) => {
          f.geometry.coordinates[0].forEach((coord) => bounds.extend(coord))
        })
        map.fitBounds(bounds, { padding: 60, maxZoom: 15, duration: 800 })
      }
    }

    if (map.isStyleLoaded()) update()
    else map.once('load', update)
  }, [zones, selectedZoneId, zoneToFeature])

  // Update template data on map
  useEffect(() => {
    const map = mapRef.current
    if (!map) return

    const update = () => {
      const src = map.getSource('templates')
      if (!src) return

      if (!showTemplates) {
        src.setData({ type: 'FeatureCollection', features: [] })
        return
      }

      const features = templates.map(zoneToFeature).filter(Boolean)
      src.setData({ type: 'FeatureCollection', features })

      if (features.length > 0 && zones.length === 0) {
        const bounds = new maplibregl.LngLatBounds()
        features.forEach((f) => {
          f.geometry.coordinates[0].forEach((coord) => bounds.extend(coord))
        })
        map.fitBounds(bounds, { padding: 60, maxZoom: 14, duration: 800 })
      }
    }

    if (map.isStyleLoaded()) update()
    else map.once('load', update)
  }, [templates, showTemplates, zones.length, zoneToFeature])

  // Fly to selected zone
  useEffect(() => {
    const map = mapRef.current
    if (!map || !selectedZoneId) return

    const zone = zones.find((z) => z.id === selectedZoneId)
    if (!zone) return

    const feature = zoneToFeature(zone, 0)
    if (!feature) return

    const bounds = new maplibregl.LngLatBounds()
    feature.geometry.coordinates[0].forEach((coord) => bounds.extend(coord))
    map.fitBounds(bounds, { padding: 80, maxZoom: 15.5, duration: 600 })
  }, [selectedZoneId, zones, zoneToFeature])

  // Toggle draw mode
  useEffect(() => {
    const map = mapRef.current
    if (!map) return

    const enableDraw = () => {
      if (drawMode && !drawRef.current) {
        const draw = new MapboxDraw({
          displayControlsDefault: false,
          controls: { polygon: true, trash: true },
          defaultMode: 'draw_polygon',
        })
        map.addControl(draw, 'top-left')
        drawRef.current = draw

        map.on('draw.create', (e) => {
          const feature = e.features?.[0]
          if (feature && onPolygonDrawn) {
            // Return coordinates without the closing point (our backend handles closing)
            const coords = feature.geometry.coordinates[0].slice(0, -1)
            onPolygonDrawn(coords)
          }
          // Clear drawn polygon after capture
          setTimeout(() => draw.deleteAll(), 300)
        })
      }

      if (!drawMode && drawRef.current) {
        map.removeControl(drawRef.current)
        drawRef.current = null
      }
    }

    if (map.isStyleLoaded()) enableDraw()
    else map.once('load', enableDraw)
  }, [drawMode, onPolygonDrawn])

  return (
    <div className={`relative rounded-xl overflow-hidden border border-gray-200 ${className}`}>
      <div ref={containerRef} className="w-full h-full min-h-[400px]" />

      {/* Draw mode indicator */}
      {drawMode && (
        <div className="absolute top-3 left-14 bg-cyan-500 text-white text-xs font-semibold px-3 py-1.5 rounded-lg shadow-lg flex items-center gap-2 z-10 pointer-events-none">
          <span className="w-2 h-2 bg-white rounded-full animate-pulse" />
          Clica no mapa para desenhar o polígono
        </div>
      )}

      {/* Legend */}
      <div className="absolute bottom-3 left-3 bg-white/90 backdrop-blur-sm rounded-lg px-3 py-2 text-[11px] space-y-1 shadow-sm z-10">
        <div className="flex items-center gap-2">
          <span className="w-3 h-3 rounded-sm" style={{ background: ZONE_FILL_COLOR, opacity: 0.6 }} />
          <span className="text-gray-700">Zonas ativas</span>
        </div>
        {showTemplates && (
          <div className="flex items-center gap-2">
            <span className="w-3 h-3 rounded-sm border border-dashed" style={{ borderColor: TEMPLATE_BORDER_COLOR, background: TEMPLATE_FILL_COLOR, opacity: 0.5 }} />
            <span className="text-gray-700">Templates</span>
          </div>
        )}
      </div>
    </div>
  )
}

export default ZoneMapEditor
