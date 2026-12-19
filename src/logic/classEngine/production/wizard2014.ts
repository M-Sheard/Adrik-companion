/**
 * Production 2014 PHB Wizard and all eight schools of magic.
 *
 * Spellbook, found-then-inscribe, Arcane Recovery (after a short rest),
 * Spell Mastery, Signature Spells, and school features are implemented.
 * Combat resolution (damage, saves, concentration) remains player-facing.
 */

import { SRD_WIZARD_SPELLS } from '../../../data/spellLibrary.ts'
import { RULESET_2014_5E } from '../../../types.ts'
import { completeProgression } from '../definition.ts'
import { wizardSpellbookTargetAt as bookTargetAt } from '../prepare.ts'
import { WIZARD_ARCANE_RECOVERY_ID } from '../slotRecovery.ts'
import type {
  ChoiceOption,
  ClassEngineDefinition,
  FeatureDefinition,
  ResourceDefinition,
  SubclassEngineDefinition,
} from '../types.ts'
import { skillChoiceOptions } from './skillChoices.ts'

export { WIZARD_ARCANE_RECOVERY_ID }

export const WIZARD_OVERCHANNEL_ID = 'wizard-overchannel' as const
export const WIZARD_SIGNATURE_FREE_FIRST_ID = 'wizard-signature-free-first' as const
export const WIZARD_SIGNATURE_FREE_SECOND_ID = 'wizard-signature-free-second' as const
export const WIZARD_ARCANE_WARD_ID = 'wizard-arcane-ward' as const
export const WIZARD_PORTENT_ID = 'wizard-portent' as const
export const WIZARD_THIRD_EYE_ID = 'wizard-third-eye' as const
export const WIZARD_ILLUSORY_SELF_ID = 'wizard-illusory-self' as const
export const WIZARD_BENIGN_TRANSPOSITION_ID = 'wizard-benign-transposition' as const
export const WIZARD_HYPNOTIC_GAZE_ID = 'wizard-hypnotic-gaze' as const
export const WIZARD_INSTINCTIVE_CHARM_ID = 'wizard-instinctive-charm' as const
export const WIZARD_SHAPECHANGER_ID = 'wizard-shapechanger' as const
export const WIZARD_MASTER_TRANSMUTER_ID = 'wizard-master-transmuter' as const
export const WIZARD_GRIM_HARVEST_ID = 'wizard-grim-harvest' as const

export const WIZARD_CLASS_SKILL_IDS = [
  'arcana',
  'history',
  'insight',
  'investigation',
  'medicine',
  'religion',
] as const

export const WIZARD_SCHOOL_LABEL: Record<string, string> = {
  'wizard-abjuration': 'Abjuration',
  'wizard-conjuration': 'Conjuration',
  'wizard-divination': 'Divination',
  'wizard-enchantment': 'Enchantment',
  'wizard-evocation': 'Evocation',
  'wizard-illusion': 'Illusion',
  'wizard-necromancy': 'Necromancy',
  'wizard-transmutation': 'Transmutation',
}

export const wizardSpellbookTargetAt = bookTargetAt

export function wizardCantripsKnownAt(classLevel: number): number {
  if (classLevel >= 10) return 5
  if (classLevel >= 4) return 4
  return 3
}

function wizardSpellsOfLevel(level: number): ChoiceOption[] {
  return SRD_WIZARD_SPELLS.filter((spell) => spell.level === level)
    .slice()
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((spell) => ({
      id: spell.id,
      name: `${spell.name} (${spell.school})`,
      description: `Must already be in your spellbook.`,
      requires: [{ kind: 'in-spellbook' as const, spellId: spell.id }],
    }))
}

function signatureOptions(): ChoiceOption[] {
  return wizardSpellsOfLevel(3).map((option) => ({
    ...option,
    alwaysPreparedSpells: [{ spellId: option.id, minClassLevel: 20 }],
  }))
}

const CLASS_SKILL_OPTIONS = skillChoiceOptions(WIZARD_CLASS_SKILL_IDS, 'two Wizard skill proficiencies')

