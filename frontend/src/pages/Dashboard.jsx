import { useState, useEffect } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { FiPlay, FiSquare, FiActivity, FiNavigation, FiZap, FiClock, FiChevronRight, FiCrosshair, FiWind, FiDroplet, FiThermometer, FiRefreshCw, FiUsers, FiShield, FiAlertTriangle, FiSettings } from 'react-icons/fi'
import useAuthStore from '../stores/useAuthStore'
import useSessionStore from '../stores/useSessionStore'
import useSocketStore from '../stores/useSocketStore'
import sessionService from '../services/sessionService'
import finService from '../services/finService'
import zoneService from '../services/zoneService'
import { Modal } from '../components/common/SharedComponents'
import { ErrorBanner } from '../components/ui'
import LiveTrackingMiniMap from '../components/features/Maps/LiveTrackingMiniMap'
import useCountUp from '../hooks/useCountUp'
import { formatSpeed } from '../utils/formatters'
import api from '../services/api'
import { format } from 'date-fns'
import { pt } from 'date-fns/locale'

// "a, b e c" — enumeração legível em português
const joinPt = (items) =>
  items.length <= 1 ? (items[0] ?? '') : `${items.slice(0, -1).join(', ')} e ${items[items.length - 1]}`

// Valor numérico animado (conta de 0 até ao valor final ao montar)
function CountUpValue({ value, decimals = 0, suffix = '' }) {
  const display = useCountUp(value, {
    duration: 800,
    format: (v) => `${v.toFixed(decimals)}${suffix}`,
  })
  return <>{display}</>
}

// ---------------------------------------------------------------------------
// Shared IPMA weather query (Costa da Caparica — Lisboa costa + Almada)
// ---------------------------------------------------------------------------
const WIND_CLASS_LABEL = { 1: 'Fraco', 2: 'Moderado', 3: 'Forte', 4: 'Muito Forte' }
// Pontos médios das classes IPMA: <15, 15–35, 35–55, >55 km/h
const WIND_CLASS_KMH   = { 1: 8, 2: 25, 3: 45, 4: 65 }

// Data de hoje no fuso de Lisboa (formato YYYY-MM-DD, igual ao forecastDate do IPMA)
const lisbonToday = () =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Lisbon' }).format(new Date())

const IPMA_WEATHER_QUERY = {
  queryKey: ['weather-caparica'],
  staleTime: 10 * 60 * 1000,
  queryFn: async () => {
    const todayStr = lisbonToday()
    const [seaDay0, cityData] = await Promise.all([
      fetch('https://api.ipma.pt/open-data/forecast/oceanography/daily/hp-daily-sea-forecast-day0.json').then(r => r.json()),
      fetch('https://api.ipma.pt/open-data/forecast/meteorology/cities/daily/1110600.json').then(r => r.json()),
    ])

    // Durante a madrugada o ficheiro day0 ainda é o dia anterior (o IPMA só o
    // atualiza de manhã) — nesse caso o dia de hoje está no ficheiro day1
    let seaData = seaDay0
    if (seaDay0.forecastDate !== todayStr) {
      try {
        const seaDay1 = await fetch('https://api.ipma.pt/open-data/forecast/oceanography/daily/hp-daily-sea-forecast-day1.json').then(r => r.json())
        if (seaDay1.forecastDate === todayStr) seaData = seaDay1
      } catch { /* mantém day0 como fallback */ }
    }

    // Lisboa, costa (globalIdLocal 1111026) — ponto de previsão ao largo da Costa da Caparica
    const sea   = seaData.data?.find(d => d.globalIdLocal === 1111026)
    // Selecionar o dia certo pela data em vez de assumir que data[0] é hoje
    const today = cityData.data?.find(d => d.forecastDate === todayStr) ?? cityData.data?.[0]
    return {
      tMin:           today ? parseFloat(today.tMin) : null,
      tMax:           today ? parseFloat(today.tMax) : null,
      windSpeedLabel: WIND_CLASS_LABEL[today?.classWindSpeed] ?? null,
      windSpeedKmh:   WIND_CLASS_KMH[today?.classWindSpeed]   ?? null,
      windDir:        today?.predWindDir ?? null,
      waveMin:        sea ? parseFloat(sea.waveHighMin) : null,
      waveMax:        sea ? parseFloat(sea.waveHighMax) : null,
      totalSea:       sea ? (parseFloat(sea.totalSeaMin) + parseFloat(sea.totalSeaMax)) / 2 : null,
      sst:            sea ? (parseFloat(sea.sstMin) + parseFloat(sea.sstMax)) / 2 : null,
      waveDir:        sea?.predWaveDir   ?? null,
    }
  },
}

