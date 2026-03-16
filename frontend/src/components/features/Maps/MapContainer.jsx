import React, { useRef, useEffect } from 'react'
import mapboxgl from 'mapbox-gl'
import 'mapbox-gl/dist/mapbox-gl.css'

function MapContainer({ isLive = false }) {
  const mapContainer = useRef(null)
  const map = useRef(null)

  useEffect(() => {
    if (!mapContainer.current) return

    // Set Mapbox token from env or use placeholder
    mapboxgl.accessToken = import.meta.env.VITE_MAPBOX_TOKEN || 'pk.eyJ1IjoiZXhhbXBsZSIsImEiOiJjbGx1enhzcXgwMWo4M3dwMzR4d3ZwMzR6In0.example'

    // Create map
    map.current = new mapboxgl.Map({
      container: mapContainer.current,
      style: 'mapbox://styles/mapbox/outdoors-v12',
      center: [-8.6, 37.0], // Portugal coast
      zoom: 12,
      pitch: 0,
      bearing: 0,
    })

    // Add navigation controls
    map.current.addControl(new mapboxgl.NavigationControl(), 'top-right')

    // Add marker for current location
    const marker = new mapboxgl.Marker({ color: '#00b4d8' })
      .setLngLat([-8.6, 37.0])
      .addTo(map.current)

    // Add GeoJSON source for safe zones (example)
    map.current.on('load', () => {
      map.current.addSource('zones', {
        type: 'geojson',
        data: {
          type: 'FeatureCollection',
          features: [
            {
              type: 'Feature',
              geometry: {
                type: 'Point',
                coordinates: [-8.6, 37.0],
              },
              properties: {
                title: 'Praia Costa',
                radius: 500,
              },
            },
          ],
        },
      })

      // Add circle layer for safe zones
      map.current.addLayer({
        id: 'zones-circle',
        type: 'circle',
        source: 'zones',
        paint: {
          'circle-radius': 50,
          'circle-color': '#00b4d8',
          'circle-opacity': 0.1,
          'circle-stroke-width': 2,
          'circle-stroke-color': '#00b4d8',
        },
      })
    })

    return () => {
      if (map.current) {
        map.current.remove()
      }
    }
  }, [])

  return (
    <div className="relative w-full h-full bg-gray-100">
      <div ref={mapContainer} className="w-full h-full" />

      {/* Map Controls */}
      <div className="absolute bottom-4 left-4 bg-white rounded-lg shadow-lg p-4 max-w-xs">
        <h3 className="font-bold text-primary-900 mb-2">Legenda</h3>
        <div className="space-y-2 text-sm">
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 bg-accent-500 rounded-full"></div>
            <span className="text-neutral-700">Localização Atual</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 border-2 border-accent-500 rounded-full"></div>
            <span className="text-neutral-700">Zona Segura</span>
          </div>
        </div>
      </div>

      {/* Live Indicator */}
      {isLive && (
        <div className="absolute top-4 right-4 bg-red-500 text-white px-4 py-2 rounded-lg font-semibold flex items-center gap-2 shadow-lg">
          <div className="w-2 h-2 bg-white rounded-full animate-pulse"></div>
          Em Direto
        </div>
      )}
    </div>
  )
}

export default MapContainer
