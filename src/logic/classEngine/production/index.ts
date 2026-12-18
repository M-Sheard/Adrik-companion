/**
 * Production class-engine registry.
 *
 * Architecture fixtures must never appear here. Live dispatch uses
 * `engineDefinitionFor` via `resolveClassAutomation`.
 */

import type { RulesetId } from '../../../types.ts'
import type { ClassEngineDefinition } from '../types.ts'
import { BARBARIAN_2014 } from './barbarian2014.ts'
import { BARD_2014 } from './bard2014.ts'
import { CLERIC_2014 } from './cleric2014.ts'
import { DRUID_2014 } from './druid2014.ts'
import { FIGHTER_2014 } from './fighter2014.ts'
import { MONK_2014 } from './monk2014.ts'
import { PALADIN_2014 } from './paladin2014.ts'
import { RANGER_2014 } from './ranger2014.ts'
import { ROGUE_2014 } from './rogue2014.ts'
import { SORCERER_2014 } from './sorcerer2014.ts'
import { WARLOCK_2014 } from './warlock2014.ts'
import { WIZARD_2014 } from './wizard2014.ts'

const PRODUCTION_DEFINITIONS: ClassEngineDefinition[] = [
  BARBARIAN_2014,
  BARD_2014,
  CLERIC_2014,
  DRUID_2014,
  FIGHTER_2014,
  MONK_2014,
  PALADIN_2014,
  RANGER_2014,
  ROGUE_2014,
  SORCERER_2014,
  WARLOCK_2014,
  WIZARD_2014,
]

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
  BARD_2014,
  BARD_BARDIC_INSPIRATION_ID,
  BARD_CANTRIPS_KNOWN_BY_LEVEL,
  BARD_EXPERTISE_PICK_BY_MIN_LEVEL,
  BARD_MAGICAL_SECRETS_BY_MIN_LEVEL,
  BARD_SPELLS_KNOWN_BY_LEVEL,
  BARDIC_INSPIRATION_DIE_BY_MIN_LEVEL,
  SONG_OF_REST_DIE_BY_MIN_LEVEL,
  VALOR_2014,
  bardCantripsKnownAt,
  bardExpertisePickAt,
  bardMagicalSecretsAt,
  bardSpellsKnownAt,
  bardicInspirationDieAt,
  songOfRestDieAt,
} from './bard2014.ts'
export {
  BARBARIAN_2014,
  BARBARIAN_RAGE_ID,
  BERSERKER_2014,
  barbarianBrutalCriticalDiceAt,
  barbarianRageDamageAt,
  barbarianRageUsesAt,
} from './barbarian2014.ts'
export {
  CLERIC_2014,
  CLERIC_CHANNEL_DIVINITY_ID,
  CLERIC_LIGHT_WARDING_FLARE_ID,
  DESTROY_UNDEAD_CR_BY_MIN_LEVEL,
  LIGHT_DOMAIN_2014,
  destroyUndeadCrAt,
} from './cleric2014.ts'
export {
  CIRCLE_OF_THE_LAND_2014,
  DRUID_2014,
  DRUID_NATURAL_RECOVERY_ID,
  DRUID_WEAPON_PROFICIENCIES,
  DRUID_WILD_SHAPE_ID,
  WILD_SHAPE_CR_BY_MIN_LEVEL,
  naturalRecoveryBudgetAt,
  wildShapeCrAt,
  wildShapeLimitsAt,
} from './druid2014.ts'
export {
  DEVOTION_2014,
  DEVOTION_OATH_UNLOCKS,
  PALADIN_2014,
  PALADIN_CHANNEL_DIVINITY_ID,
  PALADIN_CLEANSING_TOUCH_ID,
  PALADIN_DIVINE_SENSE_ID,
  PALADIN_HOLY_NIMBUS_ID,
  PALADIN_LAY_ON_HANDS_ID,
  paladinDivineSenseAt,
  paladinLayOnHandsAt,
} from './paladin2014.ts'
export {
  BATTLE_MASTER_2014,
  BATTLE_MASTER_MANEUVERS,
  FIGHTER_2014,
  FIGHTER_ACTION_SURGE_ID,
  FIGHTER_BM_SUPERIORITY_DICE_ID,
  FIGHTER_INDOMITABLE_ID,
  FIGHTER_SECOND_WIND_ID,
  battleMasterManeuverCountAt,
  battleMasterSuperiorityDiceAt,
  fighterActionSurgeUsesAt,
  fighterIndomitableUsesAt,
  superiorityDieAt,
} from './fighter2014.ts'
export {
  MONK_2014,
  MONK_KI_ID,
  MONK_WHOLENESS_ID,
  OPEN_HAND_2014,
  monkKiMaximumAt,
  monkMartialArtsDieAt,
  monkUnarmouredMovementAt,
} from './monk2014.ts'
export {
  HUNTER_2014,
  RANGER_2014,
  RANGER_FAVORED_ENEMY_PICK_BY_MIN_LEVEL,
  RANGER_NATURAL_EXPLORER_PICK_BY_MIN_LEVEL,
  RANGER_SPELLS_KNOWN_BY_LEVEL,
  rangerFavoredEnemyPickAt,
  rangerNaturalExplorerPickAt,
  rangerSpellsKnownAt,
} from './ranger2014.ts'
export {
  ROGUE_2014,
  ROGUE_CLASS_SKILL_IDS,
  ROGUE_STROKE_OF_LUCK_ID,
  SNEAK_ATTACK_DICE_BY_MIN_LEVEL,
  THIEF_2014,
  rogueExpertisePickAt,
  sneakAttackDiceAt,
} from './rogue2014.ts'
export {
  ANCIENTS_2014,
  ARCANE_TRICKSTER_2014,
  ASSASSIN_2014,
  BEAST_MASTER_2014,
  CHAMPION_2014,
  ELDRITCH_KNIGHT_2014,
  FOUR_ELEMENTS_2014,
  KNOWLEDGE_DOMAIN_2014,
  LIFE_DOMAIN_2014,
  LORE_2014,
  MOON_2014,
  NATURE_DOMAIN_2014,
  SHADOW_2014,
  TEMPEST_DOMAIN_2014,
  TOTEM_2014,
  TRICKERY_DOMAIN_2014,
  VENGEANCE_2014,
  WAR_DOMAIN_2014,
} from './remainingSubclasses2014.ts'
export { DRACONIC_2014, SORCERER_2014, SORCERER_CLASS_SKILL_IDS, WILD_MAGIC_2014 } from './sorcerer2014.ts'
export { ARCHFEY_2014, FIEND_2014, GREAT_OLD_ONE_2014, WARLOCK_2014, WARLOCK_CLASS_SKILL_IDS } from './warlock2014.ts'
export {
  SCHOOL_OF_EVOCATION_2014,
  WIZARD_2014,
  WIZARD_ARCANE_RECOVERY_ID,
  WIZARD_ARCANE_WARD_ID,
  WIZARD_CLASS_SKILL_IDS,
  WIZARD_OVERCHANNEL_ID,
  WIZARD_SCHOOL_LABEL,
  wizardCantripsKnownAt,
  wizardSpellbookTargetAt,
} from './wizard2014.ts'
