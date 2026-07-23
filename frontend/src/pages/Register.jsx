import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { FiUser, FiMail, FiPhone, FiLock, FiArrowRight, FiArrowLeft } from 'react-icons/fi'
import useAuthStore from '../stores/useAuthStore'

const ROLES = [
  {
    value: 'user',
    label: 'Surfista',
    description: 'Monitoriza as tuas sessões e segurança no mar.',
    emoji: '🏄',
  },
  {
    value: 'lifeguard',
    label: 'Nadador Salvador',
    description: 'Supervisiona surfistas e recebe alertas em tempo real.',
    emoji: '🛟',
  },
]

function Register() {
  const navigate = useNavigate()
  const { register } = useAuthStore()
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '', confirmPassword: '' })
  const [role, setRole] = useState('user')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const set = (field) => (e) => setForm((prev) => ({ ...prev, [field]: e.target.value }))

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    if (form.password !== form.confirmPassword) {
      setError('As passwords não coincidem.')
      return
    }
    if (form.password.length < 6) {
      setError('A password deve ter pelo menos 6 caracteres.')
      return
    }
    setLoading(true)
    try {
      await register(form.name, form.email, form.password, form.phone || undefined, role)
      navigate('/dashboard')
    } catch (err) {
      setError(err.response?.data?.message || 'Erro ao criar conta. Tenta novamente.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen ocean-hero grain flex flex-col items-center justify-center p-4 py-10">
      {/* Voltar à landing */}
      <div className="relative z-10 w-full max-w-md mb-4 animate-heroRise">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-sm text-slate-400 hover:text-cyan-300 transition-colors"
        >
          <FiArrowLeft size={14} />
          Voltar à página inicial
        </Link>
      </div>

      <div className="relative z-10 w-full max-w-md animate-heroRise delay-1">
        <div className="bg-white rounded-3xl shadow-[0_24px_80px_-24px_rgba(0,180,216,0.35)] p-8 sm:p-10">

          {/* Logo */}
          <div className="text-center mb-6">
            <Link to="/" aria-label="TrackerFin — Início" className="inline-block mb-5">
              <img src="/logo-wordmark-dark.png" alt="TrackerFin" className="h-9 w-auto mx-auto" />
            </Link>
            <h1 className="font-display text-2xl font-bold text-gray-900">Criar conta</h1>
            <p className="text-gray-500 text-sm mt-1">Junta-te e surfa com segurança</p>
          </div>

          {/* Error */}
          {error && (
            <div className="mb-4 p-3 bg-red-50 border border-red-200 text-red-700 text-sm rounded-xl">
              {error}
            </div>
          )}

          {/* Role selector */}
          <div className="mb-5">
            <label className="block text-sm font-medium text-gray-700 mb-2">Qual é o teu papel?</label>
            <div className="grid grid-cols-2 gap-3">
              {ROLES.map(({ value, label, description, emoji }) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setRole(value)}
                  className={`p-3.5 rounded-2xl border-2 text-left transition-all ${
                    role === value
                      ? 'border-cyan-500 bg-cyan-50 shadow-[0_4px_16px_-6px_rgba(0,180,216,0.4)]'
                      : 'border-gray-200 hover:border-gray-300 bg-white'
                  }`}
                >
                  <div className="text-xl mb-1">{emoji}</div>
                  <div className={`text-sm font-semibold ${role === value ? 'text-cyan-700' : 'text-gray-800'}`}>
                    {label}
                  </div>
                  <div className="text-xs text-gray-500 mt-0.5 leading-snug">{description}</div>
                </button>
              ))}
            </div>
            {role === 'lifeguard' && (
              <p className="text-xs text-amber-600 mt-2">
                As contas de Nadador Salvador precisam de aprovação de um administrador antes de aceder aos dados dos surfistas.
              </p>
            )}
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-4">
            {[
              { key: 'name', label: 'Nome completo', icon: FiUser, type: 'text', placeholder: 'Miguel Silva', required: true },
              { key: 'email', label: 'Email', icon: FiMail, type: 'email', placeholder: 'email@exemplo.com', required: true },
              { key: 'phone', label: 'Telefone (opcional)', icon: FiPhone, type: 'tel', placeholder: '+351 912 345 678', required: false },
              { key: 'password', label: 'Password', icon: FiLock, type: 'password', placeholder: '••••••••', required: true },
              { key: 'confirmPassword', label: 'Confirmar password', icon: FiLock, type: 'password', placeholder: '••••••••', required: true },
            ].map(({ key, label, icon: Icon, type, placeholder, required }) => (
              <div key={key}>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">{label}</label>
                <div className="relative">
                  <Icon className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
                  <input
                    type={type}
                    value={form[key]}
                    onChange={set(key)}
                    placeholder={placeholder}
                    required={required}
                    className="w-full pl-10 pr-4 py-2.5 border border-gray-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-cyan-500 focus:border-transparent transition-shadow"
                  />
                </div>
              </div>
            ))}

            <button
              type="submit"
              disabled={loading}
              className="group w-full flex items-center justify-center gap-2 py-3 mt-1 bg-cyan-500 text-white rounded-full font-semibold text-sm hover:bg-cyan-400 hover:shadow-[0_8px_24px_-8px_rgba(0,180,216,0.6)] disabled:opacity-50 disabled:cursor-not-allowed transition-all"
            >
              {loading ? 'A criar conta...' : 'Registar'}
              {!loading && <FiArrowRight size={16} className="transition-transform group-hover:translate-x-1" />}
            </button>
          </form>

          {/* Login link */}
          <p className="text-center text-sm text-gray-500 mt-5">
            Já tens conta?{' '}
            <Link to="/login" className="text-cyan-500 font-medium hover:text-cyan-600 transition-colors">
              Entrar
            </Link>
          </p>
        </div>
      </div>
    </div>
  )
}

export default Register
