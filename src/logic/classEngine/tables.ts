/** Highest table entry whose key is at most `level`. */
export function valueAtMinLevel<T>(table: Record<number, T>, level: number): T | null {
  let value: T | null = null
  const keys = Object.keys(table)
    .map(Number)
    .filter((key) => Number.isFinite(key))
    .sort((a, b) => a - b)
  for (const key of keys) {
    if (level >= key) value = table[key] ?? value
  }
  return value
}

export function numericTable(value: unknown): Record<number, number> | null {
  if (!value || typeof value !== 'object') return null
  const table: Record<number, number> = {}
  for (const [rawKey, rawValue] of Object.entries(value as Record<string, unknown>)) {
    const key = Number(rawKey)
    if (!Number.isFinite(key) || typeof rawValue !== 'number' || !Number.isFinite(rawValue)) continue
    table[key] = rawValue
  }
  return Object.keys(table).length ? table : null
}

export function stringTable(value: unknown): Record<number, string> | null {
  if (!value || typeof value !== 'object') return null
  const table: Record<number, string> = {}
  for (const [rawKey, rawValue] of Object.entries(value as Record<string, unknown>)) {
    const key = Number(rawKey)
    if (!Number.isFinite(key) || typeof rawValue !== 'string' || !rawValue) continue
    table[key] = rawValue
  }
  return Object.keys(table).length ? table : null
}