const WIZARD_FEATURES: FeatureDefinition[] = [
  {
    id: 'wizard-proficiencies',
    name: 'Proficiencies',
    level: 1,
    source: 'class',
    grant: 'automatic',
    description:
      'Daggers, darts, slings, quarterstaffs, light crossbows. Saving throws: Intelligence and Wisdom. No armour. Skills are chosen below.',
    mechanics: [
      {
        mechanicId: 'grant-proficiency',
        params: { proficiencies: ['daggers', 'darts', 'slings', 'quarterstaffs', 'light-crossbows'] },
      },
    ],
  },
  {
    id: 'wizard-class-skills',
    name: 'Skills',
    level: 1,
    source: 'class',
    grant: 'choice',
    description: 'Choose two skills from Arcana, History, Insight, Investigation, Medicine, and Religion.',
    choice: {
      id: 'class-skills',
      prompt: 'Choose two Wizard skills',
      pick: 2,
      deferrable: false,
      options: CLASS_SKILL_OPTIONS,
    },
  },
  {
    id: 'wizard-spellcasting',
    name: 'Spellcasting',
    level: 1,
    source: 'class',
    grant: 'automatic',
    description:
      'Intelligence is your spellcasting ability. Your spellbook starts with six 1st-level wizard spells, and you add two wizard spells of a level you can prepare each time you gain a Wizard level. You prepare Intelligence modifier + Wizard level spells (minimum 1) from the book, not from the class list at large. Rituals can be cast from the book without preparing them. Cantrips are known separately and are not replaced when you gain a Wizard level.',
  },
  {
    id: 'wizard-arcane-recovery',
    name: 'Arcane Recovery',
    level: 1,
    source: 'class',
    grant: 'automatic',
    resourceIds: [WIZARD_ARCANE_RECOVERY_ID],
    description:
      'Once per day when you finish a short rest, you recover expended spell slots whose combined level is at most half your Wizard level (rounded up). None of those slots can be 6th level or higher. This is not available during the rest; use it after the rest finishes. It returns when you finish a long rest.',
  },
  {
    id: 'wizard-arcane-tradition',
    name: 'Arcane Tradition',
    level: 2,
    source: 'class',
    grant: 'automatic',
    description: 'Choose an Arcane Tradition at 2nd level. All eight PHB schools are implemented.',
  },
  {
    id: 'wizard-asi-4',
    name: 'Ability Score Improvement',
    level: 4,
    source: 'class',
    grant: 'automatic',
    description: 'Increase one ability score by 2, or two ability scores by 1, to a maximum of 20.',
  },
  {
    id: 'wizard-asi-8',
    name: 'Ability Score Improvement',
    level: 8,
    source: 'class',
    grant: 'automatic',
    description: 'Increase one ability score by 2, or two ability scores by 1, to a maximum of 20.',
  },
  {
    id: 'wizard-asi-12',
    name: 'Ability Score Improvement',
    level: 12,
    source: 'class',
    grant: 'automatic',
    description: 'Increase one ability score by 2, or two ability scores by 1, to a maximum of 20.',
  },
  {
    id: 'wizard-asi-16',
    name: 'Ability Score Improvement',
    level: 16,
    source: 'class',
    grant: 'automatic',
    description: 'Increase one ability score by 2, or two ability scores by 1, to a maximum of 20.',
  },
  {
    id: 'wizard-spell-mastery',
    name: 'Spell Mastery',
    level: 18,
    source: 'class',
    grant: 'automatic',
    description:
      'Choose a 1st-level and a 2nd-level wizard spell in your spellbook. You can cast those spells at their lowest level without expending a slot. If you want to cast them at a higher level, you expend a slot as normal. You may spend 8 hours studying to replace either spell with another of the same level from the book. These spells are not always prepared; they still occupy the book.',
  },
  {
    id: 'wizard-spell-mastery-1st',
    name: 'Spell Mastery (1st level)',
    level: 18,
    source: 'class',
    grant: 'choice',
    description: 'Choose one 1st-level wizard spell in your spellbook to cast at 1st level without a slot.',
    choice: {
      id: 'spell-mastery-1st',
      prompt: 'Choose a 1st-level Spell Mastery spell from your spellbook',
      pick: 1,
      deferrable: false,
      includeSpellbookSpellsOfLevel: 1,
      replaceableWhen: 'always',
      options: wizardSpellsOfLevel(1).map((option) => ({
        ...option,
        description: '1st-level Spell Mastery. Cast at lowest level without a slot. Replace after 8 hours of study.',
      })),
    },
  },
  {
    id: 'wizard-spell-mastery-2nd',
    name: 'Spell Mastery (2nd level)',
    level: 18,
    source: 'class',
    grant: 'choice',
    description: 'Choose one 2nd-level wizard spell in your spellbook to cast at 2nd level without a slot.',
    choice: {
      id: 'spell-mastery-2nd',
      prompt: 'Choose a 2nd-level Spell Mastery spell from your spellbook',
      pick: 1,
      deferrable: false,
      includeSpellbookSpellsOfLevel: 2,
      replaceableWhen: 'always',
      options: wizardSpellsOfLevel(2).map((option) => ({
        ...option,
        description: '2nd-level Spell Mastery. Cast at lowest level without a slot. Replace after 8 hours of study.',
      })),
    },
  },
  {
    id: 'wizard-asi-19',
    name: 'Ability Score Improvement',
    level: 19,
    source: 'class',
    grant: 'automatic',
    description: 'Increase one ability score by 2, or two ability scores by 1, to a maximum of 20.',
  },
  {
    id: 'wizard-signature-spells',
    name: 'Signature Spells',
    level: 20,
    source: 'class',
    grant: 'choice',
    resourceIds: [WIZARD_SIGNATURE_FREE_FIRST_ID, WIZARD_SIGNATURE_FREE_SECOND_ID],
    description:
      'Choose two 3rd-level wizard spells in your spellbook as signature spells. They are always prepared and do not count against the prepared limit. You can cast each once at 3rd level without a slot; that free use returns when you finish a short or long rest. Casting either at a higher level expends a slot as normal.',
    choice: {
      id: 'signature-spells',
      prompt: 'Choose two 3rd-level signature spells from your spellbook',
      pick: 2,
      deferrable: false,
      includeSpellbookSpellsOfLevel: 3,
      alwaysPreparedSelectedSpells: true,
      options: signatureOptions(),
    },
  },
]

