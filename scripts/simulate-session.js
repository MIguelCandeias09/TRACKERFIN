/**
 * TrackerFin — Simulação de Sessão de Surf
 *
 * Uso:  node scripts/simulate-session.js
 *
 * Configuração rápida (alterar as constantes abaixo):
 *   GPS_PATH   — coordenadas da sessão: [lat, lon, speed_kmh]
 *   INTERVAL   — milissegundos entre pontos GPS (default: 2000 = 2s)
 *   ITERATIONS — número de sessões a simular em sequência
 *
 * Como funciona:
 *   1. Login como o utilizador configurado
 *   2. Obtém quilha + zona segura automaticamente
 *   3. Para cada iteração: inicia sessão → envia GPS → termina sessão
 *   4. Imprime métricas, meteorologia IPMA e alertas de cada sessão
 */

// ============================================================
//  CONFIGURAÇÃO — edita aqui
// ============================================================

const BASE      = 'http://localhost:3000/api'
const M2M_KEY   = 'dev_m2m_key_change_in_production'
const EMAIL     = 'candeias@teste.com'
const PASSWORD  = '123456'
const INTERVAL  = 2000     // ms entre pontos GPS (2 segundos)
const ITERATIONS = 1       // número de sessões a simular

/**
 * Caminho GPS da simulação.
 * Formato por ponto: [latitude, longitude, label_opcional]
 * Velocidade calculada automaticamente pelo backend (distância / tempo).
 *
 * Safe zone "Costa da Caparica" cobre aprox:
 *   lat 38.633–38.651 | lon -9.237–-9.255 (polígono diagonal)
 *
 * Pontos dentro da zona: lat ~38.638–38.648, lon ~-9.240–-9.252
 * Pontos fora (largo):   lon < -9.256 ou lon > -9.237
 */
const GPS_PATH = [
  // [lat,      lon,      label]
  [38.6408, -9.2440,  'A remar (paddle out)'],
  [38.6400, -9.2465,  'Zona de espera (lineup)'],
  [38.6395, -9.2480,  'A aguardar onda'],
  [38.6398, -9.2458,  '🌊 Onda #1 — início'],
  [38.6405, -9.2430,  '🌊 Onda #1 — pico de velocidade'],
  [38.6412, -9.2400,  '🌊 Onda #1 — saída'],
  [38.6405, -9.2440,  'A remar de volta'],
  [38.6396, -9.2480,  'Lineup de novo'],
  [38.6385, -9.2530,  '⚠ A derivar para o largo'],
  [38.6374, -9.2570,  '🚨 FORA DA ZONA SEGURA'],
  [38.6368, -9.2590,  '🚨 Ainda fora da zona'],
  [38.6380, -9.2520,  'A regressar'],
  [38.6395, -9.2465,  'De volta ao lineup'],
  [38.6403, -9.2425,  '🌊 Onda #2 — saída para praia'],
]

// ============================================================
//  UTILITÁRIOS
// ============================================================

const sleep = ms => new Promise(r => setTimeout(r, ms))
const pad   = (n, total) => String(n).padStart(String(total).length, '0')

const ok   = msg => console.log(`  \x1b[32m✓\x1b[0m ${msg}`)
const warn = msg => console.log(`  \x1b[33m⚠\x1b[0m ${msg}`)
const err  = msg => console.log(`  \x1b[31m✗\x1b[0m ${msg}`)
const info = msg => console.log(`    ${msg}`)
const sep  = ()  => console.log(`  ${'─'.repeat(56)}`)
const head = msg => console.log(`\n\x1b[1m${msg}\x1b[0m`)

async function api(method, path, body, token) {
  const headers = { 'Content-Type': 'application/json' }
  if (token) headers['Authorization'] = `Bearer ${token}`
  const res  = await fetch(`${BASE}${path}`, {
    method, headers,
    body: body ? JSON.stringify(body) : undefined,
  })
  const json = await res.json()
  if (!json.success) throw new Error(json.message || `HTTP ${res.status}`)
  return json
}

async function m2m(body) {
  const res = await fetch(`${BASE}/m2m/tracking`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-api-key': M2M_KEY },
    body: JSON.stringify(body),
  })
  return res.json()
}

// ============================================================
//  SESSÃO INDIVIDUAL
// ============================================================

