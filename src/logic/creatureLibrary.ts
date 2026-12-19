/**
 * Central 2014 creature library.
 *
 * Templates are shared reference data. Creating or editing a companion copies
 * a template and never writes back to it. Official companion rules are applied
 * on the companion record, not by changing the library.
 *
 * Stat blocks below are SRD 5.1 creatures, used under CC BY 4.0. This is not a
 * full Monster Manual. New templates can be appended to CREATURE_TEMPLATES.
 */

import type { Ability, CompanionAbilityScores, CompanionAttack, CompanionSpeeds } from '../types.ts'

export const CREATURE_LIBRARY_SOURCE = 'SRD 5.1'
export const CREATURE_LIBRARY_LICENSE = 'CC BY 4.0'
export const CREATURE_LIBRARY_ATTRIBUTION =
  'Creature statistics are drawn from the System Reference Document 5.1, licensed under Creative Commons Attribution 4.0.'

export type CreatureCategory = 'find-familiar' | 'pact-of-the-chain' | 'beast-master' | 'homebrew'

export type CreatureTemplate = {
  id: string
  name: string
  creatureType: string
  size: string
  cr: string
  ac: number
  maxHp: number
  speeds: CompanionSpeeds
  abilityScores: CompanionAbilityScores
  proficientSaves: Ability[]
  proficientSkills: string[]
  attacks: CompanionAttack[]
  abilities: string
  features: string
  flySpeed: boolean
  swarm: boolean
  source: string
  license: string
  reference: string
}

function speeds(partial: Partial<CompanionSpeeds>): CompanionSpeeds {
  return {
    walk: partial.walk ?? 0,
    fly: partial.fly ?? 0,
    swim: partial.swim ?? 0,
    climb: partial.climb ?? 0,
    burrow: partial.burrow ?? 0,
  }
}

function scores(
  str: number,
  dex: number,
  con: number,
  int: number,
  wis: number,
  cha: number,
): CompanionAbilityScores {
  return { str, dex, con, int, wis, cha }
}

function attack(name: string, attackBonus: number, damage: string, damageType: string, notes = ''): CompanionAttack {
  return { name, attackBonus, damage, damageType, notes }
}

function creature(
  id: string,
  name: string,
  creatureType: string,
  size: string,
  cr: string,
  ac: number,
  maxHp: number,
  move: Partial<CompanionSpeeds>,
  abilityScores: CompanionAbilityScores,
  attacks: CompanionAttack[],
  abilities: string,
  features: string,
  proficientSkills: string[] = [],
  swarm = false,
): CreatureTemplate {
  const resolved = speeds(move)
  return {
    id,
    name,
    creatureType,
    size,
    cr,
    ac,
    maxHp,
    speeds: resolved,
    abilityScores,
    proficientSaves: [],
    proficientSkills,
    attacks,
    abilities,
    features,
    flySpeed: resolved.fly > 0,
    swarm,
    source: CREATURE_LIBRARY_SOURCE,
    license: CREATURE_LIBRARY_LICENSE,
    reference: `${CREATURE_LIBRARY_SOURCE}: ${name}`,
  }
}

function beast(
  id: string,
  name: string,
  size: string,
  cr: string,
  ac: number,
  maxHp: number,
  move: Partial<CompanionSpeeds>,
  abilityScores: CompanionAbilityScores,
  attacks: CompanionAttack[],
  abilities: string,
  features: string,
  proficientSkills: string[] = [],
): CreatureTemplate {
  return creature(id, name, 'beast', size, cr, ac, maxHp, move, abilityScores, attacks, abilities, features, proficientSkills)
}

const FIND_FAMILIAR_IDS = [
  'bat',
  'cat',
  'crab',
  'frog',
  'hawk',
  'lizard',
  'octopus',
  'owl',
  'poisonous-snake',
  'quipper',
  'rat',
  'raven',
  'sea-horse',
  'spider',
  'weasel',
] as const

