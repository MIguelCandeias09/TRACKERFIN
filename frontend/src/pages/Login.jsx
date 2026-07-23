import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { FiMail, FiLock, FiArrowRight, FiArrowLeft } from 'react-icons/fi'
import useAuthStore from '../stores/useAuthStore'

function Login() {
  const navigate = useNavigate()
  const { login } = useAuthStore()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      await login(email, password)
      navigate('/dashboard')
    } catch (err) {
      setError(err.response?.data?.message || 'Email ou password incorretos.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen ocean-hero grain flex flex-col items-center justify-center p-4">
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
          <div className="text-center mb-8">
            <Link to="/" aria-label="TrackerFin — Início" className="inline-block mb-5">
              <img src="/logo-wordmark-dark.png" alt="TrackerFin" className="h-9 w-auto mx-auto" />
            </Link>
            <h1 className="font-display text-2xl font-bold text-gray-900">Bem-vindo de volta</h1>
            <p className="text-gray-500 text-sm mt-1">Entra na tua conta para continuar</p>
          </div>

          {/* Error */}
          {error && (
            <div className="mb-4 p-3 bg-red-50 border border-red-200 text-red-700 text-sm rounded-xl">
              {error}
            </div>
          )}

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">Email</label>
              <div className="relative">
                <FiMail className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="email@exemplo.com"
                  required
                  className="w-full pl-10 pr-4 py-2.5 border border-gray-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-cyan-500 focus:border-transparent transition-shadow"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">Password</label>
              <div className="relative">
                <FiLock className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  required
                  className="w-full pl-10 pr-4 py-2.5 border border-gray-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-cyan-500 focus:border-transparent transition-shadow"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="group w-full flex items-center justify-center gap-2 py-3 bg-cyan-500 text-white rounded-full font-semibold text-sm hover:bg-cyan-400 hover:shadow-[0_8px_24px_-8px_rgba(0,180,216,0.6)] disabled:opacity-50 disabled:cursor-not-allowed transition-all"
            >
              {loading ? 'A entrar...' : 'Entrar'}
              {!loading && <FiArrowRight size={16} className="transition-transform group-hover:translate-x-1" />}
            </button>
          </form>

          {/* Divider */}
          <div className="relative my-6">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-gray-200" />
            </div>
            <div className="relative flex justify-center text-xs">
              <span className="px-2 bg-white text-gray-400">Novo no TrackerFin?</span>
            </div>
          </div>

          {/* Register link */}
          <Link
            to="/register"
            className="block w-full text-center py-2.5 border border-gray-300 text-gray-700 rounded-full font-medium text-sm hover:border-cyan-400 hover:text-cyan-600 transition-colors"
          >
            Criar Conta
          </Link>
        </div>
      </div>
    </div>
  )
}

export default Login
