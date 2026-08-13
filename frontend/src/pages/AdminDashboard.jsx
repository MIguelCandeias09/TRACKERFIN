import { useState, useRef, useEffect } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  FiMonitor, FiUsers, FiMapPin, FiServer, FiAlertOctagon,
  FiSearch, FiMoreVertical, FiShield, FiClock, FiUserX,
  FiActivity, FiAlertTriangle, FiCrosshair, FiBattery,
  FiNavigation, FiUserCheck,
} from 'react-icons/fi'
import api from '../services/api'
import { ErrorBanner, PageHeader, Badge } from '../components/ui'

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
const ROLE_LABEL = {
  user: 'Surfista',
  lifeguard: 'Nadador Salvador',
  admin: 'Administrador',
}

const ROLE_BADGE = {
  user: 'bg-cyan-50 text-cyan-700 border border-cyan-200',
  lifeguard: 'bg-emerald-50 text-emerald-700 border border-emerald-200',
  admin: 'bg-violet-50 text-violet-700 border border-violet-200',
}

const FIN_STATUS_BADGE = {
  active: 'bg-emerald-50 text-emerald-700 border border-emerald-200',
  inactive: 'bg-gray-100 text-gray-500 border border-gray-200',
  maintenance: 'bg-amber-50 text-amber-700 border border-amber-200',
}

const FIN_STATUS_LABEL = {
  active: 'Ativa',
  inactive: 'Inativa',
  maintenance: 'Manutenção',
}

// Compute rough polygon centroid from GeoJSON geometry
function polyCenter(geometry) {
  if (!geometry?.coordinates?.[0]) return null
  const ring = geometry.coordinates[0]
  const lon = ring.reduce((s, p) => s + p[0], 0) / ring.length
  const lat = ring.reduce((s, p) => s + p[1], 0) / ring.length
  return { lat: lat.toFixed(5), lon: lon.toFixed(5) }
}

// ---------------------------------------------------------------------------
// Tabs config
// ---------------------------------------------------------------------------
const TABS = [
  { id: 'operations', label: 'Operações',      icon: FiMonitor },
  { id: 'users',      label: 'Utilizadores',   icon: FiUsers },
  { id: 'fins',       label: 'Quilhas',         icon: FiCrosshair },
  { id: 'safezones',  label: 'SafeZones',       icon: FiMapPin },
  { id: 'infra',      label: 'Infraestrutura',  icon: FiServer },
  { id: 'alerts',     label: 'Alertas',         icon: FiAlertOctagon },
]

