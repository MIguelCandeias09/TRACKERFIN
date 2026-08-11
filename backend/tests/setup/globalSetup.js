import pg from 'pg'
import { TEST_DB_NAME, assertTestDatabase, maintenanceDbConfig } from './testEnv.js'

/**
 * Corre uma vez por corrida de testes: recria a base de dados efémera e aplica
 * as migrations. Aplicar as migrations (em vez de sync()) é intencional — é o
 * que valida na prática que a Parte A produz um schema utilizável.
 */
export async function setup() {
  assertTestDatabase(TEST_DB_NAME)

  const client = new pg.Client(maintenanceDbConfig)
  await client.connect()
  try {
    // WITH (FORCE) derruba ligações penduradas de uma corrida anterior (PG 13+).
    await client.query(`DROP DATABASE IF EXISTS "${TEST_DB_NAME}" WITH (FORCE)`)
    await client.query(`CREATE DATABASE "${TEST_DB_NAME}"`)
  } finally {
    await client.end()
  }

  const sequelize = (await import('../../src/config/database.js')).default
  const { createUmzug } = await import('../../src/db/umzug.js')

  const umzug = createUmzug(sequelize)
  umzug.options.logger = undefined // silencia o log de migrations no output dos testes
  const applied = await umzug.up()

  if (applied.length === 0) {
    throw new Error('Nenhuma migration aplicada à base de dados de teste — a pasta migrations/ está vazia?')
  }

  await sequelize.close()
  console.log(`\n🧪 ${TEST_DB_NAME}: ${applied.length} migration(s) aplicada(s)\n`)
}