function savantFeature(schoolId: string, schoolName: string): FeatureDefinition {
  return {
    id: `${schoolId}-savant`,
    name: `${schoolName} Savant`,
    level: 2,
    source: 'subclass',
    subclassId: schoolId,
    grant: 'automatic',
    description: `The gold and time you must spend to copy a ${schoolName.toLowerCase()} spell into your spellbook is halved. Confirm the reduced cost when you inscribe; the app does not track gold or calendar days.`,
  }
}

const EVOCATION_FEATURES: FeatureDefinition[] = [
  savantFeature('wizard-evocation', 'Evocation'),
  {
    id: 'wizard-evocation-sculpt',
    name: 'Sculpt Spells',
    level: 2,
    source: 'subclass',
    subclassId: 'wizard-evocation',
    grant: 'automatic',
    description:
      'When you cast an evocation spell that affects other creatures you can see, you can choose a number of those creatures equal to 1 + the spell’s level. The chosen creatures automatically succeed on their saving throws against the spell, and they take no damage if they would normally take half on a success. Apply this at the table; the app does not resolve the save.',
  },
  {
    id: 'wizard-evocation-potent-cantrip',
    name: 'Potent Cantrip',
    level: 6,
    source: 'subclass',
    subclassId: 'wizard-evocation',
    grant: 'automatic',
    description:
      'When a creature succeeds on a saving throw against your cantrip, the creature takes half damage (if the cantrip deals damage) but suffers no additional effect. Apply half damage at the table.',
  },
  {
    id: 'wizard-evocation-empowered',
    name: 'Empowered Evocation',
    level: 10,
    source: 'subclass',
    subclassId: 'wizard-evocation',
    grant: 'automatic',
    description:
      'Add your Intelligence modifier to the damage roll of any wizard evocation spell you cast. Add it on the Combat tab; the app does not auto-add it to spell cards.',
  },
  {
    id: 'wizard-evocation-overchannel',
    name: 'Overchannel',
    level: 14,
    source: 'subclass',
    subclassId: 'wizard-evocation',
    grant: 'automatic',
    resourceIds: [WIZARD_OVERCHANNEL_ID],
    description:
      'When you cast a wizard spell of 1st through 5th level that deals damage, you can deal maximum damage. The first use after a long rest has no cost. Each later use before you finish a long rest causes 2d12 necrotic damage per level of the spell, which you cannot reduce. That 2d12 per level does not increase on further uses. Track hit point loss on the Combat tab; this control only records uses since your last long rest.',
  },
]

const ABJURATION_FEATURES: FeatureDefinition[] = [
  savantFeature('wizard-abjuration', 'Abjuration'),
  {
    id: 'wizard-abjuration-ward',
    name: 'Arcane Ward',
    level: 2,
    source: 'subclass',
    subclassId: 'wizard-abjuration',
    grant: 'automatic',
    resourceIds: [WIZARD_ARCANE_WARD_ID],
    description:
      'When you cast an abjuration spell of 1st level or higher, you create a ward on yourself that lasts until you finish a long rest. The ward has hit points equal to twice your Wizard level + your Intelligence modifier. Whenever you take damage, the ward takes the damage instead. If the damage reduces the ward to 0, you take any leftover. While the ward has 0 hit points, it cannot absorb damage, but further abjuration spells restore it by twice the spell’s level. The ward has no effect on temporary hit points. Track ward HP here; apply leftover damage on the Combat tab.',
  },
  {
    id: 'wizard-abjuration-projected',
    name: 'Projected Ward',
    level: 6,
    source: 'subclass',
    subclassId: 'wizard-abjuration',
    grant: 'automatic',
    description:
      'When a creature you can see within 30 feet takes damage, you can use your reaction to have your Arcane Ward absorb that damage. If the creature is more than 30 feet from you after the damage, the leftover hits that creature, not you.',
  },
  {
    id: 'wizard-abjuration-improved',
    name: 'Improved Abjuration',
    level: 10,
    source: 'subclass',
    subclassId: 'wizard-abjuration',
    grant: 'automatic',
    description:
      'When you cast an abjuration spell that requires an ability check as part of casting (for example Counterspell or Dispel Magic), add your proficiency bonus to that check. Make the check at the table.',
  },
  {
    id: 'wizard-abjuration-resistance',
    name: 'Spell Resistance',
    level: 14,
    source: 'subclass',
    subclassId: 'wizard-abjuration',
    grant: 'automatic',
    description:
      'You have advantage on saving throws against spells. You also have resistance to damage from spells. Apply both at the table; the sheet does not auto-halve incoming spell damage.',
  },
]

