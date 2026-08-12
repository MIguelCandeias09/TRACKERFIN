import '../setup/testEnv.js'
import { describe, it, expect } from 'vitest'
import { User, Fin, Session, TrackingPoint, Alert, SafeZone } from '../../src/models/index.js'
import {
  createUser,
  createFin,
  createDangerZone,
  createActiveSession,
  authToken,
} from '../helpers/factories.js'
import { app, request, postBatch, buildPoints } from '../helpers/api.js'

/**
 * B1 — o que acontece a jusante quando se apaga alguma coisa.
 *
 * A migration inicial já gravava `ON DELETE` explícito nas nove FKs (ao
 * contrário do que a auditoria § M4 dizia). O que estava errado eram quatro
 * CASCADE que apagavam histórico de pessoas em silêncio.
 */
describe('Integridade referencial', () => {
  const base = () => new Date(Date.now() - 10 * 60_000)

  /**
   * O caminho que a aplicação JÁ EXECUTA hoje: `deleteZone` (zoneController.js).
   *
   * Com `alerts.safe_zone_id ON DELETE CASCADE`, apagar uma zona de perigo
   * apagava o registo de toda a gente que alguma vez lá entrou. Numa aplicação
   * de segurança isso é destruir registo histórico de incidentes porque alguém
   * arrumou o mapa — e sem aviso nenhum, num endpoint que parece inócuo.
   *
   * O alerta tem de sobreviver à zona. Perde a referência; não perde o facto.
   */
  it('apagar uma zona preserva os alertas de quem lá entrou, com a referência a NULL', async () => {
    const user = await createUser()
    const token = authToken(user)
    const fin = await createFin(user)

    // Zona do próprio utilizador — `deleteZone` só apaga as dele, não as globais.
    const zone = await createDangerZone({
      lat: 38.645,
      lng: -9.24,
      halfSide: 0.002,
      userId: user.id,
    })
    const session = await createActiveSession({ user, fin, zone })

    // Gerar um alerta real de entrada na zona, pela ingestão.
    const ingest = await postBatch({
      finUid: fin.finUid,
      points: buildPoints(base(), 2, [
        [38.645, -9.245], // fora
        [38.645, -9.241], // dentro → alerta
      ]),
    })
    expect(ingest.body.data.violations).toBe(1)

    const alerta = await Alert.findOne({ where: { sessionId: session.id, type: 'zone_enter' } })
    expect(alerta).not.toBeNull()
    expect(alerta.safeZoneId).toBe(zone.id)

    // Apagar a zona pelo endpoint real.
    const del = await request(app)
      .delete(`/api/zones/${zone.id}`)
      .set('Authorization', `Bearer ${token}`)
    expect(del.status).toBe(200)
    expect(await SafeZone.findByPk(zone.id)).toBeNull()

    // O alerta continua lá — é o que este teste existe para garantir.
    const sobrevivente = await Alert.findByPk(alerta.id)
    expect(sobrevivente, 'o alerta foi apagado com a zona').not.toBeNull()
    expect(sobrevivente.safeZoneId).toBeNull()
    expect(sobrevivente.message).toContain('zona de perigo')
    // A sessão também perde a referência, mas sobrevive (já era SET NULL).
    expect((await Session.findByPk(session.id)).safeZoneId).toBeNull()
  })

  /**
   * Com CASCADE, um DELETE numa linha de `users` levava à frente as sessões, e
   * com elas todos os `tracking_points` e `alerts` — centenas de milhares de
   * linhas, sem aviso e sem rasto. RESTRICT obriga a decidir explicitamente.
   */
  it('recusa apagar um utilizador que ainda tem sessões', async () => {
    const user = await createUser()
    const fin = await createFin(user)
    const session = await createActiveSession({ user, fin })

    await expect(user.destroy()).rejects.toThrow()

    // Nada se perdeu.
    expect(await User.findByPk(user.id)).not.toBeNull()
    expect(await Session.findByPk(session.id)).not.toBeNull()
  })

  it('recusa apagar uma quilha que ainda tem sessões', async () => {
    const user = await createUser()
    const fin = await createFin(user)
    await createActiveSession({ user, fin })

    await expect(fin.destroy()).rejects.toThrow()
    expect(await Fin.findByPk(fin.id)).not.toBeNull()
  })

  it('deixa apagar um utilizador sem sessões, e a quilha dele fica órfã em vez de desaparecer', async () => {
    const user = await createUser()
    const fin = await createFin(user)

    await user.destroy()
    expect(await User.findByPk(user.id)).toBeNull()

    // `fins.user_id` é SET NULL: a quilha é hardware, sobrevive ao dono.
    const orfa = await Fin.findByPk(fin.id)
    expect(orfa).not.toBeNull()
    expect(orfa.userId).toBeNull()
  })

  /**
   * `tracking_points → sessions` e `alerts → sessions` já eram CASCADE desde a
   * migration inicial. Este teste não corrige nada: fixa a garantia de que o
   * `deleteSession` pode confiar na base de dados em vez de apagar os filhos à
   * mão em três passos soltos.
   */
  it('apagar a sessão leva consigo os pontos e os alertas', async () => {
    const user = await createUser()
    const token = authToken(user)
    const fin = await createFin(user)
    const zone = await createDangerZone({ lat: 38.645, lng: -9.24, halfSide: 0.002 })
    const session = await createActiveSession({ user, fin, zone })

    await postBatch({
      finUid: fin.finUid,
      points: buildPoints(base(), 2, [
        [38.645, -9.245],
        [38.645, -9.241],
        [38.645, -9.24],
      ]),
    })

    expect(await TrackingPoint.count({ where: { sessionId: session.id } })).toBe(3)
    expect(await Alert.count({ where: { sessionId: session.id } })).toBe(1)

    const del = await request(app)
      .delete(`/api/sessions/${session.id}`)
      .set('Authorization', `Bearer ${token}`)
    expect(del.status).toBe(200)

    expect(await Session.findByPk(session.id)).toBeNull()
    expect(await TrackingPoint.count({ where: { sessionId: session.id } })).toBe(0)
    expect(await Alert.count({ where: { sessionId: session.id } })).toBe(0)
  })
})
