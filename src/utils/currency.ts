export type InvoiceCurrency = 'USD' | 'VND'

const locale = 'vi-VN'
const decimalSeparator = new Intl.NumberFormat(locale)
  .formatToParts(1.1)
  .find((part) => part.type === 'decimal')?.value ?? ','

export function formatCurrencyAmount(
  value: string | number | null | undefined,
  currency: InvoiceCurrency | undefined,
) {
  if (!currency) return '—'
  const normalized = value == null ? '0' : String(value).trim()
  if (!/^-?\d+(?:\.\d{1,2})?$/.test(normalized)) return '—'

  const negative = normalized.startsWith('-')
  const unsigned = negative ? normalized.slice(1) : normalized
  const [whole, fraction = ''] = unsigned.split('.')
  const wholeValue = BigInt(whole || '0')
  const fractionDigits = currency === 'USD'
    ? fraction.padEnd(2, '0').slice(0, 2)
    : fraction.replace(/0+$/, '')
  const isZero = wholeValue === 0n && /^0*$/.test(fraction)
  const groupedWhole = new Intl.NumberFormat(locale, {
    maximumFractionDigits: 0,
  }).format(wholeValue)
  const number = `${negative && !isZero ? '-' : ''}${groupedWhole}${
    fractionDigits ? `${decimalSeparator}${fractionDigits}` : ''
  }`

  const parts = new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).formatToParts(1)
  const numericPartTypes = new Set(['integer', 'group'])
  const firstNumericPart = parts.findIndex((part) => part.type === 'integer')
  const lastNumericPart = parts.reduce(
    (lastIndex, part, index) => numericPartTypes.has(part.type) ? index : lastIndex,
    -1,
  )
  const prefix = parts.slice(0, firstNumericPart).map((part) => part.value).join('')
  const suffix = parts.slice(lastNumericPart + 1).map((part) => part.value).join('')

  return `${prefix}${number}${suffix}`
}