const CONJURATION_FEATURES: FeatureDefinition[] = [
  savantFeature('wizard-conjuration', 'Conjuration'),
  {
    id: 'wizard-conjuration-minor',
    name: 'Minor Conjuration',
    level: 2,
    source: 'subclass',
    subclassId: 'wizard-conjuration',
    grant: 'automatic',
    description:
      'Action. Conjure an inanimate object in an unoccupied space within 10 feet. It is visible, no larger than 3 feet on a side, weighs up to 10 pounds, and has an AC of 10 and 1 hit point. It lasts 1 hour, until you use this again, or until it takes damage. Record the object in notes; the app does not simulate it.',
  },
  {
    id: 'wizard-conjuration-transposition',
    name: 'Benign Transposition',
    level: 6,
    source: 'subclass',
    subclassId: 'wizard-conjuration',
    grant: 'automatic',
    resourceIds: [WIZARD_BENIGN_TRANSPOSITION_ID],
    description:
      'Action. Teleport up to 30 feet to an unoccupied space you can see, or swap places with a willing Small or Medium creature in range. If you swap, this feature recharges; otherwise it returns when you finish a long rest. Spend the use here; resolve the teleport at the table.',
  },
  {
    id: 'wizard-conjuration-focused',
    name: 'Focused Conjuration',
    level: 10,
    source: 'subclass',
    subclassId: 'wizard-conjuration',
    grant: 'automatic',
    description:
      'Your concentration on a conjuration spell cannot be broken as a result of taking damage.',
  },
  {
    id: 'wizard-conjuration-durable',
    name: 'Durable Summons',
    level: 14,
    source: 'subclass',
    subclassId: 'wizard-conjuration',
    grant: 'automatic',
    description:
      'Any creature you summon or create with a conjuration spell has 30 temporary hit points. Add those on the companion tracker when you summon it.',
  },
]

const DIVINATION_FEATURES: FeatureDefinition[] = [
  savantFeature('wizard-divination', 'Divination'),
  {
    id: 'wizard-divination-portent',
    name: 'Portent',
    level: 2,
    source: 'subclass',
    subclassId: 'wizard-divination',
    grant: 'automatic',
    resourceIds: [WIZARD_PORTENT_ID],
    description:
      'When you finish a long rest, roll two d20s and record the numbers. You can replace any attack, save, or ability check you or a creature you can see makes with one of those rolls, and you can do so after the roll but before the outcome. Each roll can be used only once. At 14th level you roll three d20s. Record the numbers here; replace the table roll yourself.',
  },
  {
    id: 'wizard-divination-expert',
    name: 'Expert Divination',
    level: 6,
    source: 'subclass',
    subclassId: 'wizard-divination',
    grant: 'automatic',
    description:
      'When you cast a divination spell of 2nd level or higher using a slot, you regain one expended slot. The slot you regain must be of a lower level than the spell you just cast, and cannot be higher than 5th. Use the Expert Divination control after you spend the slot; 1st-level divination spells do not trigger this.',
  },
  {
    id: 'wizard-divination-third-eye',
    name: 'The Third Eye',
    level: 10,
    source: 'subclass',
    subclassId: 'wizard-divination',
    grant: 'automatic',
    resourceIds: [WIZARD_THIRD_EYE_ID],
    description:
      'When you finish a short or long rest, choose darkvision 60 feet, see into the Ethereal Plane within 60 feet, read any language, or see invisible creatures within 10 feet (if they are not behind total cover). The benefit lasts until you are incapacitated or you take a short or long rest. Spend the use when you choose; the sense is not simulated.',
  },
  {
    id: 'wizard-divination-greater-portent',
    name: 'Greater Portent',
    level: 14,
    source: 'subclass',
    subclassId: 'wizard-divination',
    grant: 'improvement',
    improvesFeatureId: 'wizard-divination-portent',
    description: 'You roll three d20s for Portent instead of two.',
  },
]

