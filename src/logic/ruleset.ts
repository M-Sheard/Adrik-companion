import { classCatalog } from '../data/classCatalog.ts'
import type { RulesetId } from '../types.ts'
import { RULESET_2014_5E, RULESET_2024_5E } from '../types.ts'

/** New characters use 2014 unless the player explicitly chooses 2024. */
export const DEFAULT_NEW_CHARACTER_RULESET: RulesetId = RULESET_2014_5E

/** Legacy files and Adrik: missing ruleset means 2014. */
export const LEGACY_RULESET: RulesetId = RULESET_2014_5E

export const RULESET_LABELS: Record<RulesetId, string> = {
  [RULESET_2014_5E]: 'D&D 5e 2014',
  [RULESET_2024_5E]: 'D&D 5e 2024',
}

export function isRulesetId(value: string): value is RulesetId {
  return value === RULESET_2014_5E || value === RULESET_2024_5E
}

export function rulesetLabel(ruleset: RulesetId): string {
  return RULESET_LABELS[ruleset]
}

export type ParsedRuleset =
  | { ok: true; ruleset: RulesetId; source: 'explicit' | 'legacy-default' }
  | { ok: false; error: string }

/**
 * Missing / empty → 2014 (legacy). Known ids → themselves.
 * Any other present value is an error; never coerce it to 2014.
 */
export function parseRulesetField(value: unknown): ParsedRuleset {
  if (value == null || value === '') {
    return { ok: true, ruleset: LEGACY_RULESET, source: 'legacy-default' }
  }
  if (typeof value !== 'string') {
    return {
      ok: false,
      error: `Unsupported ruleset value (${typeof value}). This app supports ${RULESET_2014_5E} and ${RULESET_2024_5E}. The character was not converted.`,
    }
  }
  const trimmed = value.trim()
  if (!trimmed) {
    return { ok: true, ruleset: LEGACY_RULESET, source: 'legacy-default' }
  }
  if (isRulesetId(trimmed)) {
    return { ok: true, ruleset: trimmed, source: 'explicit' }
  }
  return {
    ok: false,
    error: `Unsupported ruleset "${trimmed}". This app supports ${RULESET_2014_5E} and ${RULESET_2024_5E}. The character was not converted.`,
  }
}

export function classCatalogReady(ruleset: RulesetId): boolean {
  return classCatalog(ruleset).length > 0
}

export function rulesetLimitationNote(ruleset: RulesetId): string | null {
  if (classCatalogReady(ruleset)) return null
  if (ruleset === RULESET_2024_5E) {
    return '2024 class, subclass, and progression definitions are not in this version. This sheet stays on 2024 rules and will not use 2014 class automation.'
  }
  return 'Class definitions for this ruleset are not loaded.'
}
