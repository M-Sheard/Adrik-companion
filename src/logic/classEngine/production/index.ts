/**
 * Production class-engine registry.
 *
 * Architecture fixtures must never appear here. Screens do not import this
 * module yet; lookup exists so later integration cannot confuse the two.
 */

import type { RulesetId } from '../../../types.ts'
import type { ClassEngineDefinition } from '../types.ts'
import { CLERIC_2014 } from './cleric2014.ts'

const PRODUCTION_DEFINITIONS: ClassEngineDefinition[] = [CLERIC_2014]

function isProduction(definition: ClassEngineDefinition): boolean {
  return definition.origin === 'production'
}

export function productionClassDefinitions(ruleset?: RulesetId): ClassEngineDefinition[] {
  return PRODUCTION_DEFINITIONS.filter(
    (definition) => isProduction(definition) && (ruleset == null || definition.ruleset === ruleset),
  )
}

/** Production definition for this class id and CharacterRecord.ruleset, or null. Never returns a fixture. */
export function engineDefinitionFor(classId: string, ruleset: RulesetId): ClassEngineDefinition | null {
  const found = PRODUCTION_DEFINITIONS.find(
    (definition) =>
      isProduction(definition) && definition.id === classId && definition.ruleset === ruleset,
  )
  return found ?? null
}

export {
  CLERIC_2014,
  CLERIC_CHANNEL_DIVINITY_ID,
  CLERIC_LIGHT_WARDING_FLARE_ID,
  DESTROY_UNDEAD_CR_BY_MIN_LEVEL,
  LIGHT_DOMAIN_2014,
  destroyUndeadCrAt,
} from './cleric2014.ts'
