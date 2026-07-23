/**
 * Pre-defined danger zone templates for Costa da Caparica.
 * Coordinates are [longitude, latitude] pairs (GeoJSON standard).
 *
 * The polygon defines a DANGER ZONE — the area where surfers should NOT be.
 * An alert fires when a surfer ENTERS this polygon (ST_Contains = true).
 */

const costaCaparicaZones = [
  {
    name: 'Costa da Caparica',
    description: 'Zona de perigo ao largo da Costa da Caparica. Alerta quando o surfista entra nesta área.',
    coordinates: [
      [-9.250784, 38.650556],
      [-9.237364, 38.634832],
      [-9.240656, 38.633118],
      [-9.254895, 38.648664],
    ],
  },
]

export default costaCaparicaZones
