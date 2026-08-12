/**
 * TrackerFin — Simulação de Sessão de Surf
 *
 * Uso (a partir da raiz do repositório):
 *   node --env-file=.env scripts/simulate-session.js
 * ou, sem .env:
 *   M2M_API_KEY=... SIM_EMAIL=... SIM_PASSWORD=... node scripts/simulate-session.js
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

// Credenciais lidas do ambiente — nunca literais. As que aqui estavam eram
// segredos efetivos commitados: relatórios_análise/03-seguranca.md § F3.
const BASE      = process.env.API_URL || 'http://localhost:3000/api'
const M2M_KEY   = process.env.M2M_API_KEY
const EMAIL     = process.env.SIM_EMAIL
const PASSWORD  = process.env.SIM_PASSWORD
const INTERVAL  = 2000     // ms entre pontos GPS (cadência real do módulo GPS)
const ITERATIONS = 1       // número de sessões a simular

const emFalta = Object.entries({ M2M_API_KEY: M2M_KEY, SIM_EMAIL: EMAIL, SIM_PASSWORD: PASSWORD })
  .filter(([, v]) => !v)
  .map(([k]) => k)
if (emFalta.length > 0) {
  console.error(`\n✗ Variáveis de ambiente em falta: ${emFalta.join(', ')}`)
  console.error('  Define-as no .env da raiz (ver .env.example) ou passa-as na linha de comandos.\n')
  process.exit(1)
}

// Emula o ESP32: acumula BATCH_SIZE pontos (≈10s) e envia a lista de uma vez, de 10 em 10s.
// Cada ponto leva timestamp + velocidade; o batch leva a bateria atual da quilha.
const BATCH_SIZE    = 5
const BATTERY_START = 92    // % inicial (mete <16 para testares o alerta low_battery)
const BATTERY_DECAY = 0.5   // % perdido por batch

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
  // ── Entrada na água (junto ao pontão norte da CDS) ──
  [38.645200, -9.237800, 'Na praia, junto ao pontão'],
  [38.645050, -9.238100, 'A entrar na água'],
  [38.644850, -9.238500, 'Água pela cintura'],

  // ── Paddle out (a remar para o largo, canal junto ao pontão) ──
  [38.644600, -9.238950, 'Paddle out — no canal'],
  [38.644350, -9.239400, 'Paddle out — a passar rebentação'],
  [38.644100, -9.239900, 'Paddle out — quase no lineup'],

  // ── No lineup (à espera de ondas, entre pontões) ──
  [38.643850, -9.240400, 'No lineup — à espera'],
  [38.643700, -9.240700, 'A posicionar para a série'],

  // ── Onda #1 — direita curta no pontão ──
  [38.643850, -9.240200, '🌊 Onda #1 — take-off'],
  [38.644000, -9.239700, '🌊 Onda #1 — parede'],
  [38.644150, -9.239200, '🌊 Onda #1 — cutback'],
  [38.644300, -9.238800, '🌊 Onda #1 — saída'],

  // ── Volta ao lineup (a remar de novo) ──
  [38.644100, -9.239300, 'A remar de volta'],
  [38.643800, -9.239900, 'No canal, a subir'],
  [38.643500, -9.240500, 'De volta ao lineup'],

  // ── Deriva para sul (entre ondas, corrente lateral) ──
  [38.643200, -9.240800, 'A derivar para sul'],
  [38.642900, -9.241200, 'Mais ao largo'],
  [38.642600, -9.241700, 'Ponto mais ao largo'],

  // ── Onda #2 — esquerda longa (a melhor da sessão) ──
  [38.642800, -9.241100, '🌊 Onda #2 — drop!'],
  [38.643050, -9.240500, '🌊 Onda #2 — bottom turn'],
  [38.643300, -9.239800, '🌊 Onda #2 — na parede'],
  [38.643550, -9.239200, '🌊 Onda #2 — tubo!'],
  [38.643800, -9.238600, '🌊 Onda #2 — saída na espuma'],

  // ── Onda #3 — curta, perto da praia ──
  [38.643950, -9.238400, '🌊 Onda #3 — espuma até à praia'],
  [38.644100, -9.238100, '🌊 Onda #3 — fim'],

  // ── Regresso à praia ──
  [38.644300, -9.237900, 'A caminhar para a areia'],
  [38.644500, -9.237700, 'Na praia — sessão terminada'],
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

/** Distância em metros entre dois pontos GPS (Haversine). */
function haversine(lat1, lon1, lat2, lon2) {
  const R = 6371000
  const toRad = d => d * Math.PI / 180
  const dLat = toRad(lat2 - lat1)
  const dLon = toRad(lon2 - lon1)
  const a = Math.sin(dLat / 2) ** 2
          + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}

