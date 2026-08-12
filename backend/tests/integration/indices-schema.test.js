import '../setup/testEnv.js'
import { describe, it, expect } from 'vitest'
import { QueryTypes } from 'sequelize'
import { sequelize } from '../setup/testDb.js'

/**
 * A1 — os índices de desempenho existem na BASE DE DADOS, não apenas declarados
 * nos modelos.
 *
 * Este teste lê `pg_indexes`/`pg_am` em vez de `Modelo.options.indexes` de
 * propósito: a auditoria da Fase 1 assumiu o estado da BD a partir do que os
 * modelos declaravam e enganou-se em dois pontos (o composto da Vaga 2 já lá
 * estava; o `ON DELETE` também). O que conta é o que o Postgres tem.
 */
describe('Schema: índices de desempenho', () => {
  const indices = async () =>
    sequelize.query(
      `SELECT i.relname AS nome, am.amname AS metodo, t.relname AS tabela,
              pg_get_expr(ix.indpred, ix.indrelid) AS predicado,
              ix.indisunique AS unico
         FROM pg_index ix
         JOIN pg_class i ON i.oid = ix.indexrelid
         JOIN pg_class t ON t.oid = ix.indrelid
         JOIN pg_am am   ON am.oid = i.relam
         JOIN pg_namespace n ON n.oid = t.relnamespace
        WHERE n.nspname = 'public'`,
      { type: QueryTypes.SELECT }
    )

  const porNome = async () => Object.fromEntries((await indices()).map((r) => [r.nome, r]))

  it('tem índice GiST nas quatro colunas geométricas', async () => {
    const idx = await porNome()

    for (const nome of [
      'sessions_start_location_gist',
      'tracking_points_location_gist',
      'safe_zones_geometry_gist',
      'alerts_location_gist',
    ]) {
      expect(idx[nome], `índice ${nome} em falta`).toBeDefined()
      expect(idx[nome].metodo, `${nome} devia ser GiST`).toBe('gist')
    }
  })

  it('tem os índices do caminho quente da ingestão e dos painéis', async () => {
    const idx = await porNome()

    for (const nome of [
      'sessions_fin_id_status', // Session.findOne({ finId, status:'active' }) por batch
      'sessions_user_id', // getMySessions
      'sessions_safe_zone_id', // FK
      'alerts_session_id_type_created_at', // cooldown de bateria por batch
      'alerts_created_at', // alertas de hoje (lifeguard/admin)
      'alerts_user_id', // FK
      'alerts_safe_zone_id', // FK
      'fins_user_id', // FK
      'safe_zones_user_id', // FK
    ]) {
      expect(idx[nome], `índice ${nome} em falta`).toBeDefined()
    }
  })

  it('tem o índice único PARCIAL que impede duas sessões ativas na mesma quilha', async () => {
    const idx = await porNome()
    const alvo = idx['sessions_fin_id_ativa_uq']

    expect(alvo, 'índice sessions_fin_id_ativa_uq em falta').toBeDefined()
    expect(alvo.unico).toBe(true)
    // Parcial: só restringe sessões ativas. Uma quilha pode ter N sessões
    // terminadas e continua a poder abrir uma nova.
    expect(alvo.predicado).toMatch(/status/)
  })

  /**
   * Um índice que é prefixo estrito de outro não serve nenhuma query que o mais
   * largo não sirva, e custa escrita na tabela mais quente do sistema — uma
   * atualização de índice por cada ponto de GPS recebido.
   */
  it('já não tem os índices de tracking_points que ficaram redundantes', async () => {
    const idx = await porNome()

    // Prefixo estrito de (session_id, recorded_at), criado pela constraint UNIQUE.
    expect(idx['tracking_points_session_id']).toBeUndefined()
    // Nenhuma query filtra tracking_points só por tempo global.
    expect(idx['tracking_points_recorded_at']).toBeUndefined()

    // O composto que os substitui tem de continuar lá.
    expect(idx['tracking_points_session_id_recorded_at_uq']).toBeDefined()
  })
})
