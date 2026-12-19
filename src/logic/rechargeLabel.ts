import type { RechargeAmount, ResourceRechargePolicy } from './classEngine/types.ts'

function restClause(amount: RechargeAmount, unit: string): string | null {
  if (amount === 'all') return `regain all expended ${unit}`
  if (amount === 'one') return 'regain one use'
  if (typeof amount === 'number' && amount > 0) return `regain up to ${amount} expended ${unit}`
  return null
}

/**
 * Player-facing recharge text. `unit` names what is regained (for example
 * "Sorcery Points"); it only appears when a rest restores a partial amount.
 */
export function rechargeLabel(recharge: Pick<ResourceRechargePolicy, 'short' | 'long'>, unit = 'uses'): string {
  const { short, long } = recharge
  if (typeof short === 'number' || typeof long === 'number') {
    const parts: string[] = []
    const shortClause = restClause(short, unit)
    const longClause = restClause(long, unit)
    if (shortClause) parts.push(`Short rest: ${shortClause}`)
    if (longClause) parts.push(`Long rest: ${longClause}`)
    return parts.length ? parts.join('. ') : 'Does not restore automatically'
  }
  if (short === 'all' && long === 'all') return 'Restores on a short or long rest'
  if (short === 'one' && long === 'all') return 'Regains one use on a short rest; restores all on a long rest'
  if (short === 'all') return 'Restores on a short rest'
  if (long === 'all') return 'Restores on a long rest'
  if (short === 'one') return 'Regains one use on a short rest'
  return 'Does not restore automatically'
}
