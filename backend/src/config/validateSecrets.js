/**
 * Validação de segredos no arranque.
 *
 * Em produção (NODE_ENV=production) o servidor RECUSA arrancar se algum segredo
 * crítico estiver em falta, for um valor por omissão conhecido, ou for demasiado
 * curto. Em desenvolvimento, os mesmos problemas são apenas avisos — o dev local
 * continua a funcionar com os valores de exemplo.
 *
 * Isto fecha o buraco de "segredos previsíveis em produção":
 * um JWT_SECRET conhecido permitiria forjar tokens de qualquer utilizador.
 */

// Valores que já circularam no repositório/exemplos — nunca aceitáveis em produção.
const KNOWN_WEAK = new Set([
  'dev_secret_change_in_production',
  'your_super_secret_key_change_in_production',
  'dev_m2m_key_change_in_production',
  'your_m2m_api_key_change_in_production',
  'changeme',
  'secret',
  'password',
  'password123',
  'postgres',
])

const isWeak = (val, minLen) => KNOWN_WEAK.has(val) || val.length < minLen

/**
 * @param {object} env  normalmente process.env
 * @returns {{ fatal: string[], warnings: string[], isProd: boolean }}
 */
export function validateSecrets(env = process.env) {
  const isProd = env.NODE_ENV === 'production'
  const fatal = []
  const warnings = []

  const require_ = (name, minLen) => {
    const val = env[name]
    if (!val) {
      // JWT_SECRET é sempre fatal (sem ele o auth nem funciona); os restantes só em produção.
      if (name === 'JWT_SECRET' || isProd) fatal.push(`${name} não está definido.`)
      else warnings.push(`${name} não está definido — funcionalidade dependente vai falhar.`)
      return
    }
    if (isWeak(val, minLen)) {
      const why = KNOWN_WEAK.has(val)
        ? 'é um valor por omissão conhecido'
        : `é demasiado curto (< ${minLen} caracteres)`
      if (isProd) fatal.push(`${name} ${why} — define um segredo forte em produção.`)
      else warnings.push(`${name} ${why} (tolerado em desenvolvimento).`)
    }
  }

  require_('JWT_SECRET', 32)
  require_('M2M_API_KEY', 16)

  // DB_PASSWORD só é crítico em produção (em dev usa-se o valor do compose).
  const dbp = env.DB_PASSWORD
  if (isProd && (!dbp || KNOWN_WEAK.has(dbp))) {
    fatal.push('DB_PASSWORD não está definido ou é um valor conhecido — define uma password forte em produção.')
  }

  return { fatal, warnings, isProd }
}