const ENCHANTMENT_FEATURES: FeatureDefinition[] = [
  savantFeature('wizard-enchantment', 'Enchantment'),
  {
    id: 'wizard-enchantment-gaze',
    name: 'Hypnotic Gaze',
    level: 2,
    source: 'subclass',
    subclassId: 'wizard-enchantment',
    grant: 'automatic',
    resourceIds: [WIZARD_HYPNOTIC_GAZE_ID],
    description:
      'Action. A creature within 5 feet that you can see must succeed on a Wisdom save against your spell save DC or be charmed until the end of your next turn. While charmed this way it is incapacitated and its speed is 0. The effect ends if it takes damage, if someone else uses an action to shake it, or if it cannot see or hear you. You can use an action on later turns to maintain it, extending the duration. Once it succeeds or the effect ends, you cannot use this on that creature again until you finish a long rest. Spend a use per creature; resolve the save at the table.',
  },
  {
    id: 'wizard-enchantment-instinctive',
    name: 'Instinctive Charm',
    level: 6,
    source: 'subclass',
    subclassId: 'wizard-enchantment',
    grant: 'automatic',
    resourceIds: [WIZARD_INSTINCTIVE_CHARM_ID],
    description:
      'Reaction, when a creature you can see within 30 feet attacks you. It must make a Wisdom save against your spell save DC. On a failure, it must target the creature closest to it, not counting you or itself. If multiple are closest, it chooses. If none are in range, this has no effect. You must choose to use this before you know whether the attack hits. Returns after a long rest. Spend the use here.',
  },
  {
    id: 'wizard-enchantment-split',
    name: 'Split Enchantment',
    level: 10,
    source: 'subclass',
    subclassId: 'wizard-enchantment',
    grant: 'automatic',
    description:
      'When you cast an enchantment spell of 1st level or higher that targets only one creature, you can have it target a second creature.',
  },
  {
    id: 'wizard-enchantment-alter',
    name: 'Alter Memories',
    level: 14,
    source: 'subclass',
    subclassId: 'wizard-enchantment',
    grant: 'automatic',
    description:
      'When you cast an enchantment spell to charm one or more creatures, you can alter one creature’s understanding so that it is unaware of being charmed. Additionally, once before the spell ends you can use your action to try to make the chosen creature forget some of the time it spent charmed. The creature must succeed on an Intelligence save against your spell save DC or lose memory of a duration of up to 1 + your Charisma modifier hours (minimum 1). Resolve the save and the forgotten time at the table.',
  },
]

const ILLUSION_FEATURES: FeatureDefinition[] = [
  savantFeature('wizard-illusion', 'Illusion'),
  {
    id: 'wizard-illusion-minor',
    name: 'Improved Minor Illusion',
    level: 2,
    source: 'subclass',
    subclassId: 'wizard-illusion',
    grant: 'automatic',
    description:
      'You learn minor illusion if you do not already know it. When you cast it, you can create both a sound and an image with a single casting.',
    grantedCantrips: [{ spellId: 'minor-illusion', minClassLevel: 2 }],
  },
  {
    id: 'wizard-illusion-malleable',
    name: 'Malleable Illusions',
    level: 6,
    source: 'subclass',
    subclassId: 'wizard-illusion',
    grant: 'automatic',
    description:
      'When you cast an illusion spell that lasts 1 minute or longer, you can use your action to change the illusion (using the spell’s normal parameters) provided you can see it.',
  },
  {
    id: 'wizard-illusion-self',
    name: 'Illusory Self',
    level: 10,
    source: 'subclass',
    subclassId: 'wizard-illusion',
    grant: 'automatic',
    resourceIds: [WIZARD_ILLUSORY_SELF_ID],
    description:
      'Reaction, when a creature hits you with an attack. Interpose an illusory duplicate; the attack misses you. Returns when you finish a short or long rest.',
  },
  {
    id: 'wizard-illusion-reality',
    name: 'Illusory Reality',
    level: 14,
    source: 'subclass',
    subclassId: 'wizard-illusion',
    grant: 'automatic',
    description:
      'When you cast an illusion spell of 1st level or higher, you can choose one inanimate, nonmagical object that is part of the illusion and make it real. The object remains real for 1 minute. It cannot deal damage or otherwise directly harm anyone.',
  },
]

