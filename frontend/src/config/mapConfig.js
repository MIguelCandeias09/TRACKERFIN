/**
 * Shared MapLibre GL configuration.
 * Used by ZoneMapEditor, SessionRouteMap, and LiveTrackingMiniMap.
 */

export const COSTA_CAPARICA_CENTER = [-9.238, 38.636]
export const DEFAULT_ZOOM = 13.2

/**
 * URL das glyphs (bitmaps SDF dos caracteres).
 *
 * O MapLibre não consegue desenhar `text-field` numa layer `symbol` sem isto —
 * o GlyphManager faz `throw new Error("glyphsUrl is not set")` e os rótulos
 * simplesmente não aparecem, sem nada de óbvio na UI. O estilo esteve sem
 * `glyphs` desde o início, portanto os nomes das zonas nunca renderizaram.
 *
 * ATENÇÃO à fontstack: tem de existir neste servidor. `Open Sans Regular`, que
 * era o que o código pedia, devolve **404** aqui — só arranjar o `glyphs` sem
 * corrigir o `text-font` deixava a mesma falha silenciosa de pé. Verificado por
 * pedido directo: `Noto Sans Regular` → 200, `Open Sans Regular` → 404.
 *
 * Tal como os tiles da OSM (ver M8 / DIVIDA_TECNICA.md), o `demotiles` é um
 * serviço de demonstração e não de produção. Os dois saem juntos quando houver
 * fornecedor a sério — por isso ficam os dois aqui, lado a lado.
 */
export const GLYPHS_URL = 'https://demotiles.maplibre.org/font/{fontstack}/{range}.pbf'
export const MAP_FONT = ['Noto Sans Regular']

// Free OpenStreetMap raster tiles — no API key needed
export const TILE_STYLE = {
  version: 8,
  name: 'OSM',
  glyphs: GLYPHS_URL,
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
