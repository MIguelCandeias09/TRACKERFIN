import { useEffect, useState } from 'react'
import useSocketStore from '../../stores/useSocketStore'
import { liveStatus, DEFAULT_STALE_AFTER_MS } from '../../utils/liveStatus'

const LEVEL_STYLES = {
  live: { box: 'bg-white/90 text-gray-600', dot: 'bg-red-500 animate-pulse' },
  waiting: { box: 'bg-white/90 text-gray-500', dot: 'bg-gray-400 animate-pulse' },
  stale: { box: 'bg-amber-50/95 text-amber-800 ring-1 ring-amber-300', dot: 'bg-amber-500' },
  offline: { box: 'bg-red-50/95 text-red-800 ring-1 ring-red-300', dot: 'bg-red-500' },
}

/**
 * Badge que diz a verdade sobre o que está a ser mostrado: em direto, sem
 * dados há X, ou ligação perdida.
 *
 * Faz *tick* de segundo a segundo porque o texto envelhece sozinho — sem o
 * temporizador, um mapa que congela às 14h03 continuaria a dizer "há 2s" para
 * sempre, que é exactamente o problema que isto veio resolver.
 *
 * @param {number|null} lastUpdateAt timestamp (ms) da última atualização de dados
 * @param {number} [staleAfterMs]    silêncio tolerado antes de avisar
 */
function LiveStatusBadge({ lastUpdateAt = null, staleAfterMs = DEFAULT_STALE_AFTER_MS, className = '' }) {
  const isConnected = useSocketStore((s) => s.isConnected)
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(id)
  }, [])

  const { level, label } = liveStatus({ isConnected, lastUpdateAt, now, staleAfterMs })
  const style = LEVEL_STYLES[level]

  return (
    <div
      // Estado de segurança: tem de ser anunciado por leitores de ecrã quando
      // muda, não só visto por quem está a olhar para o canto do mapa.
      role="status"
      aria-live="polite"
      className={`backdrop-blur-sm rounded-lg px-2.5 py-1.5 shadow-sm flex items-center gap-1.5 ${style.box} ${className}`}
    >
      <span className={`w-2 h-2 rounded-full flex-shrink-0 ${style.dot}`} />
      <span className="text-[10px] font-semibold uppercase tracking-wide">{label}</span>
    </div>
  )
}

export default LiveStatusBadge
