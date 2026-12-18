jest.mock('@/lib/receipt/assets', () => ({ LOGO_DATA_URI: 'data:image/png;base64,AA==', SIGNATURE_DATA_URI: 'data:image/png;base64,AA==' }))
jest.mock('@/lib/prisma', () => ({ prisma: {} }))
jest.mock('@/lib/crypto', () => ({ decrypt: (s: string) => s }))
import { composeReceiptMailBody, signatureHtml, signatureText } from '@/lib/receipt/mail'

describe('Quittungs-Mail: Signatur', () => {
  it('Signatur enthält Shop-, Web- und PayPal-Link', () => {
    const h = signatureHtml()
    expect(h).toContain('https://koerbee.de/shop')
    expect(h).toContain('https://paypal.me/KoerBee')
    expect(signatureText()).toContain('https://koerbee.de/shop')
  })
  it('setzt Anrede (escaped) vor und Signatur hinter die Quittung', () => {
    const out = composeReceiptMailBody('<html><body><div>Q</div></body></html>', 'Laden <b>X</b>')
    expect(out).toContain('Hallo Laden &lt;b&gt;X&lt;/b&gt;')
    expect(out.indexOf('<body>')).toBeLessThan(out.indexOf('Hallo'))
    expect(out.indexOf('<div>Q</div>')).toBeLessThan(out.indexOf('Süße Grüße'))
  })
})
