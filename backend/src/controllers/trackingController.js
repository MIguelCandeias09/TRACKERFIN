import { Op } from 'sequelize'
import sequelize from '../config/database.js'
import { Fin, Session, TrackingPoint, Alert, User } from '../models/index.js'
import { checkZoneViolationsBatch, haversineMeters } from '../utils/geofencing.js'
import { notifyEmergencyContact } from '../utils/notifier.js'

const LOW_BATTERY_THRESHOLD = 15            // % a partir do qual se dispara alerta
const LOW_BATTERY_COOLDOWN_MS = 30 * 60_000 // 30 min entre alertas de bateria da mesma sessão
const FUTURE_TOLERANCE_MS = 60_000          // tolerância para desvios do relógio do device

/**
 * M2M endpoint - receives a BATCH of GPS points from the LoRa receiver on the beach.
 * Authenticated via API key (X-API-Key header), not JWT.
 *
 * Flow:
 * 1. Fin (on surfboard) buffers ~10s of timestamped GPS points and sends them via LoRa
 * 2. Receiver does a single HTTP POST with { finUid, batteryLevel?, points: [...] }
 * 3. Backend stores the points (preserving the GPS timestamps), checks geofencing across
 *    the batch, updates battery, and emits real-time updates
 *
 * Retrocompatível: um corpo de ponto único é normalizado para um batch de 1 ponto no schema.
 */
