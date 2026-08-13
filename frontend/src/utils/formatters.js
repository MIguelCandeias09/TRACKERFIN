/**
 * Fonte única de formatação de valores apresentados ao utilizador.
 *
 * Antes desta vaga havia quatro `formatDuration` diferentes, com três
 * contratos incompatíveis — `(start, end)` no Sessions e no SessionDetail,
 * milissegundos no Statistics e segundos aqui — e três formatos de saída.
 * Um erro de unidade num destes sobrevive a qualquer verificação visual,
 * porque `1h 30m` está certo em todos eles.
 *
 * A unidade canónica é o **milissegundo**, que é o que a aritmética de datas
 * do JavaScript produz naturalmente (`new Date(b) - new Date(a)`). Quem tem
 * duas datas usa `formatInterval`, que faz a subtração num só sítio.
 */

const MINUTE_MS = 60_000
const HOUR_MS = 3_600_000

/**
 * Formata uma duração em milissegundos.
 *
 * Abaixo do minuto mostra segundos em vez de "0m": numa sessão de surf uma
 * duração destas é um engano ou uma sessão abortada, e saber que foram 40s
 * diz mais do que zero.
 *
 * @param {number} ms duração em milissegundos
 * @returns {string} ex.: "2h 14m", "47m", "40s", ou "—" se não for calculável
 */
export function formatDuration(ms) {
  if (!Number.isFinite(ms) || ms < 0) return '—'

  if (ms < MINUTE_MS) return `${Math.floor(ms / 1000)}s`
  if (ms < HOUR_MS) return `${Math.floor(ms / MINUTE_MS)}m`

  const hours = Math.floor(ms / HOUR_MS)
  const minutes = Math.floor((ms % HOUR_MS) / MINUTE_MS)
  return `${hours}h ${minutes}m`
}

/**
 * Formata a duração entre dois instantes. Devolve "—" se faltar qualquer um
 * deles (sessão ainda a decorrer) ou se alguma das datas for inválida.
 *
 * @param {string|number|Date} start
 * @param {string|number|Date} end
 */
export function formatInterval(start, end) {
  if (!start || !end) return '—'

  const startMs = new Date(start).getTime()
  const endMs = new Date(end).getTime()
  if (!Number.isFinite(startMs) || !Number.isFinite(endMs)) return '—'

  return formatDuration(endMs - startMs)
}

/**
 * Velocidade em km/h com uma casa decimal — a precisão que todos os sítios da
 * app já usavam à mão.
 *
 * @param {number} kmh
 */
export function formatSpeed(kmh) {
  if (!Number.isFinite(kmh)) return '—'
  return `${kmh.toFixed(1)} km/h`
}
