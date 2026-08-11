import './testEnv.js'
import { assertTestDatabase } from './testEnv.js'
import sequelize from '../../src/config/database.js'

// Ordem irrelevante — o CASCADE trata das FKs — mas mantém-se a ordem de
// dependência para o comando ser legível.
const TABLES = ['alerts', 'tracking_points', 'sessions', 'safe_zones', 'fins', 'users']

/** Estado limpo entre testes, sem o custo de recriar a base de dados. */
export async function truncateAll() {
  assertTestDatabase(sequelize.getDatabaseName())
  await sequelize.query(
    `TRUNCATE ${TABLES.map((t) => `"${t}"`).join(', ')} RESTART IDENTITY CASCADE`
  )
}

export async function closeDb() {
  await sequelize.close()
}

export { sequelize }