// ---------------------------------------------------------------------------
// Admin-specific dashboard overview
// ---------------------------------------------------------------------------
function AdminDashboardOverview() {
  const { data: stats, isLoading } = useQuery({
    queryKey: ['admin-stats'],
    queryFn: async () => {
      const res = await api.get('/admin/stats')
      return res.data.data
    },
    refetchInterval: 30_000,
  })

  const { data: weather, isLoading: weatherLoading } = useQuery(IPMA_WEATHER_QUERY)

  const statCards = [
    { label: 'Sessões ativas agora', value: stats?.activeSessions ?? '—', icon: FiActivity, color: 'text-cyan-500', bg: 'bg-cyan-50', pulse: true },
    { label: 'Sessões hoje', value: stats?.sessionsToday ?? '—', icon: FiClock, color: 'text-emerald-500', bg: 'bg-emerald-50' },
    { label: 'Utilizadores ativos', value: stats?.totalUsers ?? '—', icon: FiUsers, color: 'text-violet-500', bg: 'bg-violet-50' },
    { label: 'Quilhas registadas', value: stats?.totalFins ?? '—', icon: FiCrosshair, color: 'text-amber-500', bg: 'bg-amber-50' },
    { label: 'Alertas hoje', value: stats?.alertsToday ?? '—', icon: FiAlertTriangle, color: 'text-red-500', bg: 'bg-red-50' },
  ]

  return (
    <div className="animate-fadeInUp">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">
            Painel Global
          </h1>
          <p className="text-gray-500 text-sm mt-0.5">Visão geral do sistema TrackerFin em tempo real</p>
        </div>
        <div className="flex items-center gap-2">
          <span className="flex items-center gap-1.5 px-3 py-1.5 bg-violet-50 border border-violet-200 text-violet-700 text-xs font-semibold rounded-lg">
            <FiShield size={13} />
            Administrador
          </span>
          <Link
            to="/admin"
            className="flex items-center gap-1.5 px-3 py-1.5 bg-gray-900 text-white text-xs font-semibold rounded-lg hover:bg-gray-700 transition-colors"
          >
            <FiSettings size={13} />
            Painel Admin
          </Link>
        </div>
      </div>

      {/* Global Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4 mb-6">
        {statCards.map(({ label, value, icon: Icon, color, bg, pulse }, i) => (
          <div key={label} className={`bg-white rounded-xl border border-gray-100 p-4 hover-lift animate-fadeInUp stagger-${i + 1}`}>
            <div className="flex items-center gap-2 mb-2">
              <div className={`w-8 h-8 ${bg} rounded-lg flex items-center justify-center relative`}>
                <Icon size={16} className={color} />
                {pulse && value > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 w-2 h-2 bg-cyan-500 rounded-full animate-pulse" />
                )}
              </div>
            </div>
            {isLoading ? (
              <div className="h-7 bg-gray-100 rounded animate-pulse mb-1" />
            ) : (
              <p className="text-2xl font-bold text-gray-900">{value}</p>
            )}
            <p className="text-xs text-gray-500 mt-0.5">{label}</p>
          </div>
        ))}
      </div>

      {/* Weather Card */}
      <div className="bg-white rounded-xl border border-gray-100 p-4 mb-6">
        <div className="flex items-center justify-between mb-3">
          <div>
            <h2 className="text-sm font-semibold text-gray-900">Condições do Mar</h2>
            <p className="text-xs text-gray-400 mt-0.5">Costa da Caparica · agora</p>
          </div>
          {weatherLoading && <FiRefreshCw size={13} className="text-gray-300 animate-spin" />}
        </div>
        {weatherLoading ? (
          <div className="flex gap-4">{[1,2,3].map(i => <div key={i} className="flex-1 h-14 bg-gray-100 rounded-lg animate-pulse" />)}</div>
        ) : weather ? (
          <div className="grid grid-cols-3 gap-3">
            <div className="flex items-center gap-2.5 bg-orange-50 rounded-lg px-3 py-2.5">
              <FiThermometer size={18} className="text-orange-400 flex-shrink-0" />
              <div>
                <p className="text-lg font-bold text-gray-900 leading-none">{weather.tMax != null ? `${Math.round(weather.tMax)}°C` : '—'}</p>
                <p className="text-xs text-gray-400 mt-0.5">
                  Temp. ar{weather.sst != null ? ` · Água ${weather.sst.toFixed(1)}°C` : ''}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2.5 bg-sky-50 rounded-lg px-3 py-2.5">
              <FiWind size={18} className="text-sky-400 flex-shrink-0" />
              <div>
                <p className="text-lg font-bold text-gray-900 leading-none">{weather.windSpeedLabel ?? '—'}</p>
                <p className="text-xs text-gray-400 mt-0.5">Vento {weather.windDir ?? ''}</p>
              </div>
            </div>
            <div className="flex items-center gap-2.5 bg-cyan-50 rounded-lg px-3 py-2.5">
              <FiDroplet size={18} className="text-cyan-500 flex-shrink-0" />
              <div>
                <p className="text-lg font-bold text-gray-900 leading-none">
                  {weather.waveMin != null ? `${weather.waveMin}–${weather.waveMax}m` : '—'}
                </p>
                <p className="text-xs text-gray-400 mt-0.5">
                  Ondas{weather.waveDir ? ` · ${weather.waveDir}` : ''}{weather.totalSea != null ? ` · total ${weather.totalSea.toFixed(1)}m` : ''}
                </p>
              </div>
            </div>
          </div>
        ) : (
          <p className="text-xs text-gray-400">Não foi possível carregar as condições.</p>
        )}
      </div>

      {/* Quick access */}
      <div className="bg-white rounded-xl border border-gray-100 p-4">
        <h2 className="text-sm font-semibold text-gray-900 mb-3">Acesso Rápido</h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { to: '/admin', label: 'Utilizadores', icon: FiUsers, color: 'text-violet-500', bg: 'bg-violet-50' },
            { to: '/admin', label: 'Quilhas', icon: FiCrosshair, color: 'text-amber-500', bg: 'bg-amber-50' },
            { to: '/admin', label: 'SafeZones', icon: FiNavigation, color: 'text-cyan-500', bg: 'bg-cyan-50' },
            { to: '/admin', label: 'Alertas', icon: FiAlertTriangle, color: 'text-red-500', bg: 'bg-red-50' },
          ].map(({ to, label, icon: Icon, color, bg }) => (
            <Link
              key={label}
              to={to}
              className="flex flex-col items-center gap-2 p-3 rounded-xl border border-gray-100 hover:border-gray-200 hover:shadow-sm transition-all text-center"
            >
              <div className={`w-9 h-9 ${bg} rounded-lg flex items-center justify-center`}>
                <Icon size={18} className={color} />
              </div>
              <span className="text-xs font-medium text-gray-700">{label}</span>
            </Link>
          ))}
        </div>
      </div>
    </div>
  )
}