const PACT_CHAIN_EXTRA_IDS = ['imp', 'pseudodragon', 'quasit', 'sprite'] as const

/** Shared library. Lookups return copies, so callers cannot edit these objects. */
const CREATURE_TEMPLATES: CreatureTemplate[] = [
  beast('bat', 'Bat', 'Tiny', '0', 12, 1, { walk: 5, fly: 30 }, scores(2, 15, 8, 2, 12, 4), [attack('Bite', 0, '1', 'piercing')], 'Blindsight 60 ft., passive Perception 11', 'Echolocation. Keen Hearing.', ['stealth']),
  beast('cat', 'Cat', 'Tiny', '0', 12, 2, { walk: 40, climb: 30 }, scores(3, 15, 10, 3, 12, 7), [attack('Claws', 0, '1', 'slashing')], 'Passive Perception 13', 'Keen Smell.', ['perception', 'stealth']),
  beast('crab', 'Crab', 'Tiny', '0', 11, 2, { walk: 20, swim: 20 }, scores(2, 11, 10, 1, 8, 2), [attack('Claw', 0, '1', 'bludgeoning')], 'Blindsight 30 ft., passive Perception 9', 'Amphibious.', ['stealth']),
  beast('frog', 'Frog', 'Tiny', '0', 11, 1, { walk: 20, swim: 20 }, scores(1, 13, 8, 1, 8, 3), [], 'Darkvision 30 ft., passive Perception 9', 'Amphibious. Standing Leap.', ['perception', 'stealth']),
  beast('hawk', 'Hawk', 'Tiny', '0', 13, 1, { walk: 10, fly: 60 }, scores(5, 16, 8, 2, 14, 6), [attack('Talons', 5, '1', 'slashing')], 'Passive Perception 14', 'Keen Sight.', ['perception']),
  beast('lizard', 'Lizard', 'Tiny', '0', 10, 2, { walk: 20, climb: 20 }, scores(2, 11, 10, 1, 8, 3), [attack('Bite', 0, '1', 'piercing')], 'Darkvision 30 ft., passive Perception 9', ''),
  beast('octopus', 'Octopus', 'Small', '0', 12, 3, { walk: 5, swim: 30 }, scores(4, 15, 11, 3, 10, 4), [attack('Tentacles', 4, '1', 'bludgeoning', 'Target is grappled (escape DC 10).')], 'Darkvision 30 ft., passive Perception 10', 'Hold Breath. Underwater Camouflage. Water Breathing.', ['perception', 'stealth']),
  beast('owl', 'Owl', 'Tiny', '0', 11, 1, { walk: 5, fly: 60 }, scores(3, 13, 8, 2, 12, 7), [attack('Talons', 3, '1', 'slashing')], 'Darkvision 120 ft., passive Perception 13', 'Flyby. Keen Hearing and Sight.', ['perception', 'stealth']),
  beast('poisonous-snake', 'Poisonous Snake', 'Tiny', '1/8', 13, 2, { walk: 30, swim: 30 }, scores(2, 16, 11, 1, 10, 3), [attack('Bite', 5, '1', 'piercing', 'Plus 5 (2d4) poison damage, DC 10 Constitution half.')], 'Blindsight 10 ft., passive Perception 10', ''),
  beast('quipper', 'Quipper', 'Tiny', '0', 13, 1, { swim: 40 }, scores(2, 16, 9, 1, 7, 2), [attack('Bite', 5, '1', 'piercing')], 'Darkvision 60 ft., passive Perception 8', 'Blood Frenzy. Water Breathing.'),
  beast('rat', 'Rat', 'Tiny', '0', 10, 1, { walk: 20 }, scores(2, 11, 9, 2, 10, 4), [attack('Bite', 0, '1', 'piercing')], 'Darkvision 30 ft., passive Perception 10', 'Keen Smell.'),
  beast('raven', 'Raven', 'Tiny', '0', 12, 1, { walk: 10, fly: 50 }, scores(2, 14, 8, 2, 12, 6), [attack('Beak', 4, '1', 'piercing')], 'Passive Perception 13', 'Mimicry.', ['perception']),
  beast('sea-horse', 'Sea Horse', 'Tiny', '0', 11, 1, { swim: 20 }, scores(1, 12, 8, 1, 10, 2), [], 'Passive Perception 10', 'Water Breathing.'),
  beast('spider', 'Spider', 'Tiny', '0', 12, 1, { walk: 20, climb: 20 }, scores(2, 14, 8, 1, 10, 2), [attack('Bite', 4, '1', 'piercing', 'Plus 2 (1d4) poison damage, DC 9 Constitution half.')], 'Darkvision 30 ft., passive Perception 10', 'Spider Climb. Web Sense. Web Walker.', ['stealth']),
  beast('weasel', 'Weasel', 'Tiny', '0', 13, 1, { walk: 30 }, scores(3, 16, 8, 2, 12, 3), [attack('Bite', 5, '1', 'piercing')], 'Passive Perception 13', 'Keen Hearing and Smell.', ['perception', 'stealth']),
  creature('imp', 'Imp', 'fiend', 'Tiny', '1', 13, 10, { walk: 20, fly: 40 }, scores(6, 17, 13, 11, 12, 14), [attack('Sting', 5, '1d4+3', 'piercing', 'Plus 10 (3d6) poison damage, DC 11 Constitution half.')], 'Darkvision 120 ft., passive Perception 11. Common, Infernal.', 'Devil’s Sight. Magic Resistance. Shapechanger.', ['deception', 'insight', 'persuasion', 'stealth']),
  creature('pseudodragon', 'Pseudodragon', 'dragon', 'Tiny', '1/4', 13, 7, { walk: 15, fly: 60 }, scores(6, 15, 13, 10, 12, 10), [attack('Bite', 4, '1d4+2', 'piercing'), attack('Sting', 4, '1d4+2', 'piercing', 'DC 11 Constitution or poisoned for 1 hour. Fail by 5 or more: unconscious.')], 'Blindsight 10 ft., Darkvision 60 ft., passive Perception 13. Understands Common and Draconic.', 'Keen Senses. Magic Resistance. Limited Telepathy.', ['perception', 'stealth']),
  creature('quasit', 'Quasit', 'fiend', 'Tiny', '1', 13, 7, { walk: 40 }, scores(5, 17, 10, 7, 10, 10), [attack('Claws', 4, '1d4+1', 'piercing', 'DC 10 Constitution or poisoned for 1 minute.')], 'Darkvision 120 ft., passive Perception 10. Common, Abyssal.', 'Magic Resistance. Shapechanger.', ['stealth']),
  creature('sprite', 'Sprite', 'fey', 'Tiny', '1/4', 15, 2, { walk: 10, fly: 40 }, scores(3, 18, 10, 14, 13, 11), [attack('Longsword', 2, '1', 'slashing'), attack('Shortbow', 6, '1', 'piercing', 'DC 10 Constitution or poisoned for 1 minute. Fail by 5 or more: unconscious.')], 'Passive Perception 13. Common, Elvish, Sylvan.', 'Heart Sight. Invisibility.', ['perception', 'stealth']),
  beast('wolf', 'Wolf', 'Medium', '1/4', 13, 11, { walk: 40 }, scores(12, 15, 12, 3, 12, 6), [attack('Bite', 4, '2d4+2', 'piercing', 'DC 11 Strength or knocked prone.')], 'Passive Perception 13', 'Keen Hearing and Smell. Pack Tactics.', ['perception', 'stealth']),
  beast('panther', 'Panther', 'Medium', '1/4', 12, 13, { walk: 50, climb: 40 }, scores(14, 15, 10, 3, 14, 7), [attack('Bite', 4, '1d6+2', 'piercing'), attack('Claw', 4, '1d4+2', 'slashing')], 'Passive Perception 14', 'Keen Smell. Pounce.', ['perception', 'stealth']),
  beast('mastiff', 'Mastiff', 'Medium', '1/8', 12, 5, { walk: 40 }, scores(13, 14, 12, 3, 12, 7), [attack('Bite', 3, '1d6+1', 'piercing', 'DC 11 Strength or knocked prone.')], 'Passive Perception 13', 'Keen Hearing and Smell.', ['perception']),
  beast('boar', 'Boar', 'Medium', '1/4', 11, 11, { walk: 40 }, scores(13, 11, 12, 2, 9, 5), [attack('Tusk', 3, '1d6+1', 'slashing')], 'Passive Perception 9', 'Charge. Relentless.'),
  beast('pony', 'Pony', 'Medium', '1/8', 10, 11, { walk: 40 }, scores(15, 10, 13, 2, 11, 7), [attack('Hooves', 4, '2d4+2', 'bludgeoning')], 'Passive Perception 10', ''),
  beast('mule', 'Mule', 'Medium', '1/8', 10, 11, { walk: 40 }, scores(14, 10, 13, 2, 10, 5), [attack('Hooves', 4, '2d4+2', 'bludgeoning')], 'Passive Perception 10', 'Beast of Burden. Sure-Footed.'),
  beast('giant-badger', 'Giant Badger', 'Medium', '1/4', 10, 13, { walk: 30, burrow: 10 }, scores(13, 10, 15, 2, 12, 5), [attack('Bite', 3, '1d6+1', 'piercing'), attack('Claws', 3, '2d4+1', 'slashing')], 'Darkvision 30 ft., passive Perception 11', 'Keen Smell.'),
  beast('giant-weasel', 'Giant Weasel', 'Medium', '1/8', 13, 9, { walk: 40 }, scores(11, 16, 10, 4, 12, 5), [attack('Bite', 5, '1d4+3', 'piercing')], 'Darkvision 60 ft., passive Perception 13', 'Keen Hearing and Smell.', ['perception', 'stealth']),
  beast('giant-wolf-spider', 'Giant Wolf Spider', 'Medium', '1/4', 13, 11, { walk: 40, climb: 40 }, scores(12, 16, 13, 3, 12, 4), [attack('Bite', 3, '1d6+1', 'piercing', 'Plus 7 (2d6) poison, DC 11 Constitution half.')], 'Blindsight 10 ft., Darkvision 60 ft., passive Perception 13', 'Spider Climb. Web Sense. Web Walker.', ['perception', 'stealth']),
  beast('giant-poisonous-snake', 'Giant Poisonous Snake', 'Medium', '1/4', 14, 11, { walk: 30, swim: 30 }, scores(10, 18, 13, 2, 10, 3), [attack('Bite', 6, '1d4+4', 'piercing', 'Plus 10 (3d6) poison, DC 11 Constitution half.')], 'Blindsight 10 ft., passive Perception 10', '', ['perception']),
  beast('giant-frog', 'Giant Frog', 'Medium', '1/4', 11, 18, { walk: 30, swim: 30 }, scores(12, 13, 11, 2, 10, 3), [attack('Bite', 3, '1d6+1', 'piercing', 'Target is grappled.')], 'Darkvision 30 ft., passive Perception 10', 'Amphibious. Standing Leap.', ['perception', 'stealth']),
  beast('giant-rat', 'Giant Rat', 'Small', '1/8', 12, 7, { walk: 30 }, scores(7, 15, 11, 2, 10, 4), [attack('Bite', 4, '1d4+2', 'piercing')], 'Darkvision 60 ft., passive Perception 10', 'Keen Smell. Pack Tactics.'),
  beast('giant-crab', 'Giant Crab', 'Medium', '1/8', 15, 13, { walk: 30, swim: 30 }, scores(13, 15, 11, 1, 9, 3), [attack('Claw', 3, '1d6+1', 'bludgeoning', 'Target is grappled.')], 'Blindsight 30 ft., passive Perception 9', 'Amphibious.', ['stealth']),
  beast('flying-snake', 'Flying Snake', 'Tiny', '1/8', 14, 5, { walk: 30, fly: 60, swim: 30 }, scores(4, 18, 11, 2, 12, 5), [attack('Bite', 6, '1', 'piercing', 'Plus 7 (3d4) poison, DC 10 Constitution half.')], 'Blindsight 10 ft., passive Perception 11', 'Flyby.'),
  beast('blood-hawk', 'Blood Hawk', 'Small', '1/8', 12, 7, { walk: 10, fly: 60 }, scores(6, 14, 10, 3, 14, 5), [attack('Beak', 4, '1d4+2', 'piercing')], 'Passive Perception 14', 'Keen Sight. Pack Tactics.', ['perception']),
  beast('baboon', 'Baboon', 'Small', '0', 12, 3, { walk: 30, climb: 30 }, scores(8, 14, 11, 4, 12, 6), [attack('Bite', 1, '1d4-1', 'piercing')], 'Passive Perception 11', 'Pack Tactics.'),
  beast('deer', 'Deer', 'Medium', '0', 13, 4, { walk: 50 }, scores(11, 16, 11, 2, 14, 5), [attack('Bite', 2, '1d4', 'piercing')], 'Passive Perception 12', ''),
  beast('eagle', 'Eagle', 'Small', '0', 12, 3, { walk: 10, fly: 60 }, scores(6, 15, 10, 2, 14, 7), [attack('Talons', 4, '1d4+2', 'slashing')], 'Passive Perception 14', 'Keen Sight.', ['perception']),
  beast('hyena', 'Hyena', 'Medium', '0', 11, 5, { walk: 50 }, scores(11, 13, 12, 2, 12, 5), [attack('Bite', 2, '1d6', 'piercing')], 'Passive Perception 13', 'Pack Tactics.', ['perception']),
  beast('jackal', 'Jackal', 'Small', '0', 12, 3, { walk: 40 }, scores(8, 15, 11, 3, 12, 6), [attack('Bite', 1, '1d4-1', 'piercing')], 'Passive Perception 13', 'Keen Hearing and Smell. Pack Tactics.', ['perception']),
  beast('badger', 'Badger', 'Tiny', '0', 10, 3, { walk: 20, burrow: 5 }, scores(4, 11, 12, 2, 12, 5), [attack('Bite', 2, '1', 'piercing')], 'Darkvision 30 ft., passive Perception 11', 'Keen Smell.'),
  beast('goat', 'Goat', 'Medium', '0', 10, 4, { walk: 40 }, scores(12, 10, 11, 2, 10, 5), [attack('Ram', 3, '1d4+1', 'bludgeoning')], 'Passive Perception 10', 'Charge. Sure-Footed.'),
  beast('giant-fire-beetle', 'Giant Fire Beetle', 'Small', '0', 13, 4, { walk: 30 }, scores(8, 10, 12, 1, 7, 3), [attack('Bite', 1, '1d6-1', 'slashing')], 'Blindsight 30 ft., passive Perception 8', 'Illumination.'),
  beast('scorpion', 'Scorpion', 'Tiny', '0', 11, 1, { walk: 10 }, scores(2, 11, 8, 1, 8, 2), [attack('Sting', 2, '1', 'piercing', 'Plus 3 (1d6) poison, DC 9 Constitution half.')], 'Blindsight 10 ft., passive Perception 9', ''),
  beast('vulture', 'Vulture', 'Medium', '0', 10, 5, { walk: 10, fly: 50 }, scores(7, 10, 13, 2, 12, 4), [attack('Beak', 2, '1d4-2', 'piercing')], 'Passive Perception 13', 'Keen Sight and Smell. Pack Tactics.', ['perception']),
  creature('swarm-of-rats', 'Swarm of Rats', 'beast', 'Medium', '1/4', 10, 24, { walk: 30 }, scores(9, 11, 9, 2, 10, 3), [attack('Bites', 2, '2d6', 'piercing', '1d6 piercing if the swarm has half its hit points or fewer.')], 'Darkvision 30 ft., passive Perception 10', 'Keen Smell. Swarm.', [], true),
  beast('black-bear', 'Black Bear', 'Medium', '1/2', 11, 19, { walk: 40, climb: 30 }, scores(15, 10, 14, 2, 12, 7), [attack('Bite', 3, '1d6+2', 'piercing'), attack('Claws', 3, '2d4+2', 'slashing')], 'Passive Perception 13', 'Keen Smell. Multiattack.', ['perception']),
  beast('brown-bear', 'Brown Bear', 'Large', '1', 11, 34, { walk: 40, climb: 30 }, scores(19, 10, 16, 2, 13, 7), [attack('Bite', 5, '1d8+4', 'piercing'), attack('Claws', 5, '2d6+4', 'slashing')], 'Passive Perception 13', 'Keen Smell. Multiattack.', ['perception']),
  beast('giant-bat', 'Giant Bat', 'Large', '1/4', 13, 22, { walk: 10, fly: 60 }, scores(15, 16, 11, 2, 12, 6), [attack('Bite', 4, '1d6+2', 'piercing')], 'Blindsight 60 ft., passive Perception 11', 'Echolocation. Keen Hearing.'),
]