const NECROMANCY_FEATURES: FeatureDefinition[] = [
  savantFeature('wizard-necromancy', 'Necromancy'),
  {
    id: 'wizard-necromancy-harvest',
    name: 'Grim Harvest',
    level: 2,
    source: 'subclass',
    subclassId: 'wizard-necromancy',
    grant: 'automatic',
    resourceIds: [WIZARD_GRIM_HARVEST_ID],
    description:
      'Once per turn when you kill one or more creatures with a 1st-level or higher spell, you regain hit points equal to twice the spell’s level, or three times if it was a necromancy spell. You do not gain this from constructs or undead. Apply the healing on the Combat tab; this control only reminds you of the once-per-turn limit during a fight.',
  },
  {
    id: 'wizard-necromancy-thralls',
    name: 'Undead Thralls',
    level: 6,
    source: 'subclass',
    subclassId: 'wizard-necromancy',
    grant: 'automatic',
    description:
      'You add animate dead to your spellbook if it is not there. When you cast it, you can target one additional corpse. Undead you create with it add your Wizard level to their hit point maximum and add your proficiency bonus to weapon damage. Use the companion tracker for those undead; the app does not auto-apply the bonuses to a stat block.',
  },
  {
    id: 'wizard-necromancy-inured',
    name: 'Inured to Undeath',
    level: 10,
    source: 'subclass',
    subclassId: 'wizard-necromancy',
    grant: 'automatic',
    description:
      'You have resistance to necrotic damage, and your hit point maximum cannot be reduced. Apply resistance on the Combat tab.',
  },
  {
    id: 'wizard-necromancy-command',
    name: 'Command Undead',
    level: 14,
    source: 'subclass',
    subclassId: 'wizard-necromancy',
    grant: 'automatic',
    description:
      'Action. Choose one undead you can see within 60 feet. It makes a Charisma save against your spell save DC. If it succeeds, you cannot use this on it again. If it fails, it becomes friendly to you and obeys your commands until you use this again. An undead with Intelligence 8 or higher has advantage; Intelligence 12 or higher that fails is charmed for 24 hours only. Resolve the save at the table; record the commanded undead as a companion.',
  },
]

const TRANSMUTATION_FEATURES: FeatureDefinition[] = [
  savantFeature('wizard-transmutation', 'Transmutation'),
  {
    id: 'wizard-transmutation-alchemy',
    name: 'Minor Alchemy',
    level: 2,
    source: 'subclass',
    subclassId: 'wizard-transmutation',
    grant: 'automatic',
    description:
      'You can transmute one object of wood, stone, iron, copper, or silver into another of those materials. For every 10 minutes you spend, you can transform up to 1 cubic foot. The transformation lasts 1 hour or until you lose concentration (as if concentrating on a spell).',
  },
  {
    id: 'wizard-transmutation-stone',
    name: 'Transmuter’s Stone',
    level: 6,
    source: 'subclass',
    subclassId: 'wizard-transmutation',
    grant: 'choice',
    description:
      'You create a transmuter’s stone that stores transmutation magic. Whoever holds it gains the benefit you chose. You can have only one. When you cast a transmutation spell of 1st level or higher while the stone is on your person, you can change the benefit. A rest alone does not grant that change.',
    choice: {
      id: 'transmuter-stone',
      prompt: 'Choose the Transmuter’s Stone benefit',
      pick: 1,
      deferrable: false,
      replaceableWhen: 'transmuter-stone',
      options: [
        { id: 'darkvision', name: 'Darkvision 60 feet', description: 'The bearer gains darkvision 60 feet.' },
        { id: 'speed', name: 'Speed +10 feet', description: 'The bearer’s speed increases by 10 feet.' },
        { id: 'proficiency-save', name: 'Constitution save proficiency', description: 'The bearer has proficiency in Constitution saving throws.' },
        { id: 'resistance-acid', name: 'Resistance: acid' },
        { id: 'resistance-cold', name: 'Resistance: cold' },
        { id: 'resistance-fire', name: 'Resistance: fire' },
        { id: 'resistance-lightning', name: 'Resistance: lightning' },
        { id: 'resistance-thunder', name: 'Resistance: thunder' },
      ],
    },
  },
  {
    id: 'wizard-transmutation-shapechanger',
    name: 'Shapechanger',
    level: 10,
    source: 'subclass',
    subclassId: 'wizard-transmutation',
    grant: 'automatic',
    resourceIds: [WIZARD_SHAPECHANGER_ID],
    description:
      'You add polymorph to your spellbook if it is not there. You can cast it without a slot to turn yourself into a beast whose challenge rating is 1 or lower. Returns when you finish a short or long rest. Use the form tracker for the beast; concentration still applies.',
  },
  {
    id: 'wizard-transmutation-master',
    name: 'Master Transmuter',
    level: 14,
    source: 'subclass',
    subclassId: 'wizard-transmutation',
    grant: 'automatic',
    resourceIds: [WIZARD_MASTER_TRANSMUTER_ID],
    description:
      'Action. Consume the transmuter’s stone and choose one: Major Transformation (transmute a 5-foot cube of material as Minor Alchemy, lasting 24 hours, no concentration), Panacea (remove all curses, diseases, and poisons from a creature and restore it to maximum HP), Restore Life (cast raise dead without a slot on a corpse you touch, without requiring the diamond if the stone is consumed), or Restore Youth (reduce a willing creature’s apparent age by 3d10 years, to a minimum of 13). You cannot use this again until you make a new stone.',
  },
]

