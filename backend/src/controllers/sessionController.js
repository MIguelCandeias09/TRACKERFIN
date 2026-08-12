import { Session, Fin, TrackingPoint, SafeZone, Alert } from '../models/index.js'
import { calcularMetricasDaSessao } from '../utils/geofencing.js'

/** Índice único parcial que impõe "uma sessão ativa por quilha" (ver migration 20260813000000). */
const SESSAO_ATIVA_UQ = 'sessions_fin_id_ativa_uq'
const SESSAO_ATIVA_MSG = 'Já existe uma sessão ativa para esta quilha'

/**
 * Distingue a violação do índice da sessão ativa de qualquer outra violação de
 * unicidade. Sem esta distinção, um `SequelizeUniqueConstraintError` vindo de
 * outro sítio sairia como "já existe uma sessão ativa", que seria mentira.
 */
const eSessaoAtivaDuplicada = (error) =>
  error?.name === 'SequelizeUniqueConstraintError' &&
  (error.parent?.constraint === SESSAO_ATIVA_UQ ||
    error.errors?.some((e) => e.path === SESSAO_ATIVA_UQ))

export const startSession = async (req, res, next) => {
  try {
    const { finId, safeZoneId, latitude, longitude, notes } = req.validatedData

    // Verify fin belongs to user
    const fin = await Fin.findOne({
      where: { id: finId, userId: req.user.id },
    })
    if (!fin) {
      return res.status(404).json({ success: false, message: 'Quilha não encontrada ou não pertence ao utilizador' })
    }

    // Check for existing active session on this fin.
    // Isto é a via rápida e a que dá a mensagem útil no caso normal — mas NÃO é
    // o que garante a invariante. Entre esta leitura e o INSERT lá em baixo cabe
    // outro pedido inteiro; quem garante é o índice único parcial
    // `sessions_fin_id_ativa_uq` (migration 20260813000000), apanhado no catch.
    const activeSession = await Session.findOne({
      where: { finId, status: 'active' },
    })
    if (activeSession) {
      return res.status(409).json({ success: false, message: SESSAO_ATIVA_MSG })
    }

    // Verify safe zone if provided
    if (safeZoneId) {
      const zone = await SafeZone.findByPk(safeZoneId)
      if (!zone) {
        return res.status(404).json({ success: false, message: 'Zona segura não encontrada' })
      }
    }

    const startLocation = latitude && longitude
      ? { type: 'Point', coordinates: [longitude, latitude] }
      : null

    const session = await Session.create({
      userId: req.user.id,
      finId,
      safeZoneId: safeZoneId || null,
      startTime: new Date(),
      startLocation,
      notes,
    })

    // Notify via Socket.io
    const io = req.app.get('io')
    if (io) {
      io.to(`user:${req.user.id}`).emit('session:started', { sessionId: session.id })
    }

    res.status(201).json({ success: true, data: { session } })
  } catch (error) {
    // A corrida perdida: outro pedido criou a sessão ativa entre a verificação
    // acima e este INSERT. Não é um erro do servidor — é exatamente o mesmo
    // caso de negócio que a verificação apanha, só que detetado mais tarde, e
    // merece a mesma resposta. Sem isto sairia 500 (ou um 409 genérico do
    // errorHandler a falar de "campo duplicado", que não diz nada a ninguém).
    if (eSessaoAtivaDuplicada(error)) {
      return res.status(409).json({ success: false, message: SESSAO_ATIVA_MSG })
    }
    next(error)
  }
}

/** Campos de meteorologia a null — o que fica gravado quando o IPMA não responde. */
const SEM_METEOROLOGIA = {
  weatherTemp: null,
  weatherWindSpeed: null,
  weatherWindDir: null,
  weatherWaveHeight: null,
  weatherSwellHeight: null,
}

/**
 * Teto para as chamadas ao IPMA.
 *
 * Passou a existir porque a meteorologia agora é obtida ANTES de fechar a
 * sessão (para o fecho ser uma só escrita). Com a ordem antiga, um IPMA pendurado
 * só custava os campos de meteorologia — a sessão já estava marcada como
 * terminada. Com a ordem nova custaria o fecho inteiro: o `fetch` do Node não
 * tem timeout por omissão, portanto uma sessão podia nunca fechar, e a quilha
 * ficava presa sem poder abrir outra.
 */
const IPMA_TIMEOUT_MS = parseInt(process.env.IPMA_TIMEOUT_MS) || 5000

/**
 * Condições do mar e do tempo na Costa da Caparica, do IPMA.
 *
 * Best-effort por definição: qualquer falha devolve os campos a null e a sessão
 * fecha na mesma. Uma sessão de surf que não grava a ondulação continua a ser
 * uma sessão válida; uma sessão que não fecha porque uma API pública está em
 * baixo, não.
 */