export function formatSpeeds(value: CompanionSpeeds): string {
  const parts: string[] = []
  if (value.walk) parts.push(`${value.walk} ft.`)
  if (value.fly) parts.push(`fly ${value.fly} ft.`)
  if (value.swim) parts.push(`swim ${value.swim} ft.`)
  if (value.climb) parts.push(`climb ${value.climb} ft.`)
  if (value.burrow) parts.push(`burrow ${value.burrow} ft.`)
  return parts.join(', ')
}

export function challengeRatingValue(cr: string): number | null {
  const text = cr.trim()
  if (!text) return null
  if (text.includes('/')) {
    const [rawA, rawB] = text.split('/')
    const top = Number(rawA)
    const bottom = Number(rawB)
    if (!Number.isFinite(top) || !Number.isFinite(bottom) || bottom === 0) return null
    return top / bottom
  }
  const value = Number(text)
  return Number.isFinite(value) ? value : null
}

const SIZE_RANK: Record<string, number> = {
  tiny: 0,
  small: 1,
  medium: 2,
  large: 3,
  huge: 4,
  gargantuan: 5,
}

export function sizeRank(size: string): number | null {
  const rank = SIZE_RANK[size.trim().toLowerCase()]
  return rank === undefined ? null : rank
}

function copyTemplate(template: CreatureTemplate): CreatureTemplate {
  return structuredClone(template)
}

