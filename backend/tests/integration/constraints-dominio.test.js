import '../setup/testEnv.js'
import { describe, it, expect } from 'vitest'
import { Session, Fin } from '../../src/models/index.js'
import { createUser, createFin, createActiveSession } from '../helpers/factories.js'

/**
 * A3 — invariantes de domínio impostas pela BASE DE DADOS, não só pela app.
 *
 * As validações viviam todas em zod/Sequelize. Qualquer escrita que não passe
 * pelos controllers — um script de manutenção, uma correção manual em psql, um
 * seed — podia inserir uma distância negativa ou uma bateria a 150 %. Estas
 * CHECK são a última linha, a que não se pode contornar.
 *
 * Os testes escrevem pelos modelos mas com `validate: false` onde o Sequelize
 * apanharia o valor antes de chegar ao Postgres: o que está a ser testado é a
 * constraint da BD, não a validação da app.
 */
describe('Constraints de domínio na base de dados', () => {
  const criarSessao = async () => {
    const user = await createUser()
    const fin = await createFin(user)
    return createActiveSession({ user, fin })
  }

  it('recusa total_distance negativa', async () => {
    const s = await criarSessao()
    await expect(s.update({ totalDistance: -1 })).rejects.toThrow(/total_distance/i)
  })

  it('recusa max_speed negativa', async () => {
    const s = await criarSessao()
    await expect(s.update({ maxSpeed: -0.5 })).rejects.toThrow(/max_speed/i)
  })

  it('recusa avg_speed negativa', async () => {
    const s = await criarSessao()
    await expect(s.update({ avgSpeed: -0.5 })).rejects.toThrow(/avg_speed/i)
  })

  it('recusa end_time anterior a start_time', async () => {
    const s = await criarSessao()
    const antes = new Date(new Date(s.startTime).getTime() - 60_000)
    await expect(s.update({ endTime: antes, status: 'completed' })).rejects.toThrow(/end_time/i)
  })

  it('aceita end_time igual a start_time (sessão de duração zero)', async () => {
    const s = await criarSessao()
    // Não é absurdo: abrir e fechar sem entrar na água. A constraint é >=, não >.
    await expect(s.update({ endTime: s.startTime, status: 'completed' })).resolves.toBeTruthy()
  })

  it('recusa battery_level fora de 0..100', async () => {
    const user = await createUser()
    const fin = await createFin(user)

    await expect(fin.update({ batteryLevel: 101 })).rejects.toThrow(/battery_level/i)
    await expect(fin.update({ batteryLevel: -1 })).rejects.toThrow(/battery_level/i)
  })

  it('aceita os extremos e o desconhecido (NULL) da bateria', async () => {
    const user = await createUser()
    const fin = await createFin(user)

    await expect(fin.update({ batteryLevel: 0 })).resolves.toBeTruthy()
    await expect(fin.update({ batteryLevel: 100 })).resolves.toBeTruthy()
    // NULL é "não sabemos", não "zero" — uma quilha que nunca reportou bateria.
    await expect(fin.update({ batteryLevel: null })).resolves.toBeTruthy()
  })

  it('aceita os valores normais que a aplicação escreve', async () => {
    const s = await criarSessao()
    await expect(
      s.update({
        totalDistance: 1234.5,
        maxSpeed: 32.1,
        avgSpeed: 8.4,
        endTime: new Date(new Date(s.startTime).getTime() + 7200_000),
        status: 'completed',
      })
    ).resolves.toBeTruthy()

    const recarregada = await Session.findByPk(s.id)
    expect(recarregada.totalDistance).toBeCloseTo(1234.5, 3)
    expect(await Fin.count()).toBe(1)
  })
})
