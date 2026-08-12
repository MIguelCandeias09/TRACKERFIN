/**
 * TrackerFin — Simulação de GPS em Tempo Real
 *
 * Uso:
 *   1. Abre o frontend (http://localhost:5173) e inicia uma sessão normalmente
 *   2. Corre este script:  node scripts/simulate-gps.js
 *   3. Observa o mapa ao vivo no dashboard atualizar em tempo real
 *   4. Para a sessão no frontend quando quiseres
 *
 * O script deteta automaticamente a sessão ativa do utilizador.
 */

// ============================================================
//  CONFIGURAÇÃO
// ============================================================

// Credenciais lidas do ambiente — nunca literais. As que aqui estavam
// (a M2M_API_KEY de dev e um email/password reais) eram segredos efetivos
// commitados: relatórios_análise/03-seguranca.md § F3.
//
// Uso (a partir da raiz do repositório):
//   node --env-file=.env scripts/simulate-gps.js
// ou, sem .env:
//   M2M_API_KEY=... SIM_EMAIL=... SIM_PASSWORD=... node scripts/simulate-gps.js
const BASE     = process.env.API_URL || 'http://localhost:3000/api'
const M2M_KEY  = process.env.M2M_API_KEY
const EMAIL    = process.env.SIM_EMAIL
const PASSWORD = process.env.SIM_PASSWORD
const INTERVAL = 2000   // ms entre pontos GPS (cadência real do módulo GPS)

const emFalta = Object.entries({ M2M_API_KEY: M2M_KEY, SIM_EMAIL: EMAIL, SIM_PASSWORD: PASSWORD })
  .filter(([, v]) => !v)
  .map(([k]) => k)
if (emFalta.length > 0) {
  console.error(`\n✗ Variáveis de ambiente em falta: ${emFalta.join(', ')}`)
  console.error('  Define-as no .env da raiz (ver .env.example) ou passa-as na linha de comandos.\n')
  process.exit(1)
}

// Emula o ESP32: acumula BATCH_SIZE pontos (BATCH_SIZE×INTERVAL ≈ 10s) e envia a lista
// de uma vez, de 10 em 10s. Cada ponto leva timestamp + velocidade; o batch leva a bateria.
const BATCH_SIZE     = 5
const BATTERY_START  = 95    // % inicial (mete <16 para testares o alerta low_battery)
const BATTERY_DECAY  = 0.5   // % perdido por batch

/**
 * Caminho GPS — Costa da Caparica (coordenadas reais)
 * Formato: [lat, lon, 'label']
 * Velocidade calculada automaticamente pelo backend (distância / tempo).
 *
 * Trajeto: entrada na água → paddle out → onda #1 → largo → onda #2 → praia
 * Ponto 4 convertido de DMS: 38°38'32.2"N 9°14'29.8"W → 38.642278, -9.241611
 */
const GPS_PATH = [
  // Entrada na água e paddle out
  [38.643032, -9.240054, 'A entrar na água'],
  [38.642855, -9.240351, 'A remar'],
  [38.642664, -9.240655, 'Paddle out'],
  [38.642278, -9.241611, 'A afastar da praia'],
  [38.642027, -9.242683, 'No lineup'],
  // Onda #1 (movimento de volta a este)
  [38.641935, -9.242104, '🌊 Onda #1 — início'],
  [38.642094, -9.241052, '🌊 Onda #1 — pico de velocidade'],
  // Volta ao largo
  [38.641918, -9.241396, 'De volta ao largo'],
  [38.641516, -9.242222, 'A remar de novo'],
  [38.641172, -9.243359, 'A derivar para o largo'],
  [38.640879, -9.244537, 'Cada vez mais afastado'],
  [38.640406, -9.245966, 'Ponto mais a oeste'],
  [38.639904, -9.247322, 'No lineup (largo)'],
  // Onda #2 — grande (salto de ~360m de volta à praia)
  [38.640311, -9.243168, '🌊 Onda #2 — início (grande)'],
  [38.640519, -9.241981, '🌊 Onda #2 — a surfar'],
  [38.641002, -9.240382, '🌊 Onda #2 — saída'],
  [38.641494, -9.238868, 'De regresso à praia'],
]

// ============================================================
//  UTILITÁRIOS
// ============================================================

