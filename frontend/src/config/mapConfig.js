/**
 * Shared MapLibre GL configuration.
 * Used by ZoneMapEditor, SessionRouteMap, and LiveTrackingMiniMap.
 */

export const COSTA_CAPARICA_CENTER = [-9.238, 38.636]
export const DEFAULT_ZOOM = 13.2

// Free OpenStreetMap raster tiles — no API key needed
export const TILE_STYLE = {
  version: 8,
  name: 'OSM',
  sources: {
    osm: {
      type: 'raster',
      tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
      tileSize: 256,
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    },
  },
  layers: [{ id: 'osm', type: 'raster', source: 'osm' }],
}

// Zone polygon styling constants
export const ZONE_FILL_COLOR = '#06b6d4'
export const ZONE_FILL_OPACITY = 0.18
export const ZONE_BORDER_COLOR = '#0891b2'
export const ZONE_BORDER_WIDTH = 2.5