// ---------------------------------------------------------------------------
// Placeholder tab
// ---------------------------------------------------------------------------
function ComingSoon({ icon: Icon, label }) {
  return (
    <div className="flex flex-col items-center justify-center py-24 text-center">
      <div className="w-14 h-14 bg-gray-100 rounded-2xl flex items-center justify-center mb-4">
        <Icon size={24} className="text-gray-400" />
      </div>
      <p className="text-sm font-medium text-gray-700">{label}</p>
      <p className="text-xs text-gray-400 mt-1">Em desenvolvimento — disponível em breve</p>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Actions dropdown per user row
// ---------------------------------------------------------------------------
function ActionsDropdown({ user }) {
  const [open, setOpen] = useState(false)
  const ref = useRef(null)
  const queryClient = useQueryClient()

  const updateUser = useMutation({
    mutationFn: (data) => api.put(`/admin/users/${user.id}`, data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['admin-users'] }),
  })

  useEffect(() => {
    const handler = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false)
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [])

  const run = (payload) => {
    updateUser.mutate(payload)
    setOpen(false)
  }

  const pendingLifeguard = user.role === 'lifeguard' && !user.isApproved
  // O backend recusa alterar outro administrador (403) e só atribui
  // 'user'/'lifeguard'. Desativar aqui em vez de deixar clicar e falhar.
  const isOtherAdmin = user.role === 'admin'

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((o) => !o)}
        disabled={updateUser.isPending || isOtherAdmin}
        aria-label={`Ações para ${user.name}`}
        aria-haspopup="menu"
        aria-expanded={open}
        title={isOtherAdmin ? 'Contas de administrador não são geridas por aqui' : undefined}
        className="w-7 h-7 flex items-center justify-center rounded-md text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
      >
        <FiMoreVertical size={14} />
      </button>

      {/* Uma mutação falhada fechava o menu e não dizia nada — o admin ficava
          convencido de que tinha desativado a conta */}
      {updateUser.isError && (
        <div role="alert" className="absolute right-0 top-full mt-1 w-56 z-50 px-3 py-2 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700 shadow-lg">
          {updateUser.error?.response?.data?.message || 'Não foi possível aplicar a alteração.'}
          <button onClick={() => updateUser.reset()} className="ml-2 font-semibold underline">
            Fechar
          </button>
        </div>
      )}

      {open && (
        <div role="menu" className="absolute right-0 top-full mt-1 w-56 bg-white border border-gray-200 rounded-xl shadow-lg z-50 overflow-hidden">
          {/* Promoção de papel — desde a Vaga 2 o registo cria sempre 'user' e
              esta é a única forma de alguém passar a nadador-salvador. O
              endpoint aceitava-o desde então; faltava o controlo. */}
          {user.role === 'user' && (
            <>
              <button
                role="menuitem"
                onClick={() => run({ role: 'lifeguard' })}
                className="w-full flex items-center gap-2 px-3 py-2.5 text-xs text-cyan-700 hover:bg-cyan-50 transition-colors"
              >
                <FiShield size={13} />
                Promover a Nadador Salvador
              </button>
              <div className="border-t border-gray-100" />
            </>
          )}
          {user.role === 'lifeguard' && (
            <>
              <button
                role="menuitem"
                onClick={() => run({ role: 'user' })}
                className="w-full flex items-center gap-2 px-3 py-2.5 text-xs text-gray-600 hover:bg-gray-50 transition-colors"
              >
                <FiUsers size={13} />
                Despromover a Surfista
              </button>
              <div className="border-t border-gray-100" />
            </>
          )}
          {pendingLifeguard && (
            <>
              <button
                role="menuitem"
                onClick={() => run({ isApproved: true })}
                className="w-full flex items-center gap-2 px-3 py-2.5 text-xs text-emerald-600 hover:bg-emerald-50 transition-colors"
              >
                <FiUserCheck size={13} />
                Aprovar Nadador Salvador
              </button>
              <div className="border-t border-gray-100" />
            </>
          )}
          {user.role === 'lifeguard' && user.isApproved && (
            <>
              <button
                role="menuitem"
                onClick={() => run({ isApproved: false })}
                className="w-full flex items-center gap-2 px-3 py-2.5 text-xs text-amber-600 hover:bg-amber-50 transition-colors"
              >
                <FiShield size={13} />
                Revogar aprovação
              </button>
              <div className="border-t border-gray-100" />
            </>
          )}
          <button
            role="menuitem"
            onClick={() => run({ isActive: !user.isActive })}
            className={`w-full flex items-center gap-2 px-3 py-2.5 text-xs transition-colors ${
              user.isActive
                ? 'text-red-600 hover:bg-red-50'
                : 'text-emerald-600 hover:bg-emerald-50'
            }`}
          >
            <FiUserX size={13} />
            {user.isActive ? 'Desativar conta' : 'Ativar conta'}
          </button>
        </div>
      )}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Operações tab
// ---------------------------------------------------------------------------
function OperacoesTab() {
  const { data: stats, isLoading, isError, refetch } = useQuery({
    queryKey: ['admin-stats'],
    queryFn: async () => {
      const res = await api.get('/admin/stats')
      return res.data.data
    },
    refetchInterval: 30_000,
  })

  const cards = [
    { label: 'Sessões ativas agora', value: stats?.activeSessions, icon: FiActivity, color: 'text-cyan-500', bg: 'bg-cyan-50', pulse: true },
    { label: 'Sessões hoje', value: stats?.sessionsToday, icon: FiClock, color: 'text-emerald-500', bg: 'bg-emerald-50' },
    { label: 'Utilizadores ativos', value: stats?.totalUsers, icon: FiUsers, color: 'text-violet-500', bg: 'bg-violet-50' },
    { label: 'Quilhas registadas', value: stats?.totalFins, icon: FiCrosshair, color: 'text-amber-500', bg: 'bg-amber-50' },
    { label: 'Alertas hoje', value: stats?.alertsToday, icon: FiAlertTriangle, color: 'text-red-500', bg: 'bg-red-50' },
  ]

  return (
    <div>
      <p className="text-xs text-gray-400 mb-4">Atualização automática a cada 30 s</p>
      {isError && <ErrorBanner className="mb-4" message="Não foi possível carregar as estatísticas do sistema." onRetry={refetch} />}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4 mb-6">
        {cards.map(({ label, value, icon: Icon, color, bg, pulse }) => (
          <div key={label} className="bg-white rounded-xl border border-gray-100 p-4">
            <div className="flex items-center gap-2 mb-3">
              <div className={`w-8 h-8 ${bg} rounded-lg flex items-center justify-center relative`}>
                <Icon size={15} className={color} />
                {pulse && value > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 w-2 h-2 bg-cyan-500 rounded-full animate-pulse" />
                )}
              </div>
            </div>
            {isLoading ? (
              <div className="h-7 bg-gray-100 rounded animate-pulse mb-1" />
            ) : (
              <p className="text-2xl font-bold text-gray-900">{value ?? '—'}</p>
            )}
            <p className="text-xs text-gray-500 mt-0.5">{label}</p>
          </div>
        ))}
      </div>

      <div className="bg-white rounded-xl border border-gray-100 p-5">
        <h3 className="text-sm font-semibold text-gray-900 mb-1">Estado do sistema</h3>
        <p className="text-xs text-gray-400 mb-4">Componentes principais</p>
        <div className="space-y-3">
          {[
            { name: 'API Backend', status: 'online' },
            { name: 'Base de dados PostgreSQL', status: 'online' },
            { name: 'Socket.io (real-time)', status: 'online' },
            { name: 'Gateway LoRa', status: 'pending' },
          ].map(({ name, status }) => (
            <div key={name} className="flex items-center justify-between">
              <span className="text-sm text-gray-700">{name}</span>
              <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 text-xs font-medium rounded-full ${
                status === 'online'
                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                  : 'bg-amber-50 text-amber-700 border border-amber-200'
              }`}>
                <span className={`w-1.5 h-1.5 rounded-full ${status === 'online' ? 'bg-emerald-500' : 'bg-amber-400'}`} />
                {status === 'online' ? 'Online' : 'Pendente'}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Users tab
// ---------------------------------------------------------------------------
function UsersTab() {
  const [search, setSearch] = useState('')
  const [roleFilter, setRoleFilter] = useState('all')

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['admin-users'],
    queryFn: async () => {
      const res = await api.get('/admin/users')
      return res.data.data.users
    },
  })

  const users = data || []

  const filtered = users.filter((u) => {
    const matchesSearch =
      u.name.toLowerCase().includes(search.toLowerCase()) ||
      u.email.toLowerCase().includes(search.toLowerCase())
    const matchesRole = roleFilter === 'all' || u.role === roleFilter
    return matchesSearch && matchesRole
  })

  const filterBtns = [
    { key: 'all',       label: 'Todos' },
    { key: 'user',      label: 'Surfistas' },
    { key: 'lifeguard', label: 'Nadadores Salvadores' },
    { key: 'admin',     label: 'Admins' },
  ]

  return (
    <div>
      <div className="flex flex-col sm:flex-row gap-3 mb-5">
        <div className="relative flex-1">
          <FiSearch size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Pesquisar por nome ou email…"
            className="w-full pl-9 pr-4 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-cyan-500"
          />
        </div>
        <div className="flex gap-1.5 flex-wrap">
          {filterBtns.map(({ key, label }) => (
            <button
              key={key}
              onClick={() => setRoleFilter(key)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                roleFilter === key
                  ? 'bg-cyan-500 text-white'
                  : 'bg-white border border-gray-200 text-gray-600 hover:border-gray-300'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <p className="text-xs text-gray-400 mb-3">
        {filtered.length} {filtered.length === 1 ? 'utilizador' : 'utilizadores'}
      </p>

      {isError && <ErrorBanner className="mb-4" message="Não foi possível carregar os utilizadores." onRetry={refetch} />}

      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
        {isLoading ? (
          <div className="p-6 space-y-3">
            {[1,2,3,4].map(i => <div key={i} className="h-10 bg-gray-100 rounded-lg animate-pulse" />)}
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-10 text-center">
            <FiUsers size={24} className="text-gray-300 mx-auto mb-2" />
            <p className="text-sm text-gray-500">Nenhum utilizador encontrado.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-gray-100 bg-gray-50">
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Nome</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide hidden sm:table-cell">Email</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Role</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Estado</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide hidden md:table-cell">Membro desde</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody>
                {filtered.map((u) => (
                  <tr key={u.id} className="border-b border-gray-50 last:border-0 hover:bg-gray-50/60 transition-colors">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2.5">
                        <div className="w-7 h-7 rounded-full bg-gradient-to-br from-cyan-400 to-cyan-600 flex items-center justify-center text-white text-xs font-bold flex-shrink-0">
                          {u.name.split(' ').map((n) => n[0]).join('').toUpperCase().slice(0, 2)}
                        </div>
                        <span className="text-sm font-medium text-gray-900">{u.name}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-500 hidden sm:table-cell">{u.email}</td>
                    <td className="px-4 py-3">
                      <span className={`inline-block px-2 py-0.5 text-xs font-medium rounded-full ${ROLE_BADGE[u.role]}`}>
                        {ROLE_LABEL[u.role]}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 text-xs font-medium rounded-full ${
                          u.isActive
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-red-50 text-red-600 border border-red-200'
                        }`}>
                          <span className={`w-1.5 h-1.5 rounded-full ${u.isActive ? 'bg-emerald-500' : 'bg-red-400'}`} />
                          {u.isActive ? 'Ativo' : 'Inativo'}
                        </span>
                        {u.role === 'lifeguard' && !u.isApproved && (
                          <span className="inline-block px-2 py-0.5 text-xs font-medium rounded-full bg-amber-50 text-amber-700 border border-amber-200">
                            Pendente
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 hidden md:table-cell">
                      <span className="flex items-center gap-1.5 text-xs text-gray-400">
                        <FiClock size={11} />
                        {new Date(u.createdAt).toLocaleDateString('pt-PT', { day: '2-digit', month: 'short', year: 'numeric' })}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <ActionsDropdown user={u} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Fins tab
// ---------------------------------------------------------------------------
function FinsTab() {
  const [search, setSearch] = useState('')

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['admin-fins'],
    queryFn: async () => {
      const res = await api.get('/admin/fins')
      return res.data.data.fins
    },
  })

  const fins = data || []

  const filtered = fins.filter((f) => {
    const q = search.toLowerCase()
    return (
      f.finUid?.toLowerCase().includes(q) ||
      f.name?.toLowerCase().includes(q) ||
      f.user?.name?.toLowerCase().includes(q) ||
      f.user?.email?.toLowerCase().includes(q)
    )
  })

  return (
    <div>
      <div className="relative mb-5">
        <FiSearch size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Pesquisar por UID, nome ou utilizador…"
          className="w-full pl-9 pr-4 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-cyan-500"
        />
      </div>

      <p className="text-xs text-gray-400 mb-3">
        {filtered.length} {filtered.length === 1 ? 'quilha' : 'quilhas'}
      </p>

      {isError && <ErrorBanner className="mb-4" message="Não foi possível carregar as quilhas." onRetry={refetch} />}

      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
        {isLoading ? (
          <div className="p-6 space-y-3">
            {[1,2,3].map(i => <div key={i} className="h-10 bg-gray-100 rounded-lg animate-pulse" />)}
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-10 text-center">
            <FiCrosshair size={24} className="text-gray-300 mx-auto mb-2" />
            <p className="text-sm text-gray-500">Nenhuma quilha encontrada.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-gray-100 bg-gray-50">
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">ID</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">UID do Dispositivo</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Nome</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Utilizador</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Estado</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide hidden md:table-cell">Bateria</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide hidden lg:table-cell">Última vez visto</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((f) => (
                  <tr key={f.id} className="border-b border-gray-50 last:border-0 hover:bg-gray-50/60 transition-colors">
                    <td className="px-4 py-3 text-xs text-gray-400 font-mono">#{f.id}</td>
                    <td className="px-4 py-3">
                      <span className="font-mono text-xs bg-gray-100 text-gray-700 px-2 py-0.5 rounded">{f.finUid}</span>
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-700">{f.name || <span className="text-gray-400 italic">Sem nome</span>}</td>
                    <td className="px-4 py-3">
                      {f.user ? (
                        <div>
                          <p className="text-sm font-medium text-gray-900">{f.user.name}</p>
                          <p className="text-xs text-gray-400">{f.user.email}</p>
                        </div>
                      ) : (
                        <span className="text-xs text-gray-400 italic">Não emparelhada</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <span className={`inline-block px-2 py-0.5 text-xs font-medium rounded-full ${FIN_STATUS_BADGE[f.status]}`}>
                        {FIN_STATUS_LABEL[f.status]}
                      </span>
                    </td>
                    <td className="px-4 py-3 hidden md:table-cell">
                      {f.batteryLevel != null ? (
                        <span className={`flex items-center gap-1.5 text-xs font-medium ${
                          f.batteryLevel > 50 ? 'text-emerald-600' : f.batteryLevel > 20 ? 'text-amber-600' : 'text-red-600'
                        }`}>
                          <FiBattery size={13} />
                          {f.batteryLevel}%
                        </span>
                      ) : (
                        <span className="text-xs text-gray-400">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3 hidden lg:table-cell text-xs text-gray-400">
                      {f.lastSeenAt
                        ? new Date(f.lastSeenAt).toLocaleString('pt-PT', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })
                        : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// SafeZones tab
// ---------------------------------------------------------------------------
function SafeZonesTab() {
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['admin-zones'],
    queryFn: async () => {
      const res = await api.get('/admin/zones')
      return res.data.data.zones
    },
    refetchInterval: 30_000,
  })

  const zones = data || []

  return (
    <div>
      <p className="text-xs text-gray-400 mb-4">
        {zones.length} {zones.length === 1 ? 'zona registada' : 'zonas registadas'} · atualização automática a cada 30 s
      </p>

      {isError && <ErrorBanner className="mb-4" message="Não foi possível carregar as zonas." onRetry={refetch} />}

      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
        {isLoading ? (
          <div className="p-6 space-y-3">
            {[1,2,3].map(i => <div key={i} className="h-12 bg-gray-100 rounded-lg animate-pulse" />)}
          </div>
        ) : zones.length === 0 ? (
          <div className="p-10 text-center">
            <FiMapPin size={24} className="text-gray-300 mx-auto mb-2" />
            <p className="text-sm text-gray-500">Nenhuma zona registada.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-gray-100 bg-gray-50">
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Nome</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide hidden sm:table-cell">Coordenadas (centro)</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Sessões ativas</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Estado</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide hidden md:table-cell">Tipo</th>
                </tr>
              </thead>
              <tbody>
                {zones.map((z) => {
                  const center = polyCenter(z.geometry)
                  return (
                    <tr key={z.id} className="border-b border-gray-50 last:border-0 hover:bg-gray-50/60 transition-colors">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2.5">
                          <div className="w-7 h-7 rounded-lg bg-cyan-50 border border-cyan-100 flex items-center justify-center flex-shrink-0">
                            <FiMapPin size={13} className="text-cyan-500" />
                          </div>
                          <div>
                            <p className="text-sm font-medium text-gray-900">{z.name}</p>
                            {z.creatorName && <p className="text-xs text-gray-400">por {z.creatorName}</p>}
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 hidden sm:table-cell">
                        {center ? (
                          <span className="font-mono text-xs text-gray-600 flex items-center gap-1.5">
                            <FiNavigation size={11} className="text-gray-400" />
                            {center.lat}, {center.lon}
                          </span>
                        ) : (
                          <span className="text-xs text-gray-400">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        {z.activeSessionCount > 0 ? (
                          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 text-xs font-medium rounded-full bg-cyan-50 text-cyan-700 border border-cyan-200">
                            <span className="w-1.5 h-1.5 rounded-full bg-cyan-500 animate-pulse" />
                            {z.activeSessionCount} {z.activeSessionCount === 1 ? 'ativa' : 'ativas'}
                          </span>
                        ) : (
                          <span className="text-xs text-gray-400">Nenhuma</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 text-xs font-medium rounded-full ${
                          z.isActive
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-gray-100 text-gray-500 border border-gray-200'
                        }`}>
                          <span className={`w-1.5 h-1.5 rounded-full ${z.isActive ? 'bg-emerald-500' : 'bg-gray-400'}`} />
                          {z.isActive ? 'Ativa' : 'Inativa'}
                        </span>
                      </td>
                      <td className="px-4 py-3 hidden md:table-cell">
                        <span className={`inline-block px-2 py-0.5 text-xs font-medium rounded-full ${
                          z.userId == null
                            ? 'bg-violet-50 text-violet-700 border border-violet-200'
                            : 'bg-gray-100 text-gray-500 border border-gray-200'
                        }`}>
                          {z.userId == null ? 'Global' : 'Privada'}
                        </span>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------
function AdminDashboard() {
  const [activeTab, setActiveTab] = useState('operations')

  const renderContent = () => {
    switch (activeTab) {
      case 'operations': return <OperacoesTab />
      case 'users':      return <UsersTab />
      case 'fins':       return <FinsTab />
      case 'safezones':  return <SafeZonesTab />
      case 'infra':      return <ComingSoon icon={FiServer}        label="Monitorização de Infraestrutura LoRa" />
      case 'alerts':     return <ComingSoon icon={FiAlertOctagon}  label="Auditoria de Alertas" />
      default:           return null
    }
  }

  return (
    <div className="animate-fadeInUp">
      <PageHeader
        title="Administração"
        subtitle="Gestão e monitorização do sistema TrackerFin"
        badge={<Badge variant="violet" icon={FiShield}>Admin</Badge>}
      />

      {/* Tab bar */}
      <div className="flex gap-1 bg-gray-100 p-1 rounded-xl mb-6 overflow-x-auto">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            onClick={() => setActiveTab(id)}
            className={`flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium whitespace-nowrap transition-all flex-shrink-0 ${
              activeTab === id
                ? 'bg-white text-gray-900 shadow-sm'
                : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            <Icon size={14} />
            {label}
          </button>
        ))}
      </div>

      {/* Content */}
      {renderContent()}
    </div>
  )
}

export default AdminDashboard
