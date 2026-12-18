import QRCode from 'qrcode'
import { BRAND } from './brand'

let cached: Buffer | null = null

/** QR-Code (PNG) zu paypal.me/KoerBee – ändert sich nie, daher gecacht. */
export async function paypalQrPng(): Promise<Buffer> {
  if (!cached) {
    cached = await QRCode.toBuffer(BRAND.paypalMeUrl, { width: 240, margin: 1, errorCorrectionLevel: 'M' })
  }
  return cached
}

export async function paypalQrDataUri(): Promise<string> {
  return `data:image/png;base64,${(await paypalQrPng()).toString('base64')}`
}