const obterMeteorologia = async () => {
  const pedir = async (url) => {
    const r = await fetch(url, { signal: AbortSignal.timeout(IPMA_TIMEOUT_MS) })
    return r.json()
  }

  try {
    // Pontos médios das classes IPMA: <15, 15–35, 35–55, >55 km/h
    const WIND_CLASS_KMH = { 1: 8, 2: 25, 3: 45, 4: 65 }
    const DIR_TO_DEG = { N: 0, NE: 45, E: 90, SE: 135, S: 180, SO: 225, SW: 225, O: 270, W: 270, NO: 315, NW: 315 }

    // Data de hoje no fuso de Lisboa (o servidor pode estar em UTC)
    const todayStr = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Lisbon' }).format(new Date())

    const [seaData0, cityData] = await Promise.all([
      pedir('https://api.ipma.pt/open-data/forecast/oceanography/daily/hp-daily-sea-forecast-day0.json'),
      pedir('https://api.ipma.pt/open-data/forecast/meteorology/cities/daily/1110600.json'),
    ])
    let seaData = seaData0

    // Durante a madrugada o day0 ainda é o dia anterior — usar o day1 nesse caso
    if (seaData.forecastDate !== todayStr) {
      try {
        const day1 = await pedir('https://api.ipma.pt/open-data/forecast/oceanography/daily/hp-daily-sea-forecast-day1.json')
        if (day1.forecastDate === todayStr) seaData = day1
      } catch { /* mantém day0 como fallback */ }
    }

    // Lisboa, costa (globalIdLocal 1111026) — closest sea forecast to Costa da Caparica
    const sea   = seaData.data?.find(d => d.globalIdLocal === 1111026)
    // Selecionar o dia certo pela data em vez de assumir que data[0] é hoje
    const today = cityData.data?.find(d => d.forecastDate === todayStr) ?? cityData.data?.[0]

    return {
      weatherTemp:       today ? (parseFloat(today.tMin) + parseFloat(today.tMax)) / 2 : null,
      weatherWindSpeed:  WIND_CLASS_KMH[today?.classWindSpeed] ?? null,
      weatherWindDir:    DIR_TO_DEG[today?.predWindDir] ?? null,
      weatherWaveHeight: sea ? (parseFloat(sea.waveHighMin) + parseFloat(sea.waveHighMax)) / 2 : null,
      weatherSwellHeight: sea ? (parseFloat(sea.totalSeaMin) + parseFloat(sea.totalSeaMax)) / 2 : null,
    }
  } catch (weatherErr) {
    console.warn('⚠️  Weather fetch failed (session saved without weather):', weatherErr.message)
    return SEM_METEOROLOGIA
  }
}

export const endSession = async (req, res, next) => {
  try {
    const session = await Session.findOne({
      where: { id: req.params.id, userId: req.user.id, status: 'active' },
    })

    if (!session) {
      return res.status(404).json({ success: false, message: 'Sessão ativa não encontrada' })
    }

    /**
     * Distância e velocidades numa só query, em vez de uma query PostGIS por
     * cada par de pontos consecutivos. Medido numa sessão de 2000 pontos:
     * 1999 queries / 2469 ms → 1 query / 8 ms, com o mesmo valor de distância
     * até 4e-7 m. Ver utils/geofencing.js.
     *
     * Isto corrige de passagem dois erros do cálculo antigo, que fazia as
     * velocidades dentro do loop das distâncias: o loop começava em `i = 1`
     * (uma distância precisa de dois pontos, uma velocidade não), e o teste
     * `if (curr.speed)` descartava `speed === 0` por ser falsy. Ou seja, o
     * primeiro ponto nunca contava e os pontos parados eram tratados como
     * leituras em falta. Num tracker de surf, estar parado à espera da onda é o
     * estado mais comum de todos — a média saía inflacionada para toda a gente,
     * sistematicamente. Ver docs/decisoes.md.
     */
    const { totalDistance, maxSpeed, avgSpeed } = await calcularMetricasDaSessao(session.id)

    /**
     * A contagem de ondas continua em JavaScript: é uma máquina de estados sobre
     * a sequência ordenada, não uma agregação, e em SQL ficaria bastante menos
     * legível sem ganho real (é uma leitura, já era uma só query).
     *
     * O que muda é o que se traz: só `speed` e `recorded_at`. Antes vinham as
     * linhas inteiras, geometria incluída — milhares de POINTs desserializados
     * para contar picos de velocidade que não olham para as coordenadas.
     */
    const points = await TrackingPoint.findAll({
      where: { sessionId: session.id },
      attributes: ['speed', 'recordedAt'],
      order: [['recordedAt', 'ASC']],
      raw: true,
    })

    // Estimar ondas apanhadas a partir de picos de velocidade:
    // uma "onda" começa quando a velocidade sobe acima de WAVE_START_KMH,
    // termina quando desce abaixo de WAVE_END_KMH, e só conta se durar >= WAVE_MIN_SEC
    const WAVE_START_KMH = 12
    const WAVE_END_KMH = 7
    const WAVE_MIN_SEC = 3
    let wavesCaught = 0
    let waveStartAt = null
    for (const p of points) {
      if (p.speed == null) continue
      if (waveStartAt === null && p.speed >= WAVE_START_KMH) {
        waveStartAt = new Date(p.recordedAt)
      } else if (waveStartAt !== null && p.speed < WAVE_END_KMH) {
        const durationSec = (new Date(p.recordedAt) - waveStartAt) / 1000
        if (durationSec >= WAVE_MIN_SEC) wavesCaught++
        waveStartAt = null
      }
    }
    // Onda ainda "aberta" no fim da sessão
    if (waveStartAt !== null && points.length > 0) {
      const lastAt = new Date(points[points.length - 1].recordedAt)
      if ((lastAt - waveStartAt) / 1000 >= WAVE_MIN_SEC) wavesCaught++
    }

    /**
     * A meteorologia é obtida ANTES de escrever, para que o fecho da sessão seja
     * UMA só escrita em vez de duas.
     *
     * A alternativa óbvia — envolver os dois `update` numa transação — seria
     * pior do que o problema: a transação passaria a atravessar duas chamadas
     * HTTP ao IPMA, segurando uma ligação de um pool de 10 durante uma
     * dependência externa que não controlamos. Buscar primeiro e escrever uma
     * vez dá o mesmo resultado atómico sem transação nenhuma: um único UPDATE é
     * atómico por definição.
     *
     * O IPMA continua a ser best-effort — se falhar, a sessão fecha na mesma com
     * os campos de meteorologia a null.
     */
    const weather = await obterMeteorologia()

    await session.update({
      endTime: new Date(),
      status: 'completed',
      totalDistance,
      maxSpeed,
      avgSpeed,
      wavesCaught,
      ...weather,
    })

    // Notify via Socket.io
    const io = req.app.get('io')
    if (io) {
      io.to(`session:${session.id}`).emit('session:ended', { sessionId: session.id })
    }

    res.json({ success: true, data: { session } })
  } catch (error) {
    next(error)
  }
}

