import nodemailer from 'nodemailer'
import { prisma } from '@/lib/prisma'
import { decrypt } from '@/lib/crypto'
import { BRAND } from './brand'
import { LOGO_DATA_URI, SIGNATURE_DATA_URI } from './assets'
import { paypalQrPng } from './qr'

// SMTP-Versand für Quittungen. Nutzt die im MailCredential hinterlegten Zugangsdaten
// (bei GMX identisch zu IMAP), Host/Port getrennt konfigurierbar.

export interface SmtpConfig {
  host: string
  port: number
  user: string
  password: string
}

export async function getSmtpConfigForUser(userId: string): Promise<SmtpConfig | null> {
  const c = await prisma.mailCredential.findUnique({ where: { userId } })
  if (!c || !c.imapUser || !c.imapPassword) return null
  try {
    const user = c.smtpUser || c.imapUser
    const password = c.smtpPassword ? decrypt(c.smtpPassword) : decrypt(c.imapPassword)
    return { host: c.smtpHost, port: c.smtpPort, user, password }
  } catch {
    return null
  }
}

export const CID = { logo: 'logo@koerbee', signature: 'unterschrift@koerbee', qr: 'paypal-qr@koerbee' } as const

function esc(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

/** Persönliche Signatur für alle Mails von Imker.KoerBee@gmx.de. */
export function signatureHtml(): string {
  return `
<div style="margin-top:28px;padding-top:16px;border-top:2px solid #f59e0b;font-family:Arial,Helvetica,sans-serif;font-size:14px;color:#44403c;line-height:1.6">
  <div>Süße Grüße aus Hüttenberg 🐝</div>
  <div style="font-weight:bold;color:#1c1917;margin-top:6px">${BRAND.owner}</div>
  <div>${BRAND.name} – <em>Frisch vom Stock. Honig direkt vom Imker.</em></div>
  <div style="margin-top:8px">
    🛒 <a href="${BRAND.shopUrl}" style="color:#b45309">Zum Honig-Shop</a>
    &nbsp;·&nbsp; 🌐 <a href="${BRAND.siteUrl}" style="color:#b45309">${BRAND.siteUrl.replace('https://', '')}</a><br>
    💛 Bezahlen per PayPal: <a href="${BRAND.paypalMeUrl}" style="color:#b45309">${BRAND.paypalMeUrl.replace('https://', '')}</a>
  </div>
</div>`
}

export function signatureText(): string {
  return [
    '',
    '--',
    'Süße Grüße aus Hüttenberg 🐝',
    `${BRAND.owner} · ${BRAND.name}`,
    'Frisch vom Stock. Honig direkt vom Imker.',
    `Shop: ${BRAND.shopUrl} · Web: ${BRAND.siteUrl}`,
    `PayPal: ${BRAND.paypalMeUrl}`,
  ].join('\n')
}

/** Setzt Anrede oberhalb und Signatur unterhalb der Quittung in deren HTML-Dokument ein. */
export function composeReceiptMailBody(receiptHtml: string, customerName?: string | null): string {
  const hello = `<p style="font-family:Arial,Helvetica,sans-serif;font-size:14px;color:#44403c;max-width:480px;margin:16px auto 0;line-height:1.6">
    Hallo${customerName ? ' ' + esc(customerName) : ''},<br>vielen Dank für deinen Einkauf! Deine Quittung findest du hier und zusätzlich als Anhang.</p>`
  const sig = `<div style="max-width:480px;margin:0 auto 32px">${signatureHtml()}</div>`
  return receiptHtml
    .replace(/(<body[^>]*>)/, `$1${hello}`)
    .replace('</body>', `${sig}</body>`)
}

function dataUriToBuffer(uri: string): Buffer {
  return Buffer.from(uri.slice(uri.indexOf(',') + 1), 'base64')
}

export async function inlineImageAttachments() {
  return [
    { filename: 'logo.png', content: dataUriToBuffer(LOGO_DATA_URI), cid: CID.logo, contentDisposition: 'inline' as const },
    { filename: 'unterschrift.png', content: dataUriToBuffer(SIGNATURE_DATA_URI), cid: CID.signature, contentDisposition: 'inline' as const },
    { filename: 'paypal-qr.png', content: await paypalQrPng(), cid: CID.qr, contentDisposition: 'inline' as const },
  ]
}

export interface SendReceiptArgs {
  cfg: SmtpConfig
  to: string
  subject: string
  /** Mail-Body (Bilder per cid). */
  bodyHtml: string
  /** Eigenständige Quittung (Data-URIs) als Anhang. */
  attachmentHtml: string
  fileName: string
  senderName?: string
}

/** Verschickt die Quittung als HTML-Mail inkl. HTML-Datei-Anhang und Signatur. */
export async function sendReceiptMail(args: SendReceiptArgs): Promise<void> {
  const { cfg, to, subject, bodyHtml, attachmentHtml, fileName, senderName } = args
  const transporter = nodemailer.createTransport({
    host: cfg.host,
    port: cfg.port,
    secure: cfg.port === 465, // 465 = SSL, sonst STARTTLS (587)
    requireTLS: cfg.port !== 465,
    auth: { user: cfg.user, pass: cfg.password },
  })

  await transporter.sendMail({
    from: senderName ? `"${senderName}" <${cfg.user}>` : cfg.user,
    to,
    subject,
    text: 'Im Anhang findest du deine Quittung. Vielen Dank für deinen Einkauf!\n' + signatureText(),
    html: bodyHtml,
    attachments: [
      { filename: fileName, content: attachmentHtml, contentType: 'text/html; charset=utf-8' },
      ...(await inlineImageAttachments()),
    ],
  })
}
