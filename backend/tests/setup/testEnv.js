/**
 * Ambiente de teste. Este módulo tem de ser importado ANTES de qualquer coisa
 * vinda de src/, porque a instância Sequelize é construída no import de
 * src/config/database.js a partir de process.env.
 */

export const TEST_DB_NAME = process.env.TEST_DB_NAME || 'trackerfin_test'

/**
 * Salvaguarda: nada neste ficheiro pode ser apontado a uma base de dados que
 * não termine em "_test". O globalSetup faz DROP DATABASE e o beforeEach faz
 * TRUNCATE — um .env mal carregado apontado a `trackerfin` destruiria os dados
 * de desenvolvimento. Preferimos rebentar com uma mensagem clara.
 */
export const assertTestDatabase = (name) => {
  if (typeof name !== 'string' || !name.endsWith('_test')) {
    throw new Error(
      `Operação destrutiva recusada: a base de dados alvo é "${name}", que não termina em "_test".\n` +
        `Os testes só podem apagar/limpar bases de dados de teste. Verifica DB_NAME/TEST_DB_NAME.`
    )
  }
}

assertTestDatabase(TEST_DB_NAME)

process.env.NODE_ENV = 'test'
process.env.DB_NAME = TEST_DB_NAME
process.env.DB_HOST = process.env.DB_HOST || 'localhost'
process.env.DB_PORT = process.env.DB_PORT || '5432'
process.env.DB_USER = process.env.DB_USER || 'postgres'
process.env.DB_PASSWORD = process.env.DB_PASSWORD || 'password123'

// Segredos fortes o suficiente para o validateSecrets não gritar (e para o
// endpoint M2M aceitar a chave). Valores fixos: os testes precisam de assinar
// tokens com o mesmo segredo que o servidor verifica.
process.env.JWT_SECRET = 'test_jwt_secret_com_mais_de_32_caracteres_para_os_testes'
process.env.JWT_EXPIRES_IN = '24h'
process.env.M2M_API_KEY = 'test_m2m_api_key_para_os_testes'

// Sem SMTP → o notifier apenas regista no log, nunca tenta enviar email.
delete process.env.SMTP_HOST

// Teto da ingestão baixado para os testes: em produção são 60 pedidos/min por
// quilha (ver middleware/rateLimiters.js), o que exigiria 61 pedidos reais para
// exercitar o 429. Nenhum teste faz mais de 2 envios com a mesma quilha, e o
// setupFile repõe os contadores entre casos, portanto 5 é seguro.
process.env.M2M_RATE_LIMIT_MAX = process.env.M2M_RATE_LIMIT_MAX || '5'

// Teto das chamadas ao IPMA (5 s em produção). Baixado para o teste do IPMA
// pendurado não gastar 5 segundos à espera do AbortSignal.
process.env.IPMA_TIMEOUT_MS = process.env.IPMA_TIMEOUT_MS || '300'

export const maintenanceDbConfig = {
  host: process.env.DB_HOST,
  port: parseInt(process.env.DB_PORT),
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: 'postgres',
}
