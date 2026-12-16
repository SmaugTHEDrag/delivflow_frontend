import { describe, expect, it } from 'vitest'
import { formatCurrencyAmount } from './currency'

describe('formatCurrencyAmount', () => {
  it('formats VND with the Vietnamese locale and preserves fractional values', () => {
    expect(formatCurrencyAmount('1250000.00', 'VND')).toBe('1.250.000 ₫')
    expect(formatCurrencyAmount('1250000.50', 'VND')).toBe('1.250.000,5 ₫')
  })

  it('keeps historical USD values distinct and exact', () => {
    expect(formatCurrencyAmount('1250.5', 'USD')).toBe('1.250,50 US$')
    expect(formatCurrencyAmount('99999999999999999.99', 'USD'))
      .toBe('99.999.999.999.999.999,99 US$')
  })

  it('does not assume VND when the invoice currency is missing', () => {
    expect(formatCurrencyAmount('1250000', undefined)).toBe('—')
  })
})