/**
 * Interpola pontos intermédios entre os waypoints do GPS_PATH para que a
 * distância entre pontos consecutivos não ultrapasse maxDist metros.
 * O label do waypoint original vai para o primeiro ponto do segmento.
 */
function interpolatePoints(path, maxDist = 10) {
  const result = []
  for (let i = 0; i < path.length; i++) {
    const [lat1, lon1, label = ''] = path[i]
    result.push([lat1, lon1, label])
    if (i === path.length - 1) break
    const [lat2, lon2] = path[i + 1]
    const dist = haversine(lat1, lon1, lat2, lon2)
    const steps = Math.floor(dist / maxDist)
    for (let s = 1; s < steps; s++) {
      const t = s / steps
      result.push([lat1 + t * (lat2 - lat1), lon1 + t * (lon2 - lon1), ''])
    }
  }
  return result
}

/** Velocidade (km/h) entre dois pontos, dado o intervalo em segundos. */
function speedKmh(lat1, lon1, lat2, lon2, dtSec) {
  if (!dtSec) return 0
  return (haversine(lat1, lon1, lat2, lon2) / dtSec) * 3.6
}

// Expande os waypoints em pontos com ~10 m de espaçamento (GPS realista a 2s)
const ROUTE = interpolatePoints(GPS_PATH, 10)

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

  head(`── GPS tracking em batch (${GPS_PATH.length} waypoints → ${ROUTE.length} pontos, ${BATCH_SIZE} pontos/${BATCH_SIZE * INTERVAL / 1000}s)`)
  sep()

  let alertCount = 0
  let battery = BATTERY_START
  let clockMs = Date.now()

  for (let i = 0; i < ROUTE.length; i += BATCH_SIZE) {
    const slice = ROUTE.slice(i, i + BATCH_SIZE)
    const points = slice.map(([lat, lon], j) => {
      const idx = i + j
      const prev = idx > 0 ? ROUTE[idx - 1] : null
      const speed = prev ? speedKmh(prev[0], prev[1], lat, lon, INTERVAL / 1000) : 0
      return {
        latitude: lat,
        longitude: lon,
        timestamp: new Date(clockMs + j * INTERVAL).toISOString(),
        speed: +speed.toFixed(2),
      }
    })
    clockMs += slice.length * INTERVAL
    battery = Math.max(0, +(battery - BATTERY_DECAY).toFixed(1))

    const r = await m2m({ finUid: fin.finUid, batteryLevel: Math.round(battery), points })

    if (r.success) {
      const violations = r.data?.violations || 0
      alertCount += violations
      slice.forEach(([, , label], j) => {
        if (label) info(`[${pad(i + j + 1, ROUTE.length)}/${ROUTE.length}] ${label}`)
      })
      const tag   = violations > 0 ? `\x1b[33m⚠\x1b[0m` : `\x1b[32m✓\x1b[0m`
      const extra = violations > 0 ? ` \x1b[33m→ 🚨 ${violations} alerta(s)\x1b[0m` : ''
      const bat   = r.data?.batteryAlert ? ` \x1b[31m🔋 bateria fraca!\x1b[0m` : ''
      console.log(`  ${tag} batch ${Math.floor(i / BATCH_SIZE) + 1} — ${r.data?.stored ?? slice.length} pontos · bateria ${Math.round(battery)}%${extra}${bat}`)
    } else {
      err(`batch @${i}: Erro M2M: ${r.message}`)
    }

    if (i + BATCH_SIZE < ROUTE.length) await sleep(BATCH_SIZE * INTERVAL)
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
  console.log(`  Configuração: ${GPS_PATH.length} waypoints → ${ROUTE.length} pontos · ${INTERVAL / 1000}s entre pontos · ${ITERATIONS} iteração(ões)\n`)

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
