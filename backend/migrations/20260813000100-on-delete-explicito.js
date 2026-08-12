/**
 * `ON DELETE` deliberado nas chaves estrangeiras que hoje apagam histórico.
 *
 * ── O que a auditoria dizia, e o que estava mesmo lá ─────────────────────────
 *
 * A auditoria (§ M4) dizia que as associações "não definem onDelete, deixando o
 * comportamento ao default do Sequelize". Isso é verdade em `models/index.js`,
 * mas NÃO é verdade na base de dados: a migration inicial gravou `ON DELETE`
 * explícito nas nove FKs. Em particular `tracking_points → sessions` e
 * `alerts → sessions` JÁ SÃO CASCADE — que é precisamente o que se queria.
 *
 * Esta migration não lhes toca. O que corrige são os quatro CASCADE que apagam
 * histórico de pessoas em silêncio.
 *
 * ── As quatro alterações ─────────────────────────────────────────────────────
 *
 * 1. `alerts.safe_zone_id` CASCADE → SET NULL
 *    Apagar uma zona de perigo apagava os alertas de quem lá entrou. Numa
 *    aplicação de segurança isso é destruir o registo de um incidente porque se
 *    arrumou o mapa. O alerta sobrevive à zona; perde a referência, não o facto.
 *    A coluna é nullable, portanto SET NULL é possível.
 *
 * 2. `sessions.user_id`  CASCADE → RESTRICT
 * 3. `sessions.fin_id`   CASCADE → RESTRICT
 * 4. `alerts.user_id`    CASCADE → RESTRICT
 *    Estas três colunas são NOT NULL, portanto SET NULL está fora de questão: ou
 *    CASCADE, ou RESTRICT. Com CASCADE, apagar um utilizador apaga em cadeia as
 *    sessões dele, e com elas todos os `tracking_points` e `alerts` — um DELETE
 *    numa linha da tabela `users` podia levar centenas de milhares de linhas à
 *    frente, sem aviso e sem rasto. RESTRICT força quem apaga a lidar com o
 *    histórico de forma explícita, em vez de o perder por omissão.
 *
 * ── O que isto custa, e que é assumido ───────────────────────────────────────
 *
 * Apagar um utilizador passa a ser impossível sem apagar antes as sessões dele,
 * e HOJE NÃO EXISTE nenhum caminho na aplicação que o faça. Isto bloqueia
 * qualquer funcionalidade futura de eliminação de conta, incluindo pedidos de
 * RGPD — que numa app que guarda a localização de pessoas é matéria de quando,
 * não de se. Está registado em DIVIDA_TECNICA.md.
 *
 * A troca é deliberada: prefere-se um DELETE que falha alto a um DELETE que
 * apaga o histórico de segurança de alguém sem ninguém dar por isso.
 */

// [constraint, tabela, coluna, tabela referida, ação nova, ação antiga]
const FKS = [
  ['alerts_safe_zone_id_fkey', 'alerts', 'safe_zone_id', 'safe_zones', 'SET NULL', 'CASCADE'],
  ['sessions_user_id_fkey', 'sessions', 'user_id', 'users', 'RESTRICT', 'CASCADE'],
  ['sessions_fin_id_fkey', 'sessions', 'fin_id', 'fins', 'RESTRICT', 'CASCADE'],
  ['alerts_user_id_fkey', 'alerts', 'user_id', 'users', 'RESTRICT', 'CASCADE'],
]

/**
 * No Postgres não há `ALTER CONSTRAINT ... ON DELETE`: a única forma de mudar a
 * ação é largar a constraint e voltar a criá-la. Entre as duas instruções a FK
 * não está a ser imposta — daí correr tudo numa transação. O `ON UPDATE CASCADE`
 * é preservado tal como estava.
 */
const recriar = (queryInterface, [nome, tabela, coluna, referida, acao]) =>
  queryInterface.sequelize.query(`
    ALTER TABLE "${tabela}" DROP CONSTRAINT "${nome}";
    ALTER TABLE "${tabela}" ADD CONSTRAINT "${nome}"
      FOREIGN KEY ("${coluna}") REFERENCES "${referida}" ("id")
      ON UPDATE CASCADE ON DELETE ${acao};
  `)

export async function up({ context: { queryInterface } }) {
  await queryInterface.sequelize.transaction(async () => {
    for (const fk of FKS) await recriar(queryInterface, fk)
  })
}

export async function down({ context: { queryInterface } }) {
  await queryInterface.sequelize.transaction(async () => {
    // Repõe a ação antiga (o índice 5 de cada tuplo).
    for (const [nome, tabela, coluna, referida, , antiga] of FKS) {
      await recriar(queryInterface, [nome, tabela, coluna, referida, antiga])
    }
  })
}
