export const marketBase = (raw: string) => {
  try {
    const u = new URL(raw)
    if (u.search || u.hash || u.username || u.password) return ''
    if (
      u.protocol !== 'https:' &&
      !(u.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(u.hostname))
    )
      return ''
    return u.href.replace(/\/$/, '') + '/v1/'
  } catch {
    return ''
  }
}
export const factor = (code: string) =>
  10 **
  (new Intl.NumberFormat('en', { style: 'currency', currency: code }).resolvedOptions()
    .maximumFractionDigits ?? 2)
export const toMinor = (amount: string, currency: string) => Math.round(Number(amount) * factor(currency))
