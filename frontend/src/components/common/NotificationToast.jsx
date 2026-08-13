import { useEffect, useState } from 'react'
import { FiAlertTriangle, FiX, FiInfo } from 'react-icons/fi'
import useAlertStore from '../../stores/useAlertStore'

function NotificationToast() {
  const { alerts } = useAlertStore()
  const [visible, setVisible] = useState([])

  // Show a toast when a new alert is added
  useEffect(() => {
    if (alerts.length === 0) return
    const latest = alerts[0]
    if (!latest || latest.isRead) return

    // Add to visible toasts
    setVisible((prev) => {
      if (prev.some((t) => t.id === latest.id)) return prev
      return [latest, ...prev].slice(0, 3) // max 3 toasts
    })

    // Auto-dismiss after 6 seconds
    const timer = setTimeout(() => {
      setVisible((prev) => prev.filter((t) => t.id !== latest.id))
    }, 6000)

    return () => clearTimeout(timer)
  }, [alerts])

  const dismiss = (id) => {
    setVisible((prev) => prev.filter((t) => t.id !== id))
  }

  return (
    // O contentor está sempre montado, mesmo vazio: uma live region só é
    // anunciada se já existir no DOM quando o conteúdo lá entra. Montá-la ao
    // mesmo tempo que o primeiro alerta faz com que esse alerta — que é
    // justamente o que interessa — passe em silêncio.
    //
    // `assertive` e não `polite`: uma entrada em zona de perigo interrompe o
    // que o leitor de ecrã estiver a dizer. É esse o objetivo.
    <div
      role="alert"
      aria-live="assertive"
      aria-relevant="additions"
      className="fixed bottom-4 right-4 z-[100] flex flex-col gap-2 max-w-sm pointer-events-none"
    >
      {visible.map((toast) => (
        <div
          key={toast.id}
          className="bg-white border border-gray-200 rounded-xl shadow-lg p-4 flex items-start gap-3 animate-slide-in pointer-events-auto"
        >
          <div aria-hidden="true" className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 ${
            toast.type === 'zone_enter' ? 'bg-red-50' : 'bg-amber-50'
          }`}>
            {toast.type === 'zone_enter' ? (
              <FiAlertTriangle size={16} className="text-red-500" />
            ) : (
              <FiInfo size={16} className="text-amber-500" />
            )}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-gray-900">
              {toast.type === 'zone_enter' ? 'Zona de Perigo' : 'Notificação'}
            </p>
            <p className="text-xs text-gray-500 mt-0.5 line-clamp-2">{toast.message}</p>
          </div>
          <button
            onClick={() => dismiss(toast.id)}
            aria-label="Dispensar notificação"
            className="text-gray-400 hover:text-gray-600 flex-shrink-0"
          >
            <FiX size={14} />
          </button>
        </div>
      ))}
    </div>
  )
}

export default NotificationToast
