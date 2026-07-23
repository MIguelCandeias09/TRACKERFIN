import { useState } from 'react'
import { FiSave, FiLock, FiChevronDown, FiChevronUp, FiAlertTriangle } from 'react-icons/fi'
import useAuthStore from '../stores/useAuthStore'
import authService from '../services/authService'

function Profile() {
  const { user, updateProfile } = useAuthStore()

  // --- Main profile form ---
  const [form, setForm] = useState({
    name: user?.name || '',
    email: user?.email || '',
    phone: user?.phone || '',
  })
  const [saving, setSaving] = useState(false)
  const [success, setSuccess] = useState('')
  const [error, setError] = useState('')

  // --- Password section ---
  const [showPassword, setShowPassword] = useState(false)
  const [passwordForm, setPasswordForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' })
  const [passwordSaving, setPasswordSaving] = useState(false)
  const [passwordError, setPasswordError] = useState('')
  const [passwordSuccess, setPasswordSuccess] = useState('')

  // --- Emergency contacts form ---
  const [emergencyForm, setEmergencyForm] = useState({
    emergencyContactName: user?.emergencyContactName || '',
    emergencyContactPhone: user?.emergencyContactPhone || '',
    emergencyContactEmail: user?.emergencyContactEmail || '',
  })
  const [emergencySaving, setEmergencySaving] = useState(false)
  const [emergencySuccess, setEmergencySuccess] = useState('')
  const [emergencyError, setEmergencyError] = useState('')

  const set = (field) => (e) => setForm((prev) => ({ ...prev, [field]: e.target.value }))
  const setEmergency = (field) => (e) => setEmergencyForm((prev) => ({ ...prev, [field]: e.target.value }))

  const handleSaveProfile = async (e) => {
    e.preventDefault()
    setSaving(true)
    setError('')
    setSuccess('')
    try {
      await updateProfile({ name: form.name, phone: form.phone })
      setSuccess('Perfil atualizado com sucesso.')
      setTimeout(() => setSuccess(''), 3000)
    } catch (err) {
      setError(err.response?.data?.message || 'Erro ao guardar.')
    } finally {
      setSaving(false)
    }
  }

  const handleChangePassword = async (e) => {
    e.preventDefault()
    setPasswordError('')
    setPasswordSuccess('')
    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      setPasswordError('As passwords não coincidem.')
      return
    }
    if (passwordForm.newPassword.length < 6) {
      setPasswordError('A nova password deve ter pelo menos 6 caracteres.')
      return
    }
    setPasswordSaving(true)
    try {
      await authService.changePassword(passwordForm.currentPassword, passwordForm.newPassword)
      setPasswordSuccess('Password alterada com sucesso.')
      setPasswordForm({ currentPassword: '', newPassword: '', confirmPassword: '' })
      setTimeout(() => setPasswordSuccess(''), 3000)
    } catch (err) {
      setPasswordError(err.response?.data?.message || 'Erro ao alterar password.')
    } finally {
      setPasswordSaving(false)
    }
  }

  const handleSaveEmergency = async (e) => {
    e.preventDefault()
    setEmergencySaving(true)
    setEmergencyError('')
    setEmergencySuccess('')
    try {
      // Enviar string vazia (e não undefined) para permitir limpar o contacto
      await updateProfile({
        emergencyContactName: emergencyForm.emergencyContactName,
        emergencyContactPhone: emergencyForm.emergencyContactPhone,
        emergencyContactEmail: emergencyForm.emergencyContactEmail,
      })
      setEmergencySuccess('Contacto de emergência atualizado.')
      setTimeout(() => setEmergencySuccess(''), 3000)
    } catch (err) {
      setEmergencyError(err.response?.data?.message || 'Erro ao guardar.')
    } finally {
      setEmergencySaving(false)
    }
  }

  const initials = user?.name
    ? user.name.split(' ').map((n) => n[0]).join('').toUpperCase().slice(0, 2)
    : '?'

  const roleLabel = {
    user: 'Surfista',
    lifeguard: 'Nadador Salvador',
    admin: 'Administrador',
  }[user?.role] || 'Utilizador'

  return (
    <div className="max-w-3xl">
      <h1 className="text-2xl font-bold text-gray-900 mb-6">Perfil</h1>

      <div className="grid gap-6">
        {/* Profile card */}
        <div className="bg-white rounded-xl border border-gray-100 p-6">
          <div className="flex items-center gap-4 mb-6 pb-6 border-b border-gray-100">
            <div className="w-16 h-16 bg-gradient-to-br from-cyan-400 to-cyan-600 rounded-full flex items-center justify-center text-white font-bold text-xl">
              {initials}
            </div>
            <div>
              <h2 className="text-lg font-bold text-gray-900">{user?.name}</h2>
              <p className="text-sm text-gray-500">{user?.email}</p>
              <span className="inline-block mt-1 px-2 py-0.5 text-xs font-medium bg-cyan-50 text-cyan-700 border border-cyan-200 rounded-full">
                {roleLabel}
              </span>
            </div>
          </div>

          {success && (
            <div className="mb-4 p-3 bg-emerald-50 border border-emerald-200 text-emerald-700 text-sm rounded-lg">{success}</div>
          )}
          {error && (
            <div className="mb-4 p-3 bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg">{error}</div>
          )}

          <form onSubmit={handleSaveProfile} className="space-y-4">
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Nome</label>
                <input
                  value={form.name}
                  onChange={set('name')}
                  required
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-cyan-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
                <input
                  value={form.email}
                  disabled
                  className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm bg-gray-50 text-gray-500 cursor-not-allowed"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-sm font-medium text-gray-700 mb-1">Telefone</label>
                <input
                  value={form.phone}
                  onChange={set('phone')}
                  placeholder="+351 912 345 678"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-cyan-500"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={saving}
              className="flex items-center gap-2 px-5 py-2 bg-cyan-500 text-white rounded-lg text-sm font-semibold hover:bg-cyan-600 disabled:opacity-50 transition-colors"
            >
              <FiSave size={16} />
              {saving ? 'A guardar...' : 'Guardar'}
            </button>
          </form>
        </div>

        {/* Password section */}
        <div className="bg-white rounded-xl border border-gray-100 overflow-hidden">
          <button
            onClick={() => setShowPassword(!showPassword)}
            className="w-full flex items-center justify-between p-5 text-left hover:bg-gray-50 transition-colors"
          >
            <div className="flex items-center gap-2">
              <FiLock size={16} className="text-gray-500" />
              <span className="font-medium text-gray-900 text-sm">Alterar Password</span>
            </div>
            {showPassword ? <FiChevronUp size={16} className="text-gray-400" /> : <FiChevronDown size={16} className="text-gray-400" />}
          </button>

          {showPassword && (
            <div className="px-5 pb-5 border-t border-gray-100 pt-4">
              {passwordSuccess && (
                <div className="mb-4 p-3 bg-emerald-50 border border-emerald-200 text-emerald-700 text-sm rounded-lg">{passwordSuccess}</div>
              )}
              {passwordError && (
                <div className="mb-4 p-3 bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg">{passwordError}</div>
              )}
              <form onSubmit={handleChangePassword} className="space-y-3">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Password atual</label>
                  <input
                    type="password"
                    value={passwordForm.currentPassword}
                    onChange={(e) => setPasswordForm((f) => ({ ...f, currentPassword: e.target.value }))}
                    required
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-cyan-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Nova password</label>
                  <input
                    type="password"
                    value={passwordForm.newPassword}
                    onChange={(e) => setPasswordForm((f) => ({ ...f, newPassword: e.target.value }))}
                    required
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-cyan-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Confirmar nova password</label>
                  <input
                    type="password"
                    value={passwordForm.confirmPassword}
                    onChange={(e) => setPasswordForm((f) => ({ ...f, confirmPassword: e.target.value }))}
                    required
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-cyan-500"
                  />
                </div>
                <button
                  type="submit"
                  disabled={passwordSaving}
                  className="px-5 py-2 bg-gray-900 text-white rounded-lg text-sm font-semibold hover:bg-gray-800 disabled:opacity-50 transition-colors"
                >
                  {passwordSaving ? 'A alterar...' : 'Alterar Password'}
                </button>
              </form>
            </div>
          )}
        </div>

        {/* Emergency contacts card */}
        <div className="bg-white rounded-xl border border-gray-100 p-6">
          <div className="flex items-center gap-2 mb-1">
            <FiAlertTriangle size={16} className="text-amber-500" />
            <h3 className="font-semibold text-gray-900 text-sm">Contacto de Emergência</h3>
          </div>
          <p className="text-xs text-gray-400 mb-5">
            Em caso de alerta de zona de perigo, este contacto poderá ser notificado.
          </p>

          {emergencySuccess && (
            <div className="mb-4 p-3 bg-emerald-50 border border-emerald-200 text-emerald-700 text-sm rounded-lg">{emergencySuccess}</div>
          )}
          {emergencyError && (
            <div className="mb-4 p-3 bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg">{emergencyError}</div>
          )}

          <form onSubmit={handleSaveEmergency} className="space-y-4">
            <div className="grid sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-sm font-medium text-gray-700 mb-1">Nome</label>
                <input
                  value={emergencyForm.emergencyContactName}
                  onChange={setEmergency('emergencyContactName')}
                  placeholder="Nome do contacto"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-amber-400"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Telefone</label>
                <input
                  value={emergencyForm.emergencyContactPhone}
                  onChange={setEmergency('emergencyContactPhone')}
                  placeholder="+351 912 345 678"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-amber-400"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
                <input
                  type="email"
                  value={emergencyForm.emergencyContactEmail}
                  onChange={setEmergency('emergencyContactEmail')}
                  placeholder="email@exemplo.com"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-amber-400"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={emergencySaving}
              className="flex items-center gap-2 px-5 py-2 bg-amber-500 text-white rounded-lg text-sm font-semibold hover:bg-amber-600 disabled:opacity-50 transition-colors"
            >
              <FiSave size={16} />
              {emergencySaving ? 'A guardar...' : 'Guardar Contacto'}
            </button>
          </form>
        </div>
      </div>
    </div>
  )
}

export default Profile
