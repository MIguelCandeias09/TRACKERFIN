/**
 * UNIQUE (session_id, recorded_at) em tracking_points.
 *
 * Porquê: até aqui a ingestão deduplicava por CURSOR monotónico — só gravava
 * pontos com `ts > lastRecordedMs` (trackingController.js). Um batch que
 * chegasse atrasado (retransmissão LoRa, reenvio depois de um 429) era
 * descartado em silêncio, com HTTP 200, e os pontos perdiam-se para sempre.
 * Se o ponto de entrada na zona de perigo caísse nesse batch, o alerta nunca
 * disparava. Ver relatórios_análise/02-backend.md § M1.
 *
 * A constraint passa a dar ao ponto uma IDENTIDADE (a sessão + o instante do
 * GPS), o que permite ao controller inserir tudo com `ignoreDuplicates` e
 * deixar a base de dados decidir o que já lá estava.
 *
 * Nota de índices: esta constraint cria um btree em (session_id, recorded_at),
 * que serve também as queries `ORDER BY recorded_at DESC` por sessão. Não
 * acrescentar aqui o índice composto identificado na auditoria de base de dados
 * — ficaria duplicado. O índice solto em `recorded_at` fica redundante mas é
 * matéria de outra vaga; não é removido aqui.
 */

const CONSTRAINT = 'tracking_points_session_id_recorded_at_uq'

export async function up({ context: { queryInterface } }) {
  // Bases com dados podem já ter duplicados (o cursor não os impedia a 100%:
  // dois batches em voo ao mesmo tempo passavam ambos pelo `>`). Sem esta
  // limpeza a criação da constraint falharia com "could not create unique index".
  // Mantém-se a linha de id mais baixo de cada par — a primeira que foi gravada.
  await queryInterface.sequelize.query(`
    DELETE FROM tracking_points AS t
    USING tracking_points AS mais_antigo
    WHERE t.session_id = mais_antigo.session_id
      AND t.recorded_at = mais_antigo.recorded_at
      AND t.id > mais_antigo.id;
  `)

  await queryInterface.addConstraint('tracking_points', {
    fields: ['session_id', 'recorded_at'],
    type: 'unique',
    name: CONSTRAINT,
  })
}

export async function down({ context: { queryInterface } }) {
  // Largar a constraint larga também o índice que o Postgres criou por baixo.
  // Os duplicados apagados no `up` não voltam — é uma perda de dados
  // irreversível por natureza, e está assumida: eram linhas redundantes.
  await queryInterface.removeConstraint('tracking_points', CONSTRAINT)
}
