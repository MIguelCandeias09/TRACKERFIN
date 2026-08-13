import { useEffect, useRef } from 'react'

/**
 * Loading Spinner Component
 */
export function LoadingSpinner({ size = 'md' }) {
  const sizeClass = {
    sm: 'w-4 h-4',
    md: 'w-8 h-8',
    lg: 'w-12 h-12',
  }[size]

  return (
    <div
      role="status"
      aria-label="A carregar"
      className={`${sizeClass} border-4 border-neutral-200 border-t-accent-500 rounded-full animate-spin`}
    />
  )
}

// Elementos que podem receber foco dentro do modal
const FOCUSABLE =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'

/**
 * Modal Component — backdrop blur, animação de entrada, tecla Escape,
 * *focus trap* e devolução de foco.
 *
 * Sem o trap, o Tab saía do modal para os controlos da página por baixo, que
 * continuam a existir na árvore: quem navega por teclado ficava a passear por
 * um formulário que não consegue ver, sem forma óbvia de voltar. E ao fechar,
 * o foco caía no `<body>` em vez de regressar ao botão que abriu o modal.
 */
export function Modal({ isOpen, onClose, title, children }) {
  const panelRef = useRef(null)
  const previouslyFocusedRef = useRef(null)

  useEffect(() => {
    if (!isOpen) return

    // Guardar quem tinha o foco para lho devolver ao fechar
    previouslyFocusedRef.current = document.activeElement

    // Focar o primeiro controlo do modal (ou o próprio painel)
    const panel = panelRef.current
    const first = panel?.querySelector(FOCUSABLE)
    ;(first ?? panel)?.focus()

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        onClose()
        return
      }
      if (e.key !== 'Tab' || !panel) return

      const items = Array.from(panel.querySelectorAll(FOCUSABLE))
      if (items.length === 0) {
        e.preventDefault()
        return
      }

      const first = items[0]
      const last = items[items.length - 1]

      // Fechar o ciclo nas duas pontas
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault()
        first.focus()
      }
    }

    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('keydown', handleKeyDown)
      previouslyFocusedRef.current?.focus?.()
    }
  }, [isOpen, onClose])

  if (!isOpen) return null

  return (
    <div
      className="fixed inset-0 bg-black/40 backdrop-blur-sm flex items-center justify-center z-50 animate-modal-backdrop"
      onClick={(e) => { if (e.target === e.currentTarget) onClose() }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        className="bg-white rounded-xl shadow-2xl max-w-md w-full mx-4 animate-modal-content outline-none"
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
          <h2 className="text-lg font-bold text-gray-900">{title}</h2>
          <button
            onClick={onClose}
            aria-label="Fechar"
            className="w-8 h-8 flex items-center justify-center rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-colors text-xl leading-none"
          >
            <span aria-hidden="true">&times;</span>
          </button>
        </div>
        <div className="p-6">{children}</div>
      </div>
    </div>
  )
}