function school(
  id: keyof typeof WIZARD_SCHOOL_LABEL,
  features: FeatureDefinition[],
  resources: ResourceDefinition[],
): SubclassEngineDefinition {
  return {
    id,
    classId: 'wizard',
    name: `School of ${WIZARD_SCHOOL_LABEL[id]}`,
    ruleset: RULESET_2014_5E,
    implemented: true,
    features,
    resources,
  }
}

const WIZARD_RESOURCES: ResourceDefinition[] = [
  {
    id: WIZARD_ARCANE_RECOVERY_ID,
    name: 'Arcane Recovery',
    minLevel: 1,
    grantedByFeatureId: 'wizard-arcane-recovery',
    recharge: { short: 'none', long: 'all' },
    max: { kind: 'fixed', value: 1 },
    slotRecoveryWindow: 'after-short-rest',
  },
  {
    id: WIZARD_SIGNATURE_FREE_FIRST_ID,
    name: 'Signature Spell (first) free use',
    minLevel: 20,
    grantedByFeatureId: 'wizard-signature-spells',
    recharge: { short: 'all', long: 'all' },
    max: { kind: 'fixed', value: 1 },
  },
  {
    id: WIZARD_SIGNATURE_FREE_SECOND_ID,
    name: 'Signature Spell (second) free use',
    minLevel: 20,
    grantedByFeatureId: 'wizard-signature-spells',
    recharge: { short: 'all', long: 'all' },
    max: { kind: 'fixed', value: 1 },
  },
]

const SCHOOLS: SubclassEngineDefinition[] = [
  school('wizard-abjuration', ABJURATION_FEATURES, [
    {
      id: WIZARD_ARCANE_WARD_ID,
      name: 'Arcane Ward HP',
      minLevel: 2,
      subclassId: 'wizard-abjuration',
      grantedByFeatureId: 'wizard-abjuration-ward',
      recharge: { short: 'none', long: 'none' },
      max: { kind: 'class-level-times-plus-ability', multiplier: 2, ability: 'int' },
      presentation: 'pool',
    },
  ]),
  school('wizard-conjuration', CONJURATION_FEATURES, [
    {
      id: WIZARD_BENIGN_TRANSPOSITION_ID,
      name: 'Benign Transposition',
      minLevel: 6,
      subclassId: 'wizard-conjuration',
      grantedByFeatureId: 'wizard-conjuration-transposition',
      recharge: { short: 'none', long: 'all' },
      max: { kind: 'fixed', value: 1 },
    },
  ]),
  school('wizard-divination', DIVINATION_FEATURES, [
    {
      id: WIZARD_PORTENT_ID,
      name: 'Portent rolls',
      minLevel: 2,
      maxLevel: 13,
      subclassId: 'wizard-divination',
      grantedByFeatureId: 'wizard-divination-portent',
      recharge: { short: 'none', long: 'all' },
      max: { kind: 'fixed', value: 2 },
    },
    {
      id: WIZARD_PORTENT_ID,
      name: 'Portent rolls',
      minLevel: 14,
      subclassId: 'wizard-divination',
      grantedByFeatureId: 'wizard-divination-portent',
      recharge: { short: 'none', long: 'all' },
      max: { kind: 'fixed', value: 3 },
    },
    {
      id: WIZARD_THIRD_EYE_ID,
      name: 'The Third Eye',
      minLevel: 10,
      subclassId: 'wizard-divination',
      grantedByFeatureId: 'wizard-divination-third-eye',
      recharge: { short: 'all', long: 'all' },
      max: { kind: 'fixed', value: 1 },
    },
  ]),
  school('wizard-enchantment', ENCHANTMENT_FEATURES, [
    {
      id: WIZARD_HYPNOTIC_GAZE_ID,
      name: 'Hypnotic Gaze (per creature this rest)',
      minLevel: 2,
      subclassId: 'wizard-enchantment',
      grantedByFeatureId: 'wizard-enchantment-gaze',
      recharge: { short: 'none', long: 'all' },
      max: { kind: 'fixed', value: 1 },
    },
    {
      id: WIZARD_INSTINCTIVE_CHARM_ID,
      name: 'Instinctive Charm',
      minLevel: 6,
      subclassId: 'wizard-enchantment',
      grantedByFeatureId: 'wizard-enchantment-instinctive',
      recharge: { short: 'none', long: 'all' },
      max: { kind: 'fixed', value: 1 },
    },
  ]),
  school('wizard-evocation', EVOCATION_FEATURES, [
    {
      id: WIZARD_OVERCHANNEL_ID,
      name: 'Overchannel uses since long rest',
      minLevel: 14,
      subclassId: 'wizard-evocation',
      grantedByFeatureId: 'wizard-evocation-overchannel',
      recharge: { short: 'none', long: 'all' },
      max: { kind: 'unlimited' },
    },
  ]),
  school('wizard-illusion', ILLUSION_FEATURES, [
    {
      id: WIZARD_ILLUSORY_SELF_ID,
      name: 'Illusory Self',
      minLevel: 10,
      subclassId: 'wizard-illusion',
      grantedByFeatureId: 'wizard-illusion-self',
      recharge: { short: 'all', long: 'all' },
      max: { kind: 'fixed', value: 1 },
    },
  ]),
  school('wizard-necromancy', NECROMANCY_FEATURES, [
    {
      id: WIZARD_GRIM_HARVEST_ID,
      name: 'Grim Harvest (this turn)',
      minLevel: 2,
      subclassId: 'wizard-necromancy',
      grantedByFeatureId: 'wizard-necromancy-harvest',
      recharge: { short: 'none', long: 'none' },
      max: { kind: 'fixed', value: 1 },
    },
  ]),
  school('wizard-transmutation', TRANSMUTATION_FEATURES, [
    {
      id: WIZARD_SHAPECHANGER_ID,
      name: 'Shapechanger (self polymorph)',
      minLevel: 10,
      subclassId: 'wizard-transmutation',
      grantedByFeatureId: 'wizard-transmutation-shapechanger',
      recharge: { short: 'all', long: 'all' },
      max: { kind: 'fixed', value: 1 },
    },
    {
      id: WIZARD_MASTER_TRANSMUTER_ID,
      name: 'Master Transmuter',
      minLevel: 14,
      subclassId: 'wizard-transmutation',
      grantedByFeatureId: 'wizard-transmutation-master',
      recharge: { short: 'none', long: 'none' },
      max: { kind: 'fixed', value: 1 },
    },
  ]),
]

