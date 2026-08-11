import { Sequelize, QueryTypes } from 'sequelize'

// Sem fallback na password: `|| 'password123'` era uma credencial efetiva
// commitada (relatórios_análise/03-seguranca.md § F3). Se DB_PASSWORD não
// estiver definida, é melhor falhar a ligar do que ligar com um segredo que
// está no repositório. O nome da base e o utilizador mantêm defaults — não são
// segredos.
const sequelize = new Sequelize(
  process.env.DB_NAME || 'trackerfin',
  process.env.DB_USER || 'postgres',
  process.env.DB_PASSWORD,
  {
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT) || 5432,
    dialect: 'postgres',
    logging: process.env.NODE_ENV === 'development' ? console.log : false,
    pool: {
      max: 10,
      min: 0,
      acquire: 30000,
      idle: 10000,
    },
  }
)

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

/**
 * Em produção o schema é gerido EXCLUSIVAMENTE por migrations (ver MIGRATIONS.md).
 * Confirma que já foi aplicada pelo menos uma migration; sem isso o servidor
 * arrancaria contra uma base de dados vazia e só rebentaria mais tarde, na
 * primeira query. Devolve o número de migrations aplicadas, ou null se a tabela
 * SequelizeMeta nem sequer existir.
 */
const countAppliedMigrations = async () => {
  // Duas etapas de propósito: o Postgres planeia a subquery mesmo quando o WHERE
  // é falso, por isso não dá para guardar o count com to_regclass no mesmo SELECT.
  const [existsRow] = await sequelize.query(
    `SELECT to_regclass('public."SequelizeMeta"') IS NOT NULL AS present`,
    { type: QueryTypes.SELECT }
  )
  if (!existsRow?.present) return null

  const [row] = await sequelize.query(`SELECT count(*)::int AS applied FROM "SequelizeMeta"`, {
    type: QueryTypes.SELECT,
  })
  return row.applied
}

const connectWithRetry = async () => {
  const maxRetries = 10
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      await sequelize.authenticate()
      console.log('✅ PostgreSQL Connected')
      return
    } catch (error) {
      console.log(`⏳ Database not ready (attempt ${attempt}/${maxRetries}): ${error.message}`)
      if (attempt === maxRetries) {
        console.error('❌ Could not connect to PostgreSQL after all retries')
        process.exit(1)
      }
      await sleep(3000)
    }
  }
}

export const connectDB = async ({ sync = true } = {}) => {
  await connectWithRetry()

  // Produção: nunca sync(), nem sequer sem alter. As migrations são o único
  // mecanismo de evolução do schema — o sync() é não-versionado, não-reversível
  // e com colunas PostGIS chega a falhar ou a duplicar índices.
  if (process.env.NODE_ENV === 'production') {
    const applied = await countAppliedMigrations()
    if (applied === null || applied === 0) {
      console.error('❌ Base de dados sem migrations aplicadas — o servidor não pode arrancar em produção.')
      console.error('   Corre `npm run migrate` antes de iniciar o servidor (ver backend/MIGRATIONS.md).')
      process.exit(1)
    }
    console.log(`🔒 Schema gerido por migrations (${applied} aplicada(s)) — sync desativado em produção`)
    return
  }

  // Desenvolvimento (comportamento inalterado): sync cria as tabelas em falta e,
  // se DB_SYNC_ALTER !== 'false', ajusta as existentes.
  // Scripts que só leem/escrevem dados (ex.: seed:admin) passam { sync: false }.
  if (sync) {
    const alter = process.env.NODE_ENV === 'development' && process.env.DB_SYNC_ALTER !== 'false'
    await sequelize.sync({ alter })
    console.log('✅ Database tables synced')
  }
}

export default sequelize