export function listCreatureTemplates(): CreatureTemplate[] {
  return CREATURE_TEMPLATES.map(copyTemplate)
}

export function getCreatureTemplate(id: string): CreatureTemplate | null {
  const found = CREATURE_TEMPLATES.find((row) => row.id === id)
  return found ? copyTemplate(found) : null
}

export function isFindFamiliarForm(id: string): boolean {
  return (FIND_FAMILIAR_IDS as readonly string[]).includes(id)
}

export function isPactChainExtraForm(id: string): boolean {
  return (PACT_CHAIN_EXTRA_IDS as readonly string[]).includes(id)
}

export type BeastMasterEligibility = {
  eligible: boolean
  reasons: string[]
  flySpeedAllowed: boolean
}

/**
 * Original 2014 Ranger’s Companion: a beast, Medium or smaller, CR 1/4 or lower.
 * The original feature does not ban a fly speed. Size still applies to fliers.
 */
export function beastMasterEligibility(creature: Pick<CreatureTemplate, 'creatureType' | 'size' | 'cr' | 'swarm' | 'flySpeed' | 'name'>): BeastMasterEligibility {
  const reasons: string[] = []
  if (creature.creatureType.trim().toLowerCase() !== 'beast') {
    reasons.push('A 2014 Beast Master companion must be a beast.')
  }
  if (creature.swarm || /\bswarm\b/i.test(creature.name)) {
    reasons.push('A swarm is not a legal 2014 Beast Master companion.')
  }
  const rank = sizeRank(creature.size)
  if (rank === null) reasons.push('Record the beast’s size.')
  else if (rank > 2) reasons.push('A 2014 Beast Master companion must be Medium or smaller.')
  const rating = challengeRatingValue(creature.cr)
  if (rating === null) reasons.push('Record the beast’s challenge rating.')
  else if (rating > 0.25) reasons.push('A 2014 Beast Master companion must be CR 1/4 or lower.')
  return { eligible: reasons.length === 0, reasons, flySpeedAllowed: true }
}

