import nodemailer from 'nodemailer'

/**
 * Envio de notificações de emergência (email ao contacto de emergência).
 *
 * Configuração via env (opcional — sem SMTP configurado, apenas regista no log):
 *   SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_FROM
 */

let transporter = null

const isSmtpConfigured = () => !!process.env.SMTP_HOST

const getTransporter = () => {
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: parseInt(process.env.SMTP_PORT) || 587,
      secure: parseInt(process.env.SMTP_PORT) === 465,
      auth: process.env.SMTP_USER
        ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
        : undefined,
    })
  }
  return transporter
}

/**
 * Notifica o contacto de emergência do utilizador quando este entra
 * numa zona de perigo. Nunca lança erro — falhas de envio não podem
 * interromper o fluxo de tracking.
 */
export const notifyEmergencyContact = async (user, zone, { latitude, longitude }) => {
  if (!user?.emergencyContactEmail) return
  if (!user.notificationsEnabled) return

  const mapsLink = `https://www.google.com/maps?q=${latitude},${longitude}`
  const subject = `⚠️ TrackerFin: ${user.name} entrou numa zona de perigo`
  const text =
    `Alerta TrackerFin\n\n` +
    `${user.name} entrou na zona de perigo "${zone.name}" durante uma sessão de surf.\n\n` +
    `Última posição conhecida: ${latitude.toFixed(5)}, ${longitude.toFixed(5)}\n` +
    `Ver no mapa: ${mapsLink}\n\n` +
    `Este alerta foi enviado automaticamente porque está registado como contacto de emergência de ${user.name}.`

  if (!isSmtpConfigured()) {
    console.warn(
      `📧 [notifier] SMTP não configurado — email de emergência NÃO enviado para ${user.emergencyContactEmail} (zona "${zone.name}")`
    )
    return
  }

  try {
    await getTransporter().sendMail({
      from: process.env.SMTP_FROM || 'TrackerFin <no-reply@trackerfin.app>',
      to: user.emergencyContactEmail,
      subject,
      text,
    })
    console.log(`📧 [notifier] Email de emergência enviado para ${user.emergencyContactEmail}`)
  } catch (err) {
    console.error(`❌ [notifier] Falha ao enviar email de emergência: ${err.message}`)
  }
}
