import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    include: ['tests/**/*.test.js'],
    globalSetup: ['./tests/setup/globalSetup.js'],
    setupFiles: ['./tests/setup/setupFile.js'],
    // Todos os ficheiros partilham a mesma base de dados de teste: têm de
    // correr em série, senão o TRUNCATE de um apaga os dados do outro.
    fileParallelism: false,
    pool: 'forks',
    poolOptions: { forks: { singleFork: true } },
    testTimeout: 20000,
    hookTimeout: 60000,
  },
})