export function creatureEligibleFor(creature: CreatureTemplate, category: CreatureCategory): boolean {
  if (category === 'find-familiar') return isFindFamiliarForm(creature.id)
  if (category === 'pact-of-the-chain') return isFindFamiliarForm(creature.id) || isPactChainExtraForm(creature.id)
  if (category === 'beast-master') return beastMasterEligibility(creature).eligible
  return true
}

/** Creatures that belong in a category browser, including ones that fail that category’s rules. */
export function creatureListedFor(creature: CreatureTemplate, category: CreatureCategory): boolean {
  if (category === 'find-familiar') return isFindFamiliarForm(creature.id)
  if (category === 'pact-of-the-chain') return isFindFamiliarForm(creature.id) || isPactChainExtraForm(creature.id)
  if (category === 'beast-master') return creature.creatureType.trim().toLowerCase() === 'beast'
  return true
}

export function searchCreatureTemplates(
  query: string,
  category: CreatureCategory,
  options: { includeIneligible?: boolean } = {},
): CreatureTemplate[] {
  const needle = query.trim().toLowerCase()
  return listCreatureTemplates().filter((creature) => {
    if (!creatureListedFor(creature, category)) return false
    const eligible = creatureEligibleFor(creature, category)
    if (!eligible && !options.includeIneligible) return false
    if (!needle) return true
    const haystack = `${creature.name} ${creature.creatureType} ${creature.size} ${creature.id}`.toLowerCase()
    return haystack.includes(needle)
  })
}

export function findFamiliarForm(id: string): CreatureTemplate | null {
  return isFindFamiliarForm(id) ? getCreatureTemplate(id) : null
}

export function pactChainForm(id: string): CreatureTemplate | null {
  return isPactChainExtraForm(id) ? getCreatureTemplate(id) : null
}

export function beastMasterForm(id: string): CreatureTemplate | null {
  const creature = getCreatureTemplate(id)
  if (!creature || !beastMasterEligibility(creature).eligible) return null
  return creature
}

export function homebrewTemplate(id: string): CreatureTemplate | null {
  return getCreatureTemplate(id)
}

/** Compatibility lists for companion creation. Each call returns fresh copies. */
export function findFamiliarForms(): CreatureTemplate[] {
  return FIND_FAMILIAR_IDS.map((id) => getCreatureTemplate(id)).filter((row): row is CreatureTemplate => Boolean(row))
}

export function pactChainForms(): CreatureTemplate[] {
  return PACT_CHAIN_EXTRA_IDS.map((id) => getCreatureTemplate(id)).filter((row): row is CreatureTemplate => Boolean(row))
}

export function beastMasterForms(): CreatureTemplate[] {
  return listCreatureTemplates().filter((row) => beastMasterEligibility(row).eligible)
}
