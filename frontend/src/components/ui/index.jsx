/**
 * Primitivos de UI partilhados do TrackerFin.
 *
 * Fonte única para botões, cartões, badges e estados (erro/loading/vazio),
 * para a app convergir num visual coerente em vez de repetir classes ad-hoc.
 * Seguem a linguagem de cor de facto do projeto: cyan = primário, navy = base,
 * emerald = sucesso, amber = aviso, red = erro, violet = admin.
 */
import { FiAlertTriangle, FiInbox } from 'react-icons/fi'

// ── Button ────────────────────────────────────────────────────────────────
const BUTTON_VARIANTS = {
  primary: 'bg-cyan-500 text-white hover:bg-cyan-600 shadow-sm',
  danger: 'bg-red-500 text-white hover:bg-red-600',
  secondary: 'bg-white border border-gray-200 text-gray-700 hover:border-gray-300',
  ghost: 'text-cyan-600 hover:bg-cyan-50',
  dark: 'bg-gray-900 text-white hover:bg-gray-700',
}
const BUTTON_SIZES = {
  sm: 'px-3 py-1.5 text-xs',
  md: 'px-5 py-2.5 text-sm',
}

export function Button({ variant = 'primary', size = 'md', className = '', children, ...props }) {
  return (
    <button
      className={`inline-flex items-center justify-center gap-2 rounded-lg font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${BUTTON_VARIANTS[variant]} ${BUTTON_SIZES[size]} ${className}`}
      {...props}
    >
      {children}
    </button>
  )
}

// ── Card ──────────────────────────────────────────────────────────────────
export function Card({ className = '', hover = false, children, ...props }) {
  return (
    <div
      className={`bg-white rounded-xl border border-gray-100 ${hover ? 'hover-lift' : ''} ${className}`}
      {...props}
    >
      {children}
    </div>
  )
}

// ── Badge ─────────────────────────────────────────────────────────────────
const BADGE_VARIANTS = {
  cyan: 'bg-cyan-50 text-cyan-700 border-cyan-200',
  emerald: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  amber: 'bg-amber-50 text-amber-700 border-amber-200',
  red: 'bg-red-50 text-red-600 border-red-200',
  violet: 'bg-violet-50 text-violet-700 border-violet-200',
  gray: 'bg-gray-100 text-gray-500 border-gray-200',
}

export function Badge({ variant = 'gray', icon: Icon, className = '', children }) {
  return (
    <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 text-xs font-medium rounded-full border ${BADGE_VARIANTS[variant]} ${className}`}>
      {Icon && <Icon size={12} />}
      {children}
    </span>
  )
}

// ── PageHeader ──────────────────────────────────────────────────────────────
export function PageHeader({ title, subtitle, badge, actions }) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">{title}</h1>
        {subtitle && <p className="text-gray-500 text-sm mt-0.5">{subtitle}</p>}
      </div>
      {(badge || actions) && (
        <div className="flex items-center gap-2 self-start">
          {actions}
          {badge}
        </div>
      )}
    </div>
  )
}

// ── ErrorBanner ─────────────────────────────────────────────────────────────
// Para queries que antes falhavam em silêncio (devolviam undefined sem feedback).
export function ErrorBanner({ message = 'Não foi possível carregar os dados.', onRetry, className = '' }) {
  return (
    <div className={`flex items-start gap-3 p-4 bg-red-50 border border-red-200 rounded-xl ${className}`}>
      <FiAlertTriangle size={16} className="text-red-500 mt-0.5 flex-shrink-0" />
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-red-800">Erro ao carregar</p>
        <p className="text-xs text-red-600 mt-0.5">{message}</p>
      </div>
      {onRetry && (
        <button onClick={onRetry} className="text-xs font-semibold text-red-700 hover:text-red-900 underline flex-shrink-0">
          Tentar de novo
        </button>
      )}
    </div>
  )
}

// ── EmptyState ──────────────────────────────────────────────────────────────
export function EmptyState({ icon: Icon = FiInbox, title, hint, className = '' }) {
  return (
    <div className={`bg-white rounded-xl border border-gray-100 p-8 text-center ${className}`}>
      <Icon size={24} className="text-gray-300 mx-auto mb-2" />
      <p className="text-sm text-gray-500">{title}</p>
      {hint && <p className="text-xs text-gray-400 mt-1">{hint}</p>}
    </div>
  )
}

// ── Spinner ─────────────────────────────────────────────────────────────────
export function Spinner({ className = '' }) {
  return (
    <div className={`w-8 h-8 border-4 border-gray-200 border-t-cyan-500 rounded-full animate-spin ${className}`} />
  )
}
