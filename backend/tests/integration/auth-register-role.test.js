import '../setup/testEnv.js'
import { describe, it, expect } from 'vitest'
import { User } from '../../src/models/index.js'
import { createUser, authToken } from '../helpers/factories.js'
import { app, request } from '../helpers/api.js'

/**
 * Achado da auditoria: relatórios_análise/03-seguranca.md § M1
 *   "Registo permite auto-atribuir o papel `lifeguard` · ALTO"
 *
 * O endpoint público de registo aceitava `role` do corpo e passava-o direto
 * para o User.create. Hoje o papel é sempre 'user' e a promoção passa
 * exclusivamente por um admin autenticado.
 */
describe('Registo: o papel não vem do pedido', () => {
  const registar = (body) => request(app).post('/api/auth/register').send(body)

  const conta = (email) => ({ name: 'Candidato a Salvador', email, password: 'password123' })

  it('registo com "role":"lifeguard" no corpo resulta numa conta user', async () => {
    const email = `escalada-${Date.now()}@teste.local`

    const res = await registar({ ...conta(email), role: 'lifeguard' })

    expect(res.status).toBe(201)
    expect(res.body.data.user.role).toBe('user')

    // E na base de dados, não só no envelope da resposta.
    const gravado = await User.findOne({ where: { email } })
    expect(gravado.role).toBe('user')
    expect(gravado.isApproved).toBe(true)
  })

  it('registo com "role":"admin" no corpo também resulta numa conta user', async () => {
    const email = `admin-fake-${Date.now()}@teste.local`

    const res = await registar({ ...conta(email), role: 'admin' })

    expect(res.status).toBe(201)
    expect(res.body.data.user.role).toBe('user')
    expect((await User.findOne({ where: { email } })).role).toBe('user')
  })

  it('registo normal continua a funcionar', async () => {
    const email = `normal-${Date.now()}@teste.local`

    const res = await registar(conta(email))

    expect(res.status).toBe(201)
    expect(res.body.data.user.role).toBe('user')
    expect(res.body.data.token).toBeTruthy()
  })

  it('um admin pode promover a lifeguard, e a conta nasce por aprovar', async () => {
    const admin = await createUser({ role: 'admin' })
    const alvo = await createUser()

    const res = await request(app)
      .put(`/api/admin/users/${alvo.id}`)
      .set('Authorization', `Bearer ${authToken(admin)}`)
      .send({ role: 'lifeguard' })

    expect(res.status).toBe(200)
    expect(res.body.data.user.role).toBe('lifeguard')

    await alvo.reload()
    expect(alvo.role).toBe('lifeguard')
    // A promoção não é aprovação: continua sem acesso a dados de surfistas
    // até o admin aprovar explicitamente.
    expect(alvo.isApproved).toBe(false)
  })

  it('um admin não pode promover a admin pela API', async () => {
    const admin = await createUser({ role: 'admin' })
    const alvo = await createUser()

    const res = await request(app)
      .put(`/api/admin/users/${alvo.id}`)
      .set('Authorization', `Bearer ${authToken(admin)}`)
      .send({ role: 'admin' })

    expect(res.status).toBe(400)
    await alvo.reload()
    expect(alvo.role).toBe('user')
  })

  it('um utilizador comum não chega sequer ao endpoint de promoção', async () => {
    const qualquer = await createUser()
    const alvo = await createUser()

    const res = await request(app)
      .put(`/api/admin/users/${alvo.id}`)
      .set('Authorization', `Bearer ${authToken(qualquer)}`)
      .send({ role: 'lifeguard' })

    expect(res.status).toBe(403)
    await alvo.reload()
    expect(alvo.role).toBe('user')
  })
})
