export const categories = ['Music', 'Arts', 'Food', 'Social', 'Sport', 'Business', 'Other']
export const quantity = (value: unknown, fallback: number) => {
  const n = Number(value)
  return Number.isSafeInteger(n) && n > 0 && n <= 1000000 ? n : fallback
}

// Never merge unreviewed fields such as prices, publication, age or sponsor consent.
export function proposedPlan(value: unknown, id: string | null, cities: string[]) {
  if (!id || typeof value !== 'object' || !value) return null
  const fields = value as Record<string, unknown>
  if (typeof fields.proposalId !== 'string' || fields.proposalId !== id) return null
  const city = cities.find((n) => n.toLowerCase() === String(fields.city).trim().toLowerCase())
  if (!city) return null
  const budget = Number(fields.budget)
  return {
    city,
    title: typeof fields.title === 'string' ? fields.title.trim().slice(0, 88) : '',
    category:
      categories.find((x) => x.toLowerCase() === String(fields.category).trim().toLowerCase()) || 'Other',
    capacity: quantity(fields.capacity, 50),
    budget: Number.isFinite(budget) && budget >= 0 && budget <= 1e12 ? budget : 0,
  }
}
