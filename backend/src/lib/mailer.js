import nodemailer from 'nodemailer'
import { config } from '../config.js'

let transport

// One place that sends email, so tests can replace `mailer.send` (like googleAuth.verify).
export const mailer = {
  async send({ to, subject, text }) {
    if (!config.smtp.host) {
      if (config.isProd) throw new Error('Email is not configured: set SMTP_HOST, SMTP_USER and SMTP_PASS')
      // Development without SMTP: show the email here so the flow can still be tried.
      console.log(`\n[dev email, not sent] to: ${to}\nsubject: ${subject}\n${text}\n`)
      return
    }
    transport ??= nodemailer.createTransport({
      host: config.smtp.host,
      port: config.smtp.port,
      secure: config.smtp.port === 465,
      auth: config.smtp.user ? { user: config.smtp.user, pass: config.smtp.pass } : undefined,
    })
    await transport.sendMail({ from: config.smtp.from, to, subject, text })
  },
}
