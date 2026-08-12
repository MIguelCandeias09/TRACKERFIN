import '../setup/testEnv.js'
import { describe, it, expect } from 'vitest'
import { Session } from '../../src/models/index.js'
import { createUser, createFin, authToken } from '../helpers/factories.js'
import { app, request } from '../helpers/api.js'

/**
 * A2 — corrida do `startSession`.
 *
 * O controller fazia check-then-create sem lock nem constraint: verificava se
 * havia sessão ativa e só depois criava. Dois pedidos concorrentes passam ambos
 * a verificação (a leitura de um acontece antes da escrita do outro) e criam
 * DUAS sessões ativas para a mesma quilha.
 *
 * A consequência não é cosmética: a ingestão faz `Session.findOne({ finId,
 * status:'active' })` e passa a escrever numa sessão arbitrária das duas. A
 * outra fica órfã — nunca recebe pontos e nunca fecha.
 *
 * A invariante passa a ser imposta pela base de dados, com um índice único
 * PARCIAL. É o único sítio onde pode ser imposta sem serializar pedidos.
 */
describe('startSession: uma só sessão ativa por quilha', () => {
  const start = (finId, token) =>
    request(app).post('/api/sessions').set('Authorization', `Bearer ${token}`).send({ finId })

  it('dois pedidos concorrentes para a mesma quilha dão uma sessão e um 409', async () => {
    const user = await createUser()
    const fin = await createFin(user)
    const token = authToken(user)

    // Disparados juntos: as duas leituras acontecem antes de qualquer escrita.
    const [a, b] = await Promise.all([start(fin.id, token), start(fin.id, token)])

    const estados = [a.status, b.status].sort()
    expect(estados).toEqual([201, 409])

    const conflito = a.status === 409 ? a : b
    expect(conflito.body.success).toBe(false)
    expect(conflito.body.message).toMatch(/sessão ativa/i)

    // O que realmente importa: a base de dados tem exatamente uma.
    const ativas = await Session.findAll({ where: { finId: fin.id, status: 'active' } })
    expect(ativas).toHaveLength(1)
  })

  it('a constraint só restringe sessões ATIVAS — a quilha pode ser reutilizada', async () => {
    const user = await createUser()
    const fin = await createFin(user)
    const token = authToken(user)

    const primeira = await start(fin.id, token)
    expect(primeira.status).toBe(201)

    // Fechar a sessão liberta a quilha.
    await Session.update(
      { status: 'completed', endTime: new Date() },
      { where: { id: primeira.body.data.session.id } }
    )

    const segunda = await start(fin.id, token)
    expect(segunda.status).toBe(201)

    // Duas sessões terminadas + uma ativa na mesma quilha é um estado legítimo.
    expect(await Session.count({ where: { finId: fin.id } })).toBe(2)
    expect(await Session.count({ where: { finId: fin.id, status: 'active' } })).toBe(1)
  })

  it('a verificação prévia continua a responder 409 no caso sequencial', async () => {
    const user = await createUser()
    const fin = await createFin(user)
    const token = authToken(user)

    expect((await start(fin.id, token)).status).toBe(201)

    // Sem corrida: o `findOne` do controller apanha-a antes de chegar ao INSERT.
    // A mensagem tem de ser a mesma nos dois caminhos.
    const segunda = await start(fin.id, token)
    expect(segunda.status).toBe(409)
    expect(segunda.body.message).toMatch(/sessão ativa/i)
  })
})
