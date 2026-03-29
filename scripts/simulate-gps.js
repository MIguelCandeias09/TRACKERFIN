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

const BASE     = 'http://localhost:3000/api'
const M2M_KEY  = 'dev_m2m_key_change_in_production'
const EMAIL    = 'candeias@teste.com'
const PASSWORD = '123456'
const INTERVAL = 2000   // ms entre pontos GPS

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
  console.log(`  ${new Date().toLocaleString('pt-PT')} · ${GPS_PATH.length} pontos · ${INTERVAL / 1000}s por ponto\n`)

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

  // 3. Send GPS points
  head('3. A enviar pontos GPS')
  sep()

  let alertCount = 0
  for (let i = 0; i < GPS_PATH.length; i++) {
    const [lat, lon, label = `${lat}, ${lon}`] = GPS_PATH[i]
    const r = await m2m({ finUid: fin.finUid, latitude: lat, longitude: lon })

    if (r.success) {
      const v = r.data?.violations || 0
      alertCount += v
      const icon  = v > 0 ? `\x1b[33m⚠\x1b[0m` : `\x1b[32m✓\x1b[0m`
      const extra = v > 0 ? `  \x1b[33m🚨 ${v} alerta(s)\x1b[0m` : ''
      console.log(`  ${icon} [${pad(i + 1, GPS_PATH.length)}/${GPS_PATH.length}] ${label}${extra}`)
    } else {
      err(`[${pad(i + 1, GPS_PATH.length)}] Erro: ${r.message}`)
    }

    if (i < GPS_PATH.length - 1) await sleep(INTERVAL)
  }

  head('4. Concluído')
  sep()
  ok(`${GPS_PATH.length} pontos GPS enviados · ${alertCount} alerta(s) disparado(s)`)
  console.log()
  warn('Termina a sessão no frontend quando quiseres ver as métricas finais.')
  info(`Sessão: \x1b[36mhttp://localhost:5173/sessions/${session.id}\x1b[0m`)
  console.log()
}

main().catch(e => {
  console.error('\nErro:', e.message)
  process.exit(1)
})
