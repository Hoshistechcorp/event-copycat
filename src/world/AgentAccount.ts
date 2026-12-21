export type Action =
  | 'email'
  | 'issue'
  | 'approve'
  | 'deny'
  | 'revoke'
  | 'mandate'
  | 'revokeMandate'
  | 'interests'

export function apiOrigin(value?: string) {
  if (!value) return ''
  try {
    const u = new URL(value)
    if (value !== u.origin && value !== u.origin + '/') return ''
    return u.protocol === 'https:' || (u.protocol === 'http:' && u.hostname === '127.0.0.1') ? u.origin : ''
  } catch {
    return ''
  }
}
export function paymentLink(value?: string) {
  if (!value) return ''
  try {
    const u = new URL(value)
    return !u.username &&
      !u.password &&
      [
        'https://checkout.stripe.com',
        'https://checkout.paystack.com',
        'https://checkout.flutterwave.com',
      ].includes(u.origin) &&
      u.protocol === 'https:'
      ? u.href
      : ''
  } catch {
    return ''
  }
}
export function minor(value: string, currency: string) {
  try {
    if (!(Intl as unknown as { supportedValuesOf(key: string): string[] }).supportedValuesOf('currency').includes(currency) || !/^\d{1,15}(?:\.\d+)?$/.test(value))
      return null
    const digits =
      new Intl.NumberFormat('en', { style: 'currency', currency }).resolvedOptions()
        .maximumFractionDigits ?? 2
    const [whole, fraction = ''] = value.split('.')
    const amount = Number(whole + fraction.padEnd(digits, '0'))
    return fraction.length <= digits && Number.isSafeInteger(amount) && amount > 0 ? amount : null
  } catch {
    return null
  }
}
export function money(amount: number, currency: string) {
  const fmt = new Intl.NumberFormat(undefined, { style: 'currency', currency, currencyDisplay: 'code' })
  return fmt.format(amount / 10 ** (fmt.resolvedOptions().maximumFractionDigits ?? 2))
}
export function parseInterests(raw: string) {
  const values = Array.from(
    new Set(
      raw
        .split(',')
        .map((v) => v.trim())
        .filter(Boolean),
    ),
  )
  if (values.length > 8 || values.some((v) => v.length > 32 || !/^\p{L}[\p{L}\p{M} &'-]*$/u.test(v)))
    return null
  return values
}
export async function account(
  base: string,
  token: string,
  action: Action | 'status',
  data?: Record<string, unknown>,
  signal?: AbortSignal,
) {
  if (
    !apiOrigin(base) ||
    !token ||
    ![
      'status',
      'issue',
      'revoke',
      'mandate',
      'revokeMandate',
      'approve',
      'deny',
      'interests',
      'email',
    ].includes(action)
  )
    throw Error('Sign in again to manage agents.')
  const response = await fetch(apiOrigin(base) + '/v1/agent-account/' + action, {
    method: action === 'status' ? 'GET' : 'POST',
    credentials: 'omit',
    redirect: 'error',
    cache: 'no-store',
    referrerPolicy: 'no-referrer',
    signal,
    headers: {
      Accept: 'application/json',
      Authorization: 'Bearer ' + token,
      ...(action === 'status' ? {} : { 'Content-Type': 'application/json' }),
    },
    body: action === 'status' ? undefined : JSON.stringify(data),
  })
  const result = await response.json()
  if (!response.ok || !result?.ok) {
    if (result?.code === 'MFA_REQUIRED')
      throw Error('Complete two-step verification before granting access.')
    if (response.status === 401) throw Error('Your session has expired. Sign in again.')
    throw Error(
      typeof result?.alternative === 'string'
        ? result.alternative.slice(0, 240)
        : 'Check your permissions and refresh before trying again.',
    )
  }
  return result.data
}
