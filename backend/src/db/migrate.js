#!/usr/bin/env node
/**
 * CLI de migrations.
 *
 *   npm run migrate           → aplica todas as migrations pendentes
 *   npm run migrate:undo      → reverte a última migration aplicada
 *   npm run migrate:status    → lista aplicadas e pendentes
 *
 * Ver backend/MIGRATIONS.md.
 */
import dotenv from 'dotenv'

dotenv.config()

const umzug = (await import('./umzug.js')).default
const sequelize = (await import('../config/database.js')).default

const command = process.argv[2] || 'up'

try {
  await sequelize.authenticate()

  switch (command) {
    case 'up': {
      const applied = await umzug.up()
      if (applied.length === 0) console.log('✅ Sem migrations pendentes — schema já atualizado.')
      else console.log(`✅ ${applied.length} migration(s) aplicada(s).`)
      break
    }

    case 'down': {
      const reverted = await umzug.down()
      if (reverted.length === 0) console.log('ℹ️  Nada para reverter.')
      else console.log(`↩️  Revertida: ${reverted.map((m) => m.name).join(', ')}`)
      break
    }

    case 'status': {
      const [executed, pending] = await Promise.all([umzug.executed(), umzug.pending()])
      console.log(`\nBase de dados: ${sequelize.getDatabaseName()}\n`)
      console.log(`Aplicadas (${executed.length}):`)
      for (const m of executed) console.log(`  ✔ ${m.name}`)
      if (executed.length === 0) console.log('  (nenhuma)')
      console.log(`\nPendentes (${pending.length}):`)
      for (const m of pending) console.log(`  · ${m.name}`)
      if (pending.length === 0) console.log('  (nenhuma)')
      console.log()
      break
    }

    default:
      console.error(`Comando desconhecido: "${command}". Usa up | down | status.`)
      process.exitCode = 1
  }
} catch (error) {
  console.error(`❌ Migration falhou: ${error.message}`)
  if (error.original) console.error(`   ${error.original.message}`)
  process.exitCode = 1
} finally {
  await sequelize.close()
}
