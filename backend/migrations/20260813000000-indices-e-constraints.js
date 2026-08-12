/**
 * Índices de desempenho, índice único parcial da sessão ativa, e constraints
 * CHECK de domínio.
 *
 * ── Sobre o que NÃO está aqui ────────────────────────────────────────────────
 *
 * A auditoria da Fase 1 (relatórios_análise/01-database.md § F2) pedia um índice
 * composto `(session_id, recorded_at)` em `tracking_points`. Não está aqui
 * porque JÁ EXISTE: a constraint UNIQUE da Vaga 2 cria-o por baixo. Verificado
 * com EXPLAIN contra 600k linhas — as três queries quentes dessa tabela usam-no
 * (`Index Scan Backward`, `Index Only Scan` com `Heap Fetches: 0`).
 *
 * Pelo mesmo motivo não se criam índices soltos em `sessions.fin_id` nem em
 * `alerts.session_id`, apesar de a auditoria os listar como FKs por indexar:
 * ficam cobertos como PREFIXO ESQUERDO de `sessions_fin_id_status` e de
 * `alerts_session_id_type_created_at`. Um índice que é prefixo estrito de outro
 * não serve nenhuma query que o mais largo não sirva.
 *
 * ── Sobre os índices GiST ────────────────────────────────────────────────────
 *
 * São criados, mas com expectativas honestas: HOJE não mudam nenhum plano. O
 * geofencing resolve a zona pela FK da sessão (`safe_zones_pkey`) e aplica o
 * `ST_Contains` como filtro sobre UMA linha — não há varrimento espacial para
 * acelerar. Entram como fundação: no dia em que se perguntar "que sessões
 * passaram por este polígono" ou se pesquisar por proximidade, a ausência deles
 * seria um travão duro. A auditoria já fazia esta ressalva; fica registada aqui
 * para ninguém procurar no EXPLAIN um ganho que não vai lá estar.
 */

const GIST = [
  ['sessions', 'start_location', 'sessions_start_location_gist'],
  ['tracking_points', 'location', 'tracking_points_location_gist'],
  ['safe_zones', 'geometry', 'safe_zones_geometry_gist'],
  ['alerts', 'location', 'alerts_location_gist'],
]

const BTREE = [
  // Caminho quente da ingestão: Session.findOne({ finId, status:'active' }),
  // uma vez por batch de cada quilha. Era seq scan.
  ['sessions', ['fin_id', 'status'], 'sessions_fin_id_status'],
  ['sessions', ['user_id'], 'sessions_user_id'],
  ['sessions', ['safe_zone_id'], 'sessions_safe_zone_id'],
  // Cooldown do alerta de bateria, também uma vez por batch. Era seq scan de
  // toda a tabela de alertas.
  ['alerts', ['session_id', 'type', 'created_at'], 'alerts_session_id_type_created_at'],
  ['alerts', ['created_at'], 'alerts_created_at'],
  ['alerts', ['user_id'], 'alerts_user_id'],
  ['alerts', ['safe_zone_id'], 'alerts_safe_zone_id'],
  ['fins', ['user_id'], 'fins_user_id'],
  ['safe_zones', ['user_id'], 'safe_zones_user_id'],
]

// Redundantes face ao btree que a constraint UNIQUE (session_id, recorded_at)
// da Vaga 2 criou. `session_id` é prefixo estrito dele; `recorded_at` sozinho
// não serve query nenhuma (nada filtra tracking_points só por tempo global).
// Numa tabela que recebe uma linha por segundo por surfista, cada índice a
// menos é uma escrita a menos no caminho mais quente do sistema.
const REDUNDANTES = [
  ['tracking_points', 'tracking_points_session_id', ['session_id']],
  ['tracking_points', 'tracking_points_recorded_at', ['recorded_at']],
]

const SESSAO_ATIVA_UQ = 'sessions_fin_id_ativa_uq'

