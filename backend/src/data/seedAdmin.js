/**
 * Bootstrap do primeiro administrador — reproduzível e idempotente.
 *
 * Cria (ou promove) uma conta admin a partir de variáveis de ambiente,
 * para não ser preciso mexer na base de dados à mão em cada máquina.
 *
 * Uso:
 *   ADMIN_EMAIL=admin@trackerfin.app ADMIN_PASSWORD=umaPassForte ADMIN_NAME="Admin" \
 *     npm run seed:admin
 *
 * Em Docker:
 *   docker compose exec -e ADMIN_EMAIL=... -e ADMIN_PASSWORD=... backend npm run seed:admin
 *
 * Comportamento:
 *   - Sem ADMIN_EMAIL/ADMIN_PASSWORD → aborta (nunca cria admin com password por omissão).
 *   - Email inexistente → cria conta admin (aprovada e ativa). A password é passada em claro
 *     e fica com hash pelo hook beforeCreate do modelo.
 *   - Email já existente → PROMOVE a admin (role/isApproved/isActive) sem tocar na password,
 *     a menos que ADMIN_RESET_PASSWORD=true seja passado explicitamente.
 */
import dotenv from 'dotenv'
import sequelize, { connectDB } from '../config/database.js'
import { User } from '../models/index.js'

dotenv.config()

const fail = (msg) => {
  console.error(`❌ seed:admin — ${msg}`)
  process.exit(1)
}

async function seedAdmin() {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase()
  const password = process.env.ADMIN_PASSWORD
  const name = process.env.ADMIN_NAME?.trim() || 'Administrador'
  const resetPassword = process.env.ADMIN_RESET_PASSWORD === 'true'

  if (!email || !password) {
    fail('define ADMIN_EMAIL e ADMIN_PASSWORD no ambiente antes de correr.')
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    fail(`ADMIN_EMAIL inválido: "${email}"`)
  }
  if (password.length < 6) {
    fail('ADMIN_PASSWORD tem de ter pelo menos 6 caracteres.')
  }

  // Liga à BD (com retry) mas NÃO sincroniza schema — as tabelas já existem.
  await connectDB({ sync: false })

  const existing = await User.findOne({ where: { email } })

  if (!existing) {
    const admin = await User.create({
      name,
      email,
      password, // hashed pelo hook beforeCreate
      role: 'admin',
      isApproved: true,
      isActive: true,
    })
    console.log(`✅ Admin criado: ${admin.email} (id ${admin.id})`)
  } else {
    const changes = {}
    if (existing.role !== 'admin') changes.role = 'admin'
    if (!existing.isApproved) changes.isApproved = true
    if (!existing.isActive) changes.isActive = true
    if (resetPassword) changes.password = password // re-hashed pelo hook beforeUpdate

    if (Object.keys(changes).length === 0) {
      console.log(`ℹ️  ${existing.email} (id ${existing.id}) já é admin ativo — nada a fazer.`)
    } else {
      await existing.update(changes)
      const what = Object.keys(changes).join(', ')
      console.log(`✅ Conta existente atualizada: ${existing.email} (id ${existing.id}) — ${what}`)
      if (!resetPassword) {
        console.log('   (password mantida; usa ADMIN_RESET_PASSWORD=true para a redefinir)')
      }
    }
  }

  await sequelize.close()
  process.exit(0)
}

seedAdmin().catch((err) => {
  console.error('❌ seed:admin — erro inesperado:', err.message)
  process.exit(1)
})