export const receiveTrackingData = async (req, res, next) => {
  try {
    const { finUid, batteryLevel, points } = req.validatedData

    // Find fin by hardware UID
    const fin = await Fin.findOne({ where: { finUid } })
    if (!fin) {
      return res.status(404).json({ success: false, message: 'Quilha não registada no sistema' })
    }

    // Find active session for this fin
    const session = await Session.findOne({
      where: { finId: fin.id, status: 'active' },
    })
    if (!session) {
      return res.status(404).json({ success: false, message: 'Sem sessão ativa para esta quilha' })
    }

    // Normalizar timestamps (ponto legado sem timestamp → hora do servidor), descartar
    // pontos com relógio no futuro, e ordenar cronologicamente.
    const serverNow = Date.now()
    const normalized = points
      .map((p) => ({ ...p, ts: p.timestamp ? new Date(p.timestamp) : new Date(serverNow) }))
      .filter((p) => !Number.isNaN(p.ts.getTime()) && p.ts.getTime() <= serverNow + FUTURE_TOLERANCE_MS)
      .sort((a, b) => a.ts - b.ts)

    // Dois pontos do mesmo batch com o mesmo instante são o mesmo ponto para a
    // constraint UNIQUE — fica o primeiro.
    const batch = [...new Map(normalized.map((p) => [p.ts.getTime(), p])).values()]

    /**
     * Dedupe por IDENTIDADE do ponto, não por cursor monotónico.
     *
     * O que existia antes: `fresh = normalized.filter(p => p.ts > lastRecordedMs)`.
     * Um batch atrasado (retransmissão LoRa, reenvio depois de um 429) era
     * descartado por inteiro, em silêncio e com HTTP 200 — e se o ponto de
     * entrada na zona de perigo estivesse nesse batch, o alerta nunca disparava.
     * Ver relatórios_análise/02-backend.md § M1.
     *
     * Agora a identidade é (sessão, instante do GPS), garantida pela constraint
     * UNIQUE da migration 20260812000000. Pré-filtra-se aqui para saber
     * exatamente o que é novo — o `bulkCreate` mais abaixo leva na mesma
     * `ignoreDuplicates: true` como rede de segurança.
     *
     * CORRIDA ACEITE: entre este SELECT e o INSERT, um segundo pedido com o
     * mesmo ponto pode inserir primeiro. O INSERT deste não rebenta (o
     * `ignoreDuplicates` absorve), mas o `stored` devolvido conta a mais e é
     * emitido um `tracking:update` de um ponto que afinal não foi gravado por
     * este pedido. A base de dados fica correta; a contagem e o socket é que
     * podem exagerar. É aceitável: exige dois envios do mesmo batch em voo
     * simultâneo, e o resultado visível é um ponto repetido no trail, não um
     * ponto perdido nem um alerta em falta.
     */
    const existentes = batch.length
      ? await TrackingPoint.findAll({
          where: { sessionId: session.id, recordedAt: { [Op.in]: batch.map((p) => p.ts) } },
          attributes: ['recordedAt'],
          raw: true,
        })
      : []
    const jaGravados = new Set(existentes.map((r) => new Date(r.recordedAt).getTime()))
    const novos = batch.filter((p) => !jaGravados.has(p.ts.getTime()))

    /**
     * Antecessor CRONOLÓGICO do batch — não a ponta do trajeto.
     *
     * Com batches fora de ordem, "o último ponto gravado da sessão" é o
     * instante errado para semear o estado de velocidade e de dentro/fora da
     * zona: um batch atrasado seria avaliado contra uma posição que só acontece
     * depois dele. Buscar o ponto imediatamente anterior ao início do batch
     * custa a mesma query (servida pelo índice da constraint nova) e é correto
     * nos dois casos — para batches sequenciais o antecessor É a ponta.
     *
     * Sem pontos novos (batch inteiramente duplicado) não há antecessor a
     * procurar, e a query devolve a ponta da sessão — que é o que o
     * `lastPointId` da resposta deve levar.
     */
    const prevPoint = await TrackingPoint.findOne({
      where: {
        sessionId: session.id,
        ...(novos.length ? { recordedAt: { [Op.lt]: novos[0].ts } } : {}),
      },
      order: [['recordedAt', 'DESC']],
    })

    // Estado inicial para cálculo de velocidade e deteção de transições de zona.
    // Aproximação assumida: se o batch trouxer pontos novos intercalados com
    // duplicados, o antecessor de um ponto novo pode ser um duplicado que não
    // entra neste ciclo. A velocidade sai calculada sobre um Δt maior (a
    // distância é real, portanto o valor mantém-se plausível) e a transição de
    // zona continua a ser detetada.
    let prevCoords = prevPoint ? prevPoint.location.coordinates : null // [lng, lat]
    let prevMs = prevPoint ? new Date(prevPoint.recordedAt).getTime() : null

    /**
     * Geofencing do batch INTEIRO numa só query, incluindo o antecessor.
     *
     * Antes era uma query PostGIS por ponto, dentro do loop: com batches de até
     * 120 pontos, 120 idas à base de dados em série num só pedido HTTP, mais
     * outras tantas para as distâncias — ~240 queries a prender uma ligação de
     * um pool de 10. Bastavam alguns recetores em simultâneo para esgotar o pool
     * e pôr toda a aplicação à espera.
     *
     * O antecessor vai à frente na mesma chamada porque é ele que semeia o
     * estado dentro/fora: sem isso seriam duas viagens em vez de uma. A ordem
     * do array de saída é a ordem do array de entrada, portanto a posição 0 é o
     * antecessor (quando existe) e o resto alinha com `novos`.
     */
    let zonasPorPonto = []
    let zonasDoAntecessor = []
    if (session.safeZoneId && (novos.length > 0 || prevCoords)) {
      const aAvaliar = []
      if (prevCoords) aAvaliar.push({ longitude: prevCoords[0], latitude: prevCoords[1] })
      for (const p of novos) aAvaliar.push({ longitude: p.longitude, latitude: p.latitude })

      const avaliados = await checkZoneViolationsBatch(aAvaliar, session.id)
      if (prevCoords) {
        zonasDoAntecessor = avaliados[0]
        zonasPorPonto = avaliados.slice(1)
      } else {
        zonasPorPonto = avaliados
      }
    }

    let prevInsideIds = new Set(zonasDoAntecessor.map((z) => z.id))

    const rows = []
    const socketUpdates = []
    const newViolations = [] // { zone, latitude, longitude }
    let anyInDangerZone = false

    for (const [i, p] of novos.entries()) {
      const { latitude, longitude } = p
      const ms = p.ts.getTime()

      // Velocidade: a do device tem prioridade; senão calcula-se com distância/Δt
      // reais. O Haversine é em JavaScript e usa o mesmo raio que o
      // `ST_DistanceSphere` usava — é o mesmo cálculo, do lado certo da ligação.
      let speed = p.speed ?? null
      if (speed == null && prevCoords && prevMs != null) {
        // Atenção à ordem dos argumentos: `prevCoords` é [lng, lat] (GeoJSON),
        // o Haversine recebe (lat, lon).
        const distMeters = haversineMeters(prevCoords[1], prevCoords[0], latitude, longitude)
        const dt = (ms - prevMs) / 1000
        if (dt > 0) speed = (distMeters / dt) * 3.6 // m/s → km/h
      }

      rows.push({
        sessionId: session.id,
        location: { type: 'Point', coordinates: [longitude, latitude] },
        speed,
        altitude: p.altitude ?? null,
        recordedAt: p.ts,
      })
      socketUpdates.push({ latitude, longitude, speed, altitude: p.altitude ?? null, recordedAt: p.ts })

      // Geofencing — só alerta na TRANSIÇÃO de fora → dentro (apanha entradas a
      // meio do batch). As zonas já vêm calculadas da query acima; aqui só se
      // percorre o resultado, que é a mesma lógica de transição de sempre.
      if (session.safeZoneId) {
        const violations = zonasPorPonto[i] ?? []
        if (violations.length > 0) anyInDangerZone = true
        for (const zone of violations.filter((z) => !prevInsideIds.has(z.id))) {
          newViolations.push({ zone, latitude, longitude })
        }
        prevInsideIds = new Set(violations.map((z) => z.id))
      }

      prevCoords = [longitude, latitude]
      prevMs = ms
    }

    const ultimoDoBatch = batch.length ? batch[batch.length - 1] : null
    const stored = novos.length
    let lastPointId = prevPoint?.id ?? null
    let batteryAlert = null

    /**
     * TUDO O QUE ESCREVE VAI NUMA TRANSAÇÃO.
     *
     * Antes: `bulkCreate` dos pontos, `Alert.create` em loop e `fin.update`
     * corriam soltos. Uma falha a meio deixava estado parcial — e o caso mau
     * não é abstrato: os pontos que atravessam a zona de perigo ficavam
     * gravados, o alerta que os acompanha não, e ninguém era avisado. O rasto
     * no mapa mostrava o surfista lá dentro como se estivesse tudo bem.
     *
     * O que fica DE FORA é deliberado: as leituras e o cálculo do geofencing já
     * aconteceram acima, sem transação, para a manter o mais curta possível —
     * uma transação aberta segura uma ligação do pool (max: 10), e este é o
     * endpoint mais chamado do sistema.
     */
    await sequelize.transaction(async (t) => {
      // `ignoreDuplicates` é a rede de segurança da corrida descrita acima —
      // nunca deve haver conflito depois do pré-filtro, e se houver o INSERT
      // sobrevive em vez de rebentar o batch todo.
      const created = rows.length
        ? await TrackingPoint.bulkCreate(rows, {
            ignoreDuplicates: true,
            returning: true,
            transaction: t,
          })
        : []
      // Só as instâncias que receberam linha do RETURNING têm id — com
      // `ignoreDuplicates` o Sequelize devolve sempre o array de entrada
      // inteiro, com id a null nas que o Postgres saltou.
      const ids = created.map((r) => r.id).filter((id) => id != null)
      if (ids.length) lastPointId = ids[ids.length - 1]

      // Alertas de entrada em zona de perigo
      for (const { zone, latitude, longitude } of newViolations) {
        await Alert.create(
          {
            sessionId: session.id,
            userId: session.userId,
            safeZoneId: zone.id,
            type: 'zone_enter',
            message: `Surfista entrou na zona de perigo "${zone.name}"`,
            location: { type: 'Point', coordinates: [longitude, latitude] },
          },
          { transaction: t }
        )
      }

      /**
       * Metadados da quilha — atualizados em TODOS os batches, mesmo sem pontos
       * novos. Ver relatórios_análise/02-backend.md § M14.
       *
       * Antes, um batch inteiramente duplicado saía do controller num retorno
       * antecipado, antes de chegar aqui: um dispositivo que reenviasse um batch
       * antigo estava vivo e a reportar bateria, mas aparecia como desaparecido e
       * com a bateria congelada. Numa app de segurança isso é um falso negativo —
       * exatamente o tipo de coisa que não se pode perder.
       */
      const finUpdate = {}
      // O `lastSeenAt` nunca anda para trás: um batch atrasado traz timestamps
      // antigos, e deixá-los sobrepor-se faria uma quilha viva parecer mais velha
      // do que já sabíamos que era.
      const jaVistoMs = fin.lastSeenAt ? new Date(fin.lastSeenAt).getTime() : -Infinity
      const candidatoMs = ultimoDoBatch ? ultimoDoBatch.ts.getTime() : serverNow
      if (candidatoMs > jaVistoMs) finUpdate.lastSeenAt = new Date(candidatoMs)
      if (batteryLevel != null) finUpdate.batteryLevel = batteryLevel
      if (Object.keys(finUpdate).length > 0) await fin.update(finUpdate, { transaction: t })

      // Alerta de bateria fraca (com cooldown para não inundar a cada batch).
      // A leitura do cooldown vai na transação para decidir sobre o mesmo estado
      // em que vai escrever.
      if (batteryLevel != null && batteryLevel <= LOW_BATTERY_THRESHOLD) {
        const recent = await Alert.findOne({
          where: {
            sessionId: session.id,
            type: 'low_battery',
            createdAt: { [Op.gte]: new Date(Date.now() - LOW_BATTERY_COOLDOWN_MS) },
          },
          transaction: t,
        })
        if (!recent) {
          batteryAlert = await Alert.create(
            {
              sessionId: session.id,
              userId: session.userId,
              type: 'low_battery',
              message: `Bateria fraca na quilha "${fin.name || fin.finUid}" (${batteryLevel}%)`,
              // A última posição conhecida do batch, mesmo que o ponto já
              // estivesse gravado: para acudir a uma quilha sem bateria
              // interessa onde ela está, não se aquele ponto era novo.
              location: ultimoDoBatch
                ? { type: 'Point', coordinates: [ultimoDoBatch.longitude, ultimoDoBatch.latitude] }
                : null,
            },
            { transaction: t }
          )
        }
      }
    })

    /**
     * A partir daqui a transação está COMMITADA. É a única altura em que se pode
     * emitir.
     *
     * Emitir de dentro da transação seria anunciar posições e alertas que ainda
     * podem não ser gravados: o frontend desenharia um trajeto que a base de
     * dados nunca teve, e um nadador-salvador seria mandado a um sítio por causa
     * de um alerta que rebentou no rollback. Um evento tardio é recuperável; um
     * evento falso não é.
     */
    const io = req.app.get('io')
    if (io) {
      // Um update por ponto, em ordem — o frontend desenha o trail ponto-a-ponto
      for (const u of socketUpdates) {
        io.to(`session:${session.id}`).emit('tracking:update', {
          sessionId: session.id,
          latitude: u.latitude,
          longitude: u.longitude,
          speed: u.speed,
          altitude: u.altitude,
          recordedAt: u.recordedAt,
        })
      }

      if (newViolations.length > 0) {
        // Zonas únicas e última posição da entrada (para o alerta agregado)
        const uniqueZones = [...new Map(newViolations.map((v) => [v.zone.id, v.zone])).values()]
        const last = newViolations[newViolations.length - 1]

        io.to(`user:${session.userId}`).emit('alert:zone_enter', {
          sessionId: session.id,
          violations: uniqueZones,
          latitude: last.latitude,
          longitude: last.longitude,
        })

        // Broadcast aos nadadores-salvadores de serviço (com identidade do surfista)
        const surfer = await User.findByPk(session.userId, {
          attributes: ['id', 'name', 'phone', 'emergencyContactName', 'emergencyContactPhone', 'emergencyContactEmail', 'notificationsEnabled'],
        })
        io.to('lifeguards').emit('alert:zone_enter', {
          sessionId: session.id,
          violations: uniqueZones,
          latitude: last.latitude,
          longitude: last.longitude,
          surfer: surfer ? { id: surfer.id, name: surfer.name, phone: surfer.phone } : null,
        })

        // Email ao contacto de emergência (fire-and-forget; nunca bloqueia o tracking)
        if (surfer) {
          for (const zone of uniqueZones) {
            notifyEmergencyContact(surfer, zone, { latitude: last.latitude, longitude: last.longitude })
          }
        }
      }

      if (batteryAlert) {
        const payload = { sessionId: session.id, finUid: fin.finUid, batteryLevel }
        io.to(`user:${session.userId}`).emit('alert:low_battery', payload)
        io.to('lifeguards').emit('alert:low_battery', payload)
      }
    }

    res.json({
      success: true,
      data: {
        stored,
        violations: newViolations.length,
        lastPointId,
        inDangerZone: anyInDangerZone,
        batteryAlert: !!batteryAlert,
      },
    })
  } catch (error) {
    next(error)
  }
}