const sleep = ms => new Promise(r => setTimeout(r, ms))
const pad   = (n, t) => String(n).padStart(String(t).length, '0')
const ok    = msg => console.log(`  \x1b[32m✓\x1b[0m ${msg}`)
const warn  = msg => console.log(`  \x1b[33m⚠\x1b[0m ${msg}`)
const err   = msg => console.log(`  \x1b[31m✗\x1b[0m ${msg}`)
const info  = msg => console.log(`    ${msg}`)
const sep   = ()  => console.log(`  ${'─'.repeat(56)}`)
const head  = msg => console.log(`\n\x1b[1m${msg}\x1b[0m`)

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
//  MAIN
// ============================================================

async function main() {
  console.log('\n\x1b[1m\x1b[36m  TrackerFin — GPS ao Vivo\x1b[0m')
  console.log(`  ${new Date().toLocaleString('pt-PT')} · ${GPS_PATH.length} waypoints → ${ROUTE.length} pontos · ${INTERVAL / 1000}s por ponto\n`)

  // 1. Login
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

  // 2. Find active session
  head('2. A procurar sessão ativa...')
  sep()
  let session, fin

  // Retry up to 30s waiting for the user to start a session in the frontend
  const deadline = Date.now() + 30_000
  while (Date.now() < deadline) {
    try {
      const r = await api('GET', '/sessions?status=active&limit=1', null, token)
      const sessions = r.data.sessions
      if (sessions?.length > 0) {
        session = sessions[0]
        break
      }
    } catch (_) {}
    process.stdout.write(`\r  \x1b[33m⏳\x1b[0m Sem sessão ativa. Inicia uma no frontend... (${Math.ceil((deadline - Date.now()) / 1000)}s)  `)
    await sleep(2000)
  }

  if (!session) {
    err('\nNenhuma sessão ativa encontrada após 30s. Inicia primeiro no frontend.')
    process.exit(1)
  }

  process.stdout.write('\r' + ' '.repeat(70) + '\r')

  // Get fin UID from session
  try {
    const r = await api('GET', '/fins', null, token)
    fin = r.data.fins?.find(f => f.id === session.finId)
    if (!fin) throw new Error('Quilha não encontrada')
  } catch (e) {
    err(`Erro ao obter quilha: ${e.message}`)
    process.exit(1)
  }

  ok(`Sessão ativa encontrada — ID: ${session.id}`)
  info(`Quilha: "${fin.name || fin.finUid}"  UID: ${fin.finUid}`)
  info(`Zona:   ${session.safeZone?.name || '(sem zona segura)'}`)
  info(`→ Abre o dashboard: \x1b[36mhttp://localhost:5173/dashboard\x1b[0m`)

  // 3. Send GPS points in batches (emula o ESP32: ~10s de pontos por envio LoRa)
  head(`3. A enviar pontos GPS em batch (${BATCH_SIZE} pontos / ${BATCH_SIZE * INTERVAL / 1000}s)`)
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
      const v = r.data?.violations || 0
      alertCount += v
      // Lista os waypoints com label deste batch
      slice.forEach(([, , label], j) => {
        if (label) info(`[${pad(i + j + 1, ROUTE.length)}/${ROUTE.length}] ${label}`)
      })
      const icon  = v > 0 ? `\x1b[33m⚠\x1b[0m` : `\x1b[32m✓\x1b[0m`
      const extra = v > 0 ? `  \x1b[33m🚨 ${v} alerta(s)\x1b[0m` : ''
      const bat   = r.data?.batteryAlert ? ` \x1b[31m🔋 bateria fraca!\x1b[0m` : ''
      console.log(`  ${icon} batch ${Math.floor(i / BATCH_SIZE) + 1} — ${r.data?.stored ?? slice.length} pontos · bateria ${Math.round(battery)}%${extra}${bat}`)
    } else {
      err(`batch @${i}: ${r.message}`)
    }

    if (i + BATCH_SIZE < ROUTE.length) await sleep(BATCH_SIZE * INTERVAL)
  }

  head('4. Concluído')
  sep()
  ok(`${ROUTE.length} pontos GPS enviados (${GPS_PATH.length} waypoints) · ${alertCount} alerta(s) disparado(s)`)
  console.log()
  warn('Termina a sessão no frontend quando quiseres ver as métricas finais.')
  info(`Sessão: \x1b[36mhttp://localhost:5173/sessions/${session.id}\x1b[0m`)
  console.log()
}

main().catch(e => {
  console.error('\nErro:', e.message)
  process.exit(1)
})
