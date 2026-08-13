/**
 * Estado de "estou mesmo a ver o presente?" para as vistas em tempo real.
 *
 * O `useSocketStore.isConnected` existia e nunca chegava à UI: o mapa em direto
 * mostrava um "Em direto" fixo, escrito à mão no JSX, mesmo com o socket
 * caído. O mapa congelava na última posição e nada dizia que tinha congelado.
 *
 * Numa funcionalidade de segurança este é o pior modo de falha possível: quem
 * está a vigiar julga estar a ver onde a pessoa está, e está a ver onde a
 * pessoa estava. Um badge que diz a verdade vale mais do que um mapa bonito.
 *
 * A cadência real do dispositivo é um batch a cada ~10 s (5 pontos × 2 s, ver
 * `scripts/simulate-gps.js`), portanto 30 s sem dados são três batches
 * falhados — sinal suficiente para deixar de prometer "em direto".
 */
import { formatDuration } from './formatters'

export const DEFAULT_STALE_AFTER_MS = 30_000

/**
 * @param {object} opts
 * @param {boolean} opts.isConnected      estado do socket
 * @param {number|null} opts.lastUpdateAt timestamp (ms) da última atualização recebida
 * @param {number} [opts.now]             instante de referência (injetável para testes)
 * @param {number} [opts.staleAfterMs]    silêncio tolerado antes de deixar de dizer "em direto"
 * @returns {{ level: 'live'|'stale'|'offline'|'waiting', label: string, elapsedMs: number|null }}
 */
export function liveStatus({
  isConnected,
  lastUpdateAt,
  now = Date.now(),
  staleAfterMs = DEFAULT_STALE_AFTER_MS,
}) {
  const elapsedMs = Number.isFinite(lastUpdateAt) ? now - lastUpdateAt : null

  if (!isConnected) {
    return {
      level: 'offline',
      label:
        elapsedMs == null
          ? 'Ligação perdida'
          : `Ligação perdida · última posição há ${formatDuration(elapsedMs)}`,
      elapsedMs,
    }
  }

  if (elapsedMs == null) {
    return { level: 'waiting', label: 'À espera de dados', elapsedMs: null }
  }

  if (elapsedMs > staleAfterMs) {
    return { level: 'stale', label: `Sem dados há ${formatDuration(elapsedMs)}`, elapsedMs }
  }

  return { level: 'live', label: 'Em direto', elapsedMs }
}