const CHECKS = [
  ['sessions', 'sessions_total_distance_nao_negativa', 'total_distance >= 0'],
  ['sessions', 'sessions_max_speed_nao_negativa', 'max_speed >= 0'],
  ['sessions', 'sessions_avg_speed_nao_negativa', 'avg_speed >= 0'],
  ['sessions', 'sessions_end_time_apos_start_time', 'end_time IS NULL OR end_time >= start_time'],
  ['fins', 'fins_battery_level_percentagem', 'battery_level BETWEEN 0 AND 100'],
]

export async function up({ context: { queryInterface } }) {
  const sql = (q) => queryInterface.sequelize.query(q)

  for (const [tabela, coluna, nome] of GIST) {
    await sql(`CREATE INDEX "${nome}" ON "${tabela}" USING GIST ("${coluna}");`)
  }

  for (const [tabela, colunas, nome] of BTREE) {
    await queryInterface.addIndex(tabela, colunas, { name: nome })
  }

  for (const [tabela, nome] of REDUNDANTES) {
    await queryInterface.removeIndex(tabela, nome)
  }

  /**
   * A2 — a invariante "uma sessão ativa por quilha" passa a ser da base de dados.
   *
   * Duplicados pré-existentes têm de sair ANTES, senão a criação do índice
   * falha em qualquer base com dados. Fica a sessão que começou mais tarde (a
   * que o utilizador estará a usar); as outras são FECHADAS, não apagadas —
   * `end_time` é o último ponto de GPS que receberam, ou o `start_time` se
   * nunca receberam nenhum.
   *
   * Nenhum ponto de GPS nem alerta se perde: só muda o `status` das sessões
   * órfãs, de 'active' para 'completed'. É irreversível na mesma (o `down` não
   * sabe quais eram) e está assumido — uma sessão órfã que nunca fecha não é um
   * estado que se queira restaurar.
   */
  await sql(`
    WITH ranking AS (
      SELECT id,
             row_number() OVER (PARTITION BY fin_id ORDER BY start_time DESC, id DESC) AS pos
        FROM sessions
       WHERE status = 'active'
    )
    UPDATE sessions s
       SET status   = 'completed',
           end_time = COALESCE(
             (SELECT max(tp.recorded_at) FROM tracking_points tp WHERE tp.session_id = s.id),
             s.start_time
           ),
           updated_at = now()
      FROM ranking r
     WHERE s.id = r.id AND r.pos > 1;
  `)

  // PARCIAL de propósito: uma quilha pode ter centenas de sessões terminadas.
  // O que não pode ter é duas ativas ao mesmo tempo.
  await sql(`CREATE UNIQUE INDEX "${SESSAO_ATIVA_UQ}" ON "sessions" ("fin_id") WHERE status = 'active';`)

  /**
   * A3 — invariantes de domínio na BD, não só em zod.
   *
   * Nota sobre NULL: no Postgres uma CHECK passa quando a expressão dá NULL
   * (só falha em FALSE). `total_distance >= 0` aceita portanto NULL sem
   * precisar de o dizer, e `battery_level BETWEEN 0 AND 100` continua a aceitar
   * a bateria desconhecida — que é NULL, não zero.
   */
  for (const [tabela, nome, expressao] of CHECKS) {
    await sql(`ALTER TABLE "${tabela}" ADD CONSTRAINT "${nome}" CHECK (${expressao});`)
  }
}

export async function down({ context: { queryInterface } }) {
  const sql = (q) => queryInterface.sequelize.query(q)

  for (const [tabela, nome] of CHECKS.map(([t, n]) => [t, n])) {
    await sql(`ALTER TABLE "${tabela}" DROP CONSTRAINT IF EXISTS "${nome}";`)
  }

  await sql(`DROP INDEX IF EXISTS "${SESSAO_ATIVA_UQ}";`)

  // As sessões fechadas pelo `up` não voltam a 'active' — ver a nota lá em cima.
  for (const [tabela, nome, colunas] of REDUNDANTES) {
    await queryInterface.addIndex(tabela, colunas, { name: nome })
  }

  for (const [, , nome] of BTREE) {
    await sql(`DROP INDEX IF EXISTS "${nome}";`)
  }

  for (const [, , nome] of GIST) {
    await sql(`DROP INDEX IF EXISTS "${nome}";`)
  }
}
