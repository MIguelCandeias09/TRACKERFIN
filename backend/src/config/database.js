import { Sequelize } from 'sequelize'

const sequelize = new Sequelize(
  process.env.DB_NAME || 'trackerfin',
  process.env.DB_USER || 'postgres',
  process.env.DB_PASSWORD || 'password123',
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

export const connectDB = async () => {
  const maxRetries = 10
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      await sequelize.authenticate()
      console.log('✅ PostgreSQL Connected')

      // Sync all models (creates tables if they don't exist)
      await sequelize.sync({ alter: process.env.NODE_ENV === 'development' })
      console.log('✅ Database tables synced')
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

export default sequelize
