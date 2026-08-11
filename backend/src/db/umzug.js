import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { Sequelize } from 'sequelize'
import { Umzug, SequelizeStorage } from 'umzug'
import defaultSequelize from '../config/database.js'

/**
 * Instância Umzug partilhada pelo CLI (`npm run migrate`) e pelos testes.
 *
 * Escolheu-se Umzug em vez de sequelize-cli porque o backend é ESM
 * ("type": "module") e o Umzug carrega migrations por `import()` dinâmico,
 * reutilizando a instância Sequelize já configurada em src/config/database.js
 * (uma só fonte de verdade para as credenciais). O estado é guardado na tabela
 * `SequelizeMeta`, a mesma que o sequelize-cli usaria.
 *
 * Cada migration exporta `up({ context })` e `down({ context })`, onde
 * `context` é `{ queryInterface, Sequelize }`.
 */

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const MIGRATIONS_DIR = path.resolve(__dirname, '../../migrations')

export const createUmzug = (sequelize = defaultSequelize) =>
  new Umzug({
    migrations: {
      glob: ['*.js', { cwd: MIGRATIONS_DIR }],
    },
    context: {
      queryInterface: sequelize.getQueryInterface(),
      Sequelize,
    },
    storage: new SequelizeStorage({ sequelize }),
    logger: console,
  })

export default createUmzug()
