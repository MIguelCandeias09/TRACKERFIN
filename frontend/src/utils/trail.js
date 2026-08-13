/**
 * Acumulação do trilho GPS em direto.
 *
 * O trilho é um array de `[lng, lat]` que cresce a cada `tracking:update`.
 * Havia dois problemas, e o segundo nasceu da correção apressada do primeiro:
 *
 * 1. **Crescia sem limite.** Duas horas a 1 Hz são 7 200 coordenadas, copiadas
 *    a cada segundo na store *e* outra vez no mapa.
 * 2. **O teto foi posto com `slice(-1000)`**, que é truncar: passados ~17
 *    minutos o início da sessão desaparecia do mapa em direto. Trocava-se um
 *    problema de memória por perda silenciosa de dados — pior numa aplicação
 *    de segurança, onde o trajeto todo é o que interessa.
 *
 * A solução é **decimar em vez de truncar**: ao bater no teto, larga-se um
 * ponto em cada dois. O trilho mantém a extensão completa da sessão, perde
 * resolução (1 s → 2 s → 4 s → …), e a memória fica limitada. Uma sessão de
 * duas horas estabiliza em ~8 s entre pontos, invisível num trilho de surf.
 *
 * Como a halving só acontece de N/2 em N/2 ticks, o custo amortizado por ponto
 * é O(1) em vez do O(n) por tick de antes.
 */

// Teto de coordenadas mantidas em memória para o trilho em direto.
export const MAX_TRAIL_POINTS = 1000

/**
 * Larga um ponto em cada dois, preservando sempre o primeiro e o último —
 * as duas pontas do trajeto são o que não pode escorregar.
 *
 * @param {Array<[number, number]>} trail
 * @returns {Array<[number, number]>}
 */
export function decimateTrail(trail) {
  if (trail.length < 3) return [...trail]

  const out = []
  for (let i = 0; i < trail.length; i += 2) out.push(trail[i])

  const last = trail[trail.length - 1]
  if (out[out.length - 1] !== last) out.push(last)

  return out
}

/**
 * Acrescenta um ponto ao trilho, decimando se for preciso.
 *
 * Um ponto igual ao último devolve o **mesmo array** (mesma referência), para
 * que a store não dispare re-render por um GPS parado a repetir a posição.
 *
 * @param {Array<[number, number]>} trail
 * @param {[number, number]} point
 * @param {number} [maxPoints]
 * @returns {Array<[number, number]>}
 */
export function appendTrailPoint(trail, point, maxPoints = MAX_TRAIL_POINTS) {
  if (!Array.isArray(point) || point.length !== 2) return trail
  if (!Number.isFinite(point[0]) || !Number.isFinite(point[1])) return trail

  const last = trail[trail.length - 1]
  if (last && last[0] === point[0] && last[1] === point[1]) return trail

  if (trail.length >= maxPoints) return [...decimateTrail(trail), point]
  return [...trail, point]
}
