import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { FiUser, FiMail, FiPhone, FiLock, FiArrowRight } from 'react-icons/fi'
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
    description: 'Supervisiona surfistas e gere zonas seguras.',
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
    <div className="min-h-screen hero-gradient flex items-center justify-center p-4">
      {/* Background atmosphere */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-24 -right-24 w-[500px] h-[500px] bg-cyan-500 rounded-full mix-blend-multiply filter blur-[120px] opacity-15" />
        <div className="absolute -bottom-32 -left-32 w-[400px] h-[400px] bg-cyan-400 rounded-full mix-blend-multiply filter blur-[100px] opacity-10" />
      </div>

      <div className="relative w-full max-w-md">
        <div className="bg-white rounded-2xl shadow-2xl p-8">

          {/* Logo */}
          <div className="text-center mb-6">
            <div className="w-16 h-16 bg-[#0a1628] rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-md">
              <img src="/logo.png" alt="TrackerFin" className="w-10 h-10 object-contain logo-white" />
            </div>
            <h1 className="text-2xl font-bold text-gray-900">Criar conta</h1>
            <p className="text-gray-500 text-sm mt-1">Junta-te ao TrackerFin e surfa com segurança</p>
          </div>

          {/* Error */}
          {error && (
            <div className="mb-4 p-3 bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg">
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
                  className={`p-3.5 rounded-xl border-2 text-left transition-all ${
                    role === value
                      ? 'border-cyan-500 bg-cyan-50'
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
                    className="w-full pl-10 pr-4 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-cyan-500 focus:border-transparent"
                  />
                </div>
              </div>
            ))}

            <button
              type="submit"
              disabled={loading}
              className="w-full flex items-center justify-center gap-2 py-2.5 mt-1 bg-cyan-500 text-white rounded-lg font-semibold text-sm hover:bg-cyan-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              {loading ? 'A criar conta...' : 'Registar'}
              {!loading && <FiArrowRight size={16} />}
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