export const WIZARD_2014: ClassEngineDefinition = {
  id: 'wizard',
  name: 'Wizard',
  ruleset: RULESET_2014_5E,
  hitDie: 6,
  savingThrows: ['int', 'wis'],
  subclassLevel: 2,
  subclassChoicePrompt: 'Choose an Arcane Tradition',
  implemented: true,
  origin: 'production',
  spellcasting: {
    ability: 'int',
    slotProgression: 'full',
    slotTableId: 'full-caster-2014',
    collection: { kind: 'spellbook' },
    preparation: {
      kind: 'ability-plus-level',
      ability: 'int',
      level: { kind: 'class-level' },
      minimum: 1,
    },
    preparationChange: { kind: 'replace', trigger: 'long-rest', quantity: 'all' },
    knownChange: { kind: 'none' },
    listId: 'wizard',
    cantrips: 'table',
    ritual: 'book',
    replaceCantripOnLevelUp: false,
  },
  resources: WIZARD_RESOURCES,
  features: WIZARD_FEATURES,
  subclasses: SCHOOLS,
  progression: completeProgression([
    { level: 1, featureIds: ['wizard-proficiencies', 'wizard-class-skills', 'wizard-spellcasting', 'wizard-arcane-recovery'], cantripsKnown: 3 },
    { level: 2, featureIds: ['wizard-arcane-tradition'] },
    { level: 4, featureIds: ['wizard-asi-4'], events: ['asi'], cantripsKnown: 4 },
    { level: 8, featureIds: ['wizard-asi-8'], events: ['asi'] },
    { level: 10, cantripsKnown: 5 },
    { level: 12, featureIds: ['wizard-asi-12'], events: ['asi'] },
    { level: 16, featureIds: ['wizard-asi-16'], events: ['asi'] },
    { level: 18, featureIds: ['wizard-spell-mastery', 'wizard-spell-mastery-1st', 'wizard-spell-mastery-2nd'] },
    { level: 19, featureIds: ['wizard-asi-19'], events: ['asi'] },
    { level: 20, featureIds: ['wizard-signature-spells'] },
  ]),
  notes:
    'Production 2014 Wizard. Spellbook is independent of knownSpellIds. Arcane Recovery is after a finished short rest. All eight schools are implemented. Combat damage and saving throws stay on the table.',
}

export const SCHOOL_OF_EVOCATION_2014 = SCHOOLS.find((row) => row.id === 'wizard-evocation')!