function Dashboard() {
  const { user } = useAuthStore()

  // Admin and lifeguard see completely different overviews
  if (user?.role === 'admin') return <AdminDashboardOverview user={user} />
  if (user?.role === 'lifeguard') {
    // Lifeguards por aprovar não têm acesso a dados de outros surfistas
    if (!user.isApproved) return <UserDashboard user={user} pendingLifeguard />
    // Aprovados têm o Posto de Vigilância numa rota dedicada
    return <Navigate to="/lifeguard" replace />
  }

  return <UserDashboard user={user} />
}

// Separado do Dashboard para não violar as Rules of Hooks
// (o early-return do admin não pode acontecer entre chamadas de hooks)
function UserDashboard({ user, pendingLifeguard = false }) {
  const queryClient = useQueryClient()
  const { activeSession, setActiveSession, clearActiveSession, livePosition, trailCoords } = useSessionStore()
  const lastTrackingUpdate = useSocketStore((s) => s.lastTrackingUpdate)
  const [startModal, setStartModal] = useState(false)
  const [selectedFin, setSelectedFin] = useState('')
  const [selectedZone, setSelectedZone] = useState('')

  // Recupera a sessão ativa do backend (sobrevive a um refresh da página).
  // Era um `useEffect` com `.catch(() => {})`: se esta chamada falhasse, uma
  // sessão a decorrer ficava simplesmente invisível, sem erro em lado nenhum.
  // Como useQuery, a falha é observável e tem retry.
  const {
    data: activeFromServer,
    isError: activeSessionError,
    refetch: refetchActiveSession,
  } = useQuery({
    queryKey: ['sessions', { status: 'active', limit: 1 }],
    queryFn: () => sessionService.getAll({ status: 'active', limit: 1 }),
    enabled: !activeSession,
  })

  useEffect(() => {
    if (activeSession) return
    const found = activeFromServer?.sessions?.[0]
    if (found) setActiveSession(found)
  }, [activeFromServer, activeSession, setActiveSession])

  const { data: fins = [], isError: finsError, refetch: refetchFins } = useQuery({
    queryKey: ['fins'],
    queryFn: finService.getMyFins,
  })

  const { data: zones = [], isError: zonesError, refetch: refetchZones } = useQuery({
    queryKey: ['zones'],
    queryFn: zoneService.getAll,
  })

  const { data: recentSessions, isError: sessionsError, refetch: refetchSessions } = useQuery({
    queryKey: ['sessions', { limit: 5 }],
    queryFn: () => sessionService.getAll({ limit: 5 }),
  })
  const sessions = recentSessions?.sessions ?? []

  // Um banner só, a dizer o que falhou, em vez de uma pilha de banners iguais.
  // Sem isto, uma API em baixo era indistinguível de uma conta vazia: a página
  // mostrava "Sem quilhas registadas" e "Ainda não tens sessões".
  const failedLoads = [
    sessionsError && { label: 'as tuas sessões', retry: refetchSessions },
    finsError && { label: 'as tuas quilhas', retry: refetchFins },
    zonesError && { label: 'as zonas', retry: refetchZones },
    activeSessionError && { label: 'a sessão ativa', retry: refetchActiveSession },
  ].filter(Boolean)

  const startMutation = useMutation({
    mutationFn: (data) => sessionService.create(data),
    onSuccess: (session) => {
      setActiveSession(session)
      setStartModal(false)
      queryClient.invalidateQueries({ queryKey: ['sessions'] })
    },
  })

  const endMutation = useMutation({
    mutationFn: (id) => sessionService.end(id),
    onSuccess: () => {
      clearActiveSession()
      queryClient.invalidateQueries({ queryKey: ['sessions'] })
    },
  })

  const handleStartSession = (e) => {
    e.preventDefault()
    if (!selectedFin) return
    startMutation.mutate({
      finId: parseInt(selectedFin),
      safeZoneId: selectedZone ? parseInt(selectedZone) : undefined,
    })
  }

  // Agregados calculados sobre as sessões recentes que esta página carrega —
  // NÃO sobre o histórico. Estavam rotulados como "Distância Total", o que era
  // falso para quem tem mais do que RECENT_LIMIT sessões. A contagem de sessões
  // é a única que pode ser real, porque o backend devolve o `total`.
  const totalSessions = recentSessions?.total ?? sessions.length
  const recentDistance = sessions.reduce((sum, s) => sum + (s.totalDistance || 0), 0)
  const recentMaxSpeed = sessions.reduce((max, s) => Math.max(max, s.maxSpeed || 0), 0)
  const recentWaves = sessions.reduce((sum, s) => sum + (s.wavesCaught || 0), 0)

  // Weather — IPMA · Costa da Caparica (Lisboa costa + Almada)
  const { data: weather, isLoading: weatherLoading } = useQuery(IPMA_WEATHER_QUERY)

  const stats = [
    { label: 'Sessões', value: totalSessions, decimals: 0, suffix: '', icon: FiActivity, color: 'text-cyan-500', bg: 'bg-cyan-50' },
    { label: `Distância · últimas ${sessions.length}`, value: recentDistance / 1000, decimals: 1, suffix: ' km', icon: FiNavigation, color: 'text-emerald-500', bg: 'bg-emerald-50' },
    { label: `Vel. máx · últimas ${sessions.length}`, value: recentMaxSpeed, decimals: 1, suffix: ' km/h', icon: FiZap, color: 'text-amber-500', bg: 'bg-amber-50' },
    { label: `Ondas · últimas ${sessions.length}`, value: recentWaves, decimals: 0, suffix: '', icon: FiCrosshair, color: 'text-violet-500', bg: 'bg-violet-50' },
  ]

  return (
    <>
    <div className="animate-fadeInUp">
      {/* Aviso: conta lifeguard à espera de aprovação */}
      {pendingLifeguard && (
        <div className="mb-6 flex items-start gap-3 p-4 bg-amber-50 border border-amber-200 rounded-xl">
          <FiShield size={16} className="text-amber-500 mt-0.5 flex-shrink-0" />
          <div>
            <p className="text-sm font-semibold text-amber-800">Conta de Nadador Salvador pendente</p>
            <p className="text-xs text-amber-700 mt-0.5">
              A tua conta aguarda aprovação de um administrador. Até lá tens acesso às funcionalidades de surfista.
            </p>
          </div>
        </div>
      )}

      {/* Welcome + Start Session */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">
            Olá, {user?.name?.split(' ')[0] || 'Surfista'}!
          </h1>
          <p className="text-gray-500 text-sm mt-0.5">Resumo das tuas sessões de surf</p>
        </div>

        {!activeSession ? (
          <button
            onClick={() => setStartModal(true)}
            className="flex items-center gap-2 px-5 py-2.5 bg-cyan-500 text-white rounded-lg text-sm font-semibold hover:bg-cyan-600 transition-colors shadow-sm"
          >
            <FiPlay size={16} />
            Iniciar Sessão
          </button>
        ) : (
          <button
            onClick={() => endMutation.mutate(activeSession.id)}
            disabled={endMutation.isPending}
            className="flex items-center gap-2 px-5 py-2.5 bg-red-500 text-white rounded-lg text-sm font-semibold hover:bg-red-600 disabled:opacity-50 transition-colors"
          >
            <FiSquare size={16} />
            {endMutation.isPending ? 'A terminar...' : 'Terminar Sessão'}
          </button>
        )}
      </div>

      {/* Falhas de carregamento (antes ficavam silenciosas e pareciam "sem dados") */}
      {failedLoads.length > 0 && (
        <ErrorBanner
          className="mb-6"
          message={`Não foi possível carregar ${joinPt(failedLoads.map((f) => f.label))}.`}
          onRetry={() => failedLoads.forEach((f) => f.retry())}
        />
      )}

      {/* Active Session Banner */}
      {activeSession && (
        <div className="mb-6 bg-cyan-50 border border-cyan-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center gap-3">
          <div className="flex items-center gap-3 flex-1">
            <div className="w-3 h-3 bg-cyan-500 rounded-full animate-pulse-dot" />
            <div>
              <p className="text-sm font-semibold text-cyan-800">Sessão em direto</p>
              <p className="text-xs text-cyan-600">
                Quilha: {activeSession.fin?.name || `#${activeSession.finId}`}
                {activeSession.safeZone && ` · Zona: ${activeSession.safeZone.name}`}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-4 text-xs">
            {livePosition && (
              <span className="text-cyan-700 font-mono">
                {livePosition.lat.toFixed(5)}, {livePosition.lng.toFixed(5)}
                {livePosition.speed != null && ` · ${formatSpeed(livePosition.speed)}`}
              </span>
            )}
            <div className="flex items-center gap-1 text-sm font-mono text-cyan-700">
              <FiClock size={14} />
              <span>A decorrer</span>
            </div>
          </div>
        </div>
      )}

      {/* Live Tracking Map (when session is active) */}
      {activeSession && livePosition && (
        <div className="mb-6">
          <LiveTrackingMiniMap
            latitude={livePosition.lat}
            longitude={livePosition.lng}
            speed={livePosition.speed}
            safeZone={activeSession.safeZone}
            trail={trailCoords}
            lastUpdateAt={lastTrackingUpdate}
            className="h-64"
          />
        </div>
      )}

      {/* Weather Card */}
      <div className="mb-6 bg-white rounded-xl border border-gray-100 p-4">
        <div className="flex items-center justify-between mb-3">
          <div>
            <h2 className="text-sm font-semibold text-gray-900">Condições do Mar</h2>
            <p className="text-xs text-gray-400 mt-0.5">Costa da Caparica · agora</p>
          </div>
          {weatherLoading && <FiRefreshCw size={13} className="text-gray-300 animate-spin" />}
        </div>

        {weatherLoading ? (
          <div className="flex gap-4">
            {[1,2,3].map(i => (
              <div key={i} className="flex-1 h-14 bg-gray-100 rounded-lg animate-pulse" />
            ))}
          </div>
        ) : weather ? (
          <div className="grid grid-cols-3 gap-3">
            {/* Temperature */}
            <div className="flex items-center gap-2.5 bg-orange-50 rounded-lg px-3 py-2.5">
              <FiThermometer size={18} className="text-orange-400 flex-shrink-0" />
              <div>
                <p className="text-lg font-bold text-gray-900 leading-none">
                  {weather.tMax != null ? `${Math.round(weather.tMax)}°C` : '—'}
                </p>
                <p className="text-xs text-gray-400 mt-0.5">
                  Temp. ar{weather.sst != null ? ` · Água ${weather.sst.toFixed(1)}°C` : ''}
                </p>
              </div>
            </div>

            {/* Wind */}
            <div className="flex items-center gap-2.5 bg-sky-50 rounded-lg px-3 py-2.5">
              <FiWind size={18} className="text-sky-400 flex-shrink-0" />
              <div>
                <p className="text-lg font-bold text-gray-900 leading-none">
                  {weather.windSpeedLabel ?? '—'}
                </p>
                <p className="text-xs text-gray-400 mt-0.5">Vento {weather.windDir ?? ''}</p>
              </div>
            </div>

            {/* Wave height */}
            <div className="flex items-center gap-2.5 bg-cyan-50 rounded-lg px-3 py-2.5">
              <FiDroplet size={18} className="text-cyan-500 flex-shrink-0" />
              <div>
                <p className="text-lg font-bold text-gray-900 leading-none">
                  {weather.waveMin != null ? `${weather.waveMin}–${weather.waveMax}m` : '—'}
                </p>
                <p className="text-xs text-gray-400 mt-0.5">
                  Ondas{weather.waveDir ? ` · ${weather.waveDir}` : ''}{weather.totalSea != null ? ` · total ${weather.totalSea.toFixed(1)}m` : ''}
                </p>
              </div>
            </div>
          </div>
        ) : (
          <p className="text-xs text-gray-400">Não foi possível carregar as condições.</p>
        )}
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        {stats.map(({ label, value, decimals, suffix, icon: Icon, color, bg }, i) => (
          <div key={label} className={`bg-white rounded-xl border border-gray-100 p-4 hover-lift animate-fadeInUp stagger-${i + 1}`}>
            <div className="flex items-center gap-3 mb-2">
              <div className={`w-9 h-9 ${bg} rounded-lg flex items-center justify-center`}>
                <Icon size={18} className={color} />
              </div>
            </div>
            <p className="text-2xl font-bold text-gray-900">
              <CountUpValue value={value} decimals={decimals} suffix={suffix} />
            </p>
            <p className="text-xs text-gray-500 mt-0.5">{label}</p>
          </div>
        ))}
      </div>

      {/* My Fins */}
      <div className="mb-6">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-lg font-bold text-gray-900">Minhas Quilhas</h2>
          <Link to="/fins" className="text-sm text-cyan-500 hover:text-cyan-600 font-medium flex items-center gap-1">
            Ver todas <FiChevronRight size={14} />
          </Link>
        </div>
        {fins.length === 0 ? (
          <div className="bg-white rounded-xl border border-gray-100 p-6 text-center">
            <p className="text-sm text-gray-500">Sem quilhas registadas.</p>
            <Link to="/fins" className="text-sm text-cyan-500 font-medium mt-1 inline-block">Registar quilha</Link>
          </div>
        ) : (
          <div className="flex gap-3 overflow-x-auto pb-1">
            {fins.map((fin) => (
              <div key={fin.id} className="flex-shrink-0 w-48 bg-white rounded-xl border border-gray-100 p-4">
                <p className="font-medium text-gray-900 text-sm truncate">{fin.name}</p>
                <p className="text-xs text-gray-400 font-mono mt-0.5">{fin.finUid}</p>
                <div className="flex items-center gap-1 mt-2">
                  <span className={`w-1.5 h-1.5 rounded-full ${fin.status === 'active' ? 'bg-emerald-400' : 'bg-gray-300'}`} />
                  <span className="text-xs text-gray-500 capitalize">{fin.status === 'active' ? 'Ativa' : 'Inativa'}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Recent Sessions */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-lg font-bold text-gray-900">Sessões Recentes</h2>
          <Link to="/sessions" className="text-sm text-cyan-500 hover:text-cyan-600 font-medium flex items-center gap-1">
            Ver todas <FiChevronRight size={14} />
          </Link>
        </div>
        {sessions.length === 0 ? (
          <div className="bg-white rounded-xl border border-gray-100 p-6 text-center">
            <p className="text-sm text-gray-500">Ainda não tens sessões registadas. Inicia a tua primeira sessão!</p>
          </div>
        ) : (
          <div className="bg-white rounded-xl border border-gray-100 overflow-hidden">
            <table className="w-full">
              <thead>
                <tr className="border-b border-gray-100">
                  <th className="text-left px-4 py-3 text-xs font-medium text-gray-500 uppercase">Data</th>
                  <th className="text-left px-4 py-3 text-xs font-medium text-gray-500 uppercase hidden sm:table-cell">Quilha</th>
                  <th className="text-left px-4 py-3 text-xs font-medium text-gray-500 uppercase">Distância</th>
                  <th className="text-left px-4 py-3 text-xs font-medium text-gray-500 uppercase hidden md:table-cell">Vel. Máx</th>
                  <th className="text-left px-4 py-3 text-xs font-medium text-gray-500 uppercase">Status</th>
                </tr>
              </thead>
              <tbody>
                {sessions.map((session) => (
                  <tr key={session.id} className="border-b border-gray-50 last:border-0 hover:bg-gray-50 transition-colors">
                    <td className="px-4 py-3">
                      <Link to={`/sessions/${session.id}`} className="text-sm font-medium text-gray-900 hover:text-cyan-500">
                        {session.startTime ? format(new Date(session.startTime), "dd MMM, HH:mm", { locale: pt }) : '—'}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-600 hidden sm:table-cell">
                      {session.fin?.name || '—'}
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-900 font-medium">
                      {session.totalDistance ? `${(session.totalDistance / 1000).toFixed(1)} km` : '—'}
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-600 hidden md:table-cell">
                      {session.maxSpeed ? formatSpeed(session.maxSpeed) : '—'}
                    </td>
                    <td className="px-4 py-3">
                      <span className={`inline-block px-2 py-0.5 text-xs font-medium rounded-full ${
                        session.status === 'active'
                          ? 'bg-cyan-50 text-cyan-700 border border-cyan-200'
                          : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      }`}>
                        {session.status === 'active' ? 'Ativa' : 'Concluída'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

    </div>

    {/* Start Session Modal (outside animated wrapper) */}
    <Modal isOpen={startModal} onClose={() => setStartModal(false)} title="Iniciar Sessão">
      <form onSubmit={handleStartSession} className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Seleciona uma quilha</label>
          <select
            value={selectedFin}
            onChange={(e) => setSelectedFin(e.target.value)}
            required
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-cyan-500"
          >
            <option value="">Escolher quilha...</option>
            {fins.map((fin) => (
              <option key={fin.id} value={fin.id}>
                {fin.name} ({fin.finUid})
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Zona de vigilância (opcional)</label>
          <select
            value={selectedZone}
            onChange={(e) => setSelectedZone(e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-cyan-500"
          >
            <option value="">Sem zona (livre)</option>
            {zones.map((zone) => (
              <option key={zone.id} value={zone.id}>{zone.name}</option>
            ))}
          </select>
          <p className="text-xs text-gray-400 mt-1">Recebes um alerta se entrares na zona de perigo selecionada.</p>
        </div>
        {fins.length === 0 && (
          <p className="text-sm text-amber-600">Precisas de registar uma quilha primeiro.</p>
        )}
        <button
          type="submit"
          disabled={startMutation.isPending || fins.length === 0}
          className="w-full py-2.5 bg-cyan-500 text-white rounded-lg text-sm font-semibold hover:bg-cyan-600 disabled:opacity-50 transition-colors"
        >
          {startMutation.isPending ? 'A iniciar...' : 'Iniciar'}
        </button>
        {startMutation.isError && (
          <p className="text-sm text-red-600">{startMutation.error?.response?.data?.message || 'Erro ao iniciar sessão.'}</p>
        )}
      </form>
    </Modal>
    </>
  )
}

export default Dashboard
