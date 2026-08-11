import './testEnv.js'
import { beforeEach, afterAll } from 'vitest'
import { truncateAll, closeDb } from './testDb.js'

beforeEach(async () => {
  await truncateAll()
})

afterAll(async () => {
  await closeDb()
})