async function runSession(token, fin, zone, iteration, total) {
  const label = total > 1 ? ` (sessão ${iteration}/${total})` : ''

  head(`── Iniciar sessão${label}`)
  sep()

  // Start session
  let session
  try {
    const body = { finId: fin.id, latitude: GPS_PATH[0][0], longitude: GPS_PATH[0][1] }
    if (zone) body.safeZoneId = zone.id
    const r = await api('POST', '/sessions', body, token)
    session = r.data.session
    ok(`Sessão ID ${session.id} iniciada às ${new Date(session.startTime).toLocaleTimeString('pt-PT')}`)
    info(`Quilha: ${fin.name || fin.finUid} | Zona: ${zone?.name || '(sem zona)'}`)
  } catch (e) {
    err(`Erro ao iniciar sessão: ${e.message}`)
    return null
  }

  head(`── GPS tracking (${GPS_PATH.length} pontos, ${INTERVAL / 1000}s entre pontos)`)
  sep()

  let alertCount = 0
  for (let i = 0; i < GPS_PATH.length; i++) {
    const [lat, lon, label = ''] = GPS_PATH[i]
    const r = await m2m({ finUid: fin.finUid, latitude: lat, longitude: lon })

    if (r.success) {
      const violations = r.data?.violations || 0
      alertCount += violations
      const tag = violations > 0 ? `\x1b[33m⚠\x1b[0m` : `\x1b[32m✓\x1b[0m`
      const extra = violations > 0 ? ` \x1b[33m→ 🚨 ${violations} alerta(s)\x1b[0m` : ''
      console.log(`  ${tag} [${pad(i + 1, GPS_PATH.length)}/${GPS_PATH.length}] ${label || `${lat}, ${lon}`}${extra}`)
    } else {
      err(`[${pad(i + 1, GPS_PATH.length)}] Erro M2M: ${r.message}`)
    }

    if (i < GPS_PATH.length - 1) await sleep(INTERVAL)
  }

  info(`Alertas disparados nesta sessão: ${alertCount}`)

  head(`── Terminar sessão`)
  sep()

  try {
    await api('PUT', `/sessions/${session.id}/end`, {}, token)
    ok('Sessão terminada — a buscar meteorologia IPMA...')
    await sleep(2000)
  } catch (e) {
    err(`Erro ao terminar: ${e.message}`)
    return null
  }

  // Fetch results
  try {
    const r = await api('GET', `/sessions/${session.id}`, null, token)
    const s = r.data.session
    const dur = s.endTime
      ? Math.round((new Date(s.endTime) - new Date(s.startTime)) / 1000)
      : null

    head(`── Resultados da sessão ${session.id}`)
    sep()

    console.log(`  \x1b[1mMétricas:\x1b[0m`)
    info(`Duração:          ${dur != null ? `${Math.floor(dur / 60)}m ${dur % 60}s` : '—'}`)
    info(`Distância total:  ${s.totalDistance ? `${(s.totalDistance / 1000).toFixed(3)} km` : '—'}`)
    info(`Velocidade máx:   ${s.maxSpeed   ? `${s.maxSpeed.toFixed(1)} km/h`  : '—'}`)
    info(`Velocidade média: ${s.avgSpeed   ? `${s.avgSpeed.toFixed(1)} km/h`  : '—'}`)
    info(`Pontos GPS:       ${s.trackingPoints?.length ?? '?'}`)
    info(`Alertas:          ${s.alerts?.length ?? 0}`)

    const w = s
    if (w.weatherTemp != null || w.weatherWaveHeight != null) {
      console.log(`\n  \x1b[1mMeteorologia IPMA:\x1b[0m`)
      if (w.weatherTemp      != null) info(`Temp. ar:         ${w.weatherTemp.toFixed(1)}°C`)
      if (w.weatherWindSpeed != null) info(`Vento (aprox):    ${w.weatherWindSpeed} km/h`)
      if (w.weatherWaveHeight != null) info(`Ondas:            ${w.weatherWaveHeight.toFixed(2)} m`)
      if (w.weatherSwellHeight != null) info(`Mar total:        ${w.weatherSwellHeight.toFixed(2)} m`)
    } else {
      warn('Meteorologia não guardada (IPMA indisponível no momento)')
    }

    console.log(`\n  → Sessão no frontend: \x1b[36mhttp://localhost:5173/sessions/${session.id}\x1b[0m`)
    return s
  } catch (e) {
    err(`Erro ao obter resultados: ${e.message}`)
    return null
  }
}

// ============================================================
//  MAIN
// ============================================================

async function main() {
  console.log('\n\x1b[1m\x1b[36m  TrackerFin — Simulação de Sessão de Surf\x1b[0m')
  console.log(`  Costa da Caparica · ${new Date().toLocaleString('pt-PT')}`)
  console.log(`  Configuração: ${GPS_PATH.length} pontos GPS · ${INTERVAL / 1000}s entre pontos · ${ITERATIONS} iteração(ões)\n`)

  // ── Login ──────────────────────────────────────────────────
  head('1. Autenticação')
  sep()
  let token
  try {
    const r = await api('POST', '/auth/login', { email: EMAIL, password: PASSWORD })
    token = r.data.token
    ok(`${r.data.user.name} (${r.data.user.role})`)
  } catch (e) {
    err(`Login falhou: ${e.message}`)
    process.exit(1)
  }

  // ── Fin ────────────────────────────────────────────────────
  head('2. Quilha')
  sep()
  let fin
  try {
    const r = await api('GET', '/fins', null, token)
    const fins = r.data.fins
    if (!fins?.length) {
      err('Sem quilhas registadas. Cria uma no frontend primeiro.')
      process.exit(1)
    }
    fin = fins[0]
    ok(`"${fin.name || 'Sem nome'}"  UID: ${fin.finUid}  ID: ${fin.id}`)
  } catch (e) {
    err(`Erro ao obter quilhas: ${e.message}`)
    process.exit(1)
  }

  // ── Zone ───────────────────────────────────────────────────
  head('3. Zona Segura')
  sep()
  let zone
  try {
    const r = await api('GET', '/zones', null, token)
    zone = r.data.zones?.find(z => z.name.includes('Caparica')) || r.data.zones?.[0]
    if (zone) ok(`"${zone.name}"  ID: ${zone.id}`)
    else      warn('Sem zonas → sessão sem geofencing')
  } catch (e) {
    warn(`Sem zonas disponíveis: ${e.message}`)
  }

  // ── Sessions loop ──────────────────────────────────────────
  console.log()
  for (let i = 1; i <= ITERATIONS; i++) {
    await runSession(token, fin, zone, i, ITERATIONS)
    if (i < ITERATIONS) {
      console.log(`\n  Pausa de 3s antes da próxima iteração...`)
      await sleep(3000)
    }
  }

  console.log(`\n  \x1b[32m\x1b[1m✓ Simulação completa (${ITERATIONS} sessão(ões))\x1b[0m\n`)
}

main().catch(e => {
  console.error('\nErro inesperado:', e.message)
  process.exit(1)
})