export const getMySessions = async (req, res, next) => {
  try {
    const { status, limit = 20, offset = 0 } = req.query

    const where = { userId: req.user.id }
    if (status) where.status = status

    const sessions = await Session.findAndCountAll({
      where,
      include: [
        { model: Fin, as: 'fin', attributes: ['finUid', 'name'] },
        { model: SafeZone, as: 'safeZone', attributes: ['name'] },
      ],
      order: [['startTime', 'DESC']],
      limit: parseInt(limit),
      offset: parseInt(offset),
    })

    res.json({
      success: true,
      data: {
        sessions: sessions.rows,
        total: sessions.count,
        limit: parseInt(limit),
        offset: parseInt(offset),
      },
    })
  } catch (error) {
    next(error)
  }
}

export const deleteSession = async (req, res, next) => {
  try {
    const session = await Session.findOne({
      where: { id: req.params.id, userId: req.user.id },
    })

    if (!session) {
      return res.status(404).json({ success: false, message: 'Sessão não encontrada' })
    }

    /**
     * Só a sessão. Os `tracking_points` e os `alerts` desaparecem com ela por
     * `ON DELETE CASCADE` — que já existia desde a migration inicial, ao
     * contrário do que a auditoria § M4 supunha.
     *
     * Os três `destroy` soltos que aqui estavam não eram apenas redundantes:
     * corriam sem transação, portanto uma falha entre eles deixava a sessão de
     * pé com os filhos já apagados. Agora é um só DELETE, atómico por
     * construção, e a garantia está na base de dados em vez de depender de
     * alguém se lembrar da ordem certa.
     */
    await session.destroy()

    res.json({ success: true, message: 'Sessão eliminada com sucesso' })
  } catch (error) {
    next(error)
  }
}

export const getSession = async (req, res, next) => {
  try {
    const session = await Session.findOne({
      where: { id: req.params.id, userId: req.user.id },
      include: [
        { model: Fin, as: 'fin', attributes: ['finUid', 'name'] },
        { model: SafeZone, as: 'safeZone', attributes: ['name', 'geometry'] },
        { model: TrackingPoint, as: 'trackingPoints' },
        { model: Alert, as: 'alerts' },
      ],
      // `order` dentro de include é ignorado pelo Sequelize — tem de ser top-level
      order: [
        [{ model: TrackingPoint, as: 'trackingPoints' }, 'recordedAt', 'ASC'],
        [{ model: Alert, as: 'alerts' }, 'createdAt', 'DESC'],
      ],
    })

    if (!session) {
      return res.status(404).json({ success: false, message: 'Sessão não encontrada' })
    }

    res.json({ success: true, data: { session } })
  } catch (error) {
    next(error)
  }
}
