jest.mock('@/lib/receipt/assets', () => ({ LOGO_DATA_URI: '', SIGNATURE_DATA_URI: '' }))
import { formatReceiptNumber, renderSaleReceipt } from '@/lib/receipt/render'

describe('Quittung: Zeitzone Europe/Berlin', () => {
  it('31.12. 23:30 UTC ist in Berlin bereits 2027', () => {
    expect(formatReceiptNumber(7, new Date('2026-12-31T23:30:00Z'))).toBe('2027-0007')
  })
  it('Jahreswechsel in Winterzeit: 31.12. 22:59 UTC bleibt 2026', () => {
    expect(formatReceiptNumber(1, new Date('2026-12-31T22:59:00Z'))).toBe('2026-0001')
  })
  it('zeigt das Berliner Datum 01.01.2027 an', () => {
    const html = renderSaleReceipt({
      number: 7, date: new Date('2026-12-31T23:30:00Z'), items: [], total: 0, paymentMethod: 'bar',
    })
    expect(html).toContain('01.01.2027')
    expect(html).toContain('2027-0007')
  })
})

describe('Quittung: Kontakt & PayPal', () => {
  const base = { number: 1, date: new Date('2026-12-01T10:00:00Z'), items: [], total: 0, paymentMethod: 'bar' as const }
  it('enthält Webseite, PayPal-Adresse und paypal.me-Link', () => {
    const html = renderSaleReceipt(base)
    expect(html).toContain('https://koerbee.de')
    expect(html).toContain('thomas.koerbe@gmx.de')
    expect(html).toContain('https://paypal.me/KoerBee')
  })
  it('bindet den QR-Code nur mit Quelle ein und kann den Druck-Button ausblenden', () => {
    expect(renderSaleReceipt(base)).not.toContain('class="qr"')
    const html = renderSaleReceipt(base, { qrSrc: 'cid:qr', hideToolbar: true })
    expect(html).toContain('src="cid:qr"')
    expect(html).not.toContain('window.print()')
  })
})
