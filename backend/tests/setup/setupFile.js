import './testEnv.js'
import { beforeEach, afterAll } from 'vitest'
import { truncateAll, closeDb } from './testDb.js'
import { resetRateLimiters } from '../../src/middleware/rateLimiters.js'

beforeEach(async () => {
  await truncateAll()
  // Os contadores de rate limit vivem na memória do processo, não na BD: sem
  // isto, os pedidos de um teste contariam contra o balde do teste seguinte.
  await resetRateLimiters()
})

afterAll(async () => {
  await closeDb()
})
