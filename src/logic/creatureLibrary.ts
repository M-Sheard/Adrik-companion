/**
 * Central 2014 creature library.
 *
 * Templates are shared reference data. Creating or editing a companion copies
 * a template and never writes back to it. Official companion rules are applied
 * on the companion record, not by changing the library.
 *
 * Stat blocks below were checked against the SRD 5.1 monster entries. They are
 * adapted or condensed for this application. This is not a full Monster Manual.
 * New templates can be appended to CREATURE_TEMPLATES.
 */

import type { Ability, CompanionAbilityScores, CompanionAttack, CompanionSpeeds } from '../types.ts'

export const CREATURE_LIBRARY_SOURCE = 'SRD 5.1'
export const CREATURE_LIBRARY_LICENSE = 'CC BY 4.0'
export const CREATURE_LIBRARY_ATTRIBUTION =
  'This work includes material taken from the System Reference Document 5.1 (“SRD 5.1”) by Wizards of the Coast LLC and available at https://dnd.wizards.com/resources/systems-reference-document. The SRD 5.1 is licensed under the Creative Commons Attribution 4.0 International License available at https://creativecommons.org/licenses/by/4.0/legalcode.'
export const CREATURE_LIBRARY_ADAPTATION =
  'Creature entries in this library have been adapted or condensed for this application.'
export const CREATURE_LIBRARY_SOURCE_NOTICE =
  'A template is marked SRD 5.1 only when that creature’s own stat block was checked in the SRD 5.1. The attribution above does not license an entry that has not been checked.'

/** Template ids whose stat blocks were checked against the SRD 5.1 monster entries. */
export const VERIFIED_SRD_TEMPLATE_IDS = [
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
  'imp',
  'pseudodragon',
  'quasit',
  'sprite',
  'wolf',
  'panther',
  'mastiff',
  'boar',
  'pony',
  'mule',
  'giant-badger',
  'giant-weasel',
  'giant-wolf-spider',
  'giant-poisonous-snake',
  'giant-frog',
  'giant-rat',
  'giant-crab',
  'flying-snake',
  'blood-hawk',
  'baboon',
  'deer',
  'eagle',
  'hyena',
  'jackal',
  'badger',
  'goat',
  'giant-fire-beetle',
  'scorpion',
  'vulture',
  'swarm-of-rats',
  'black-bear',
  'brown-bear',
  'giant-bat',
] as const

export function isVerifiedSrdTemplate(id: string): boolean {
  return (VERIFIED_SRD_TEMPLATE_IDS as readonly string[]).includes(id)
}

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
  const verified = isVerifiedSrdTemplate(id)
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
    source: verified ? CREATURE_LIBRARY_SOURCE : 'Unverified',
    license: verified ? CREATURE_LIBRARY_LICENSE : '',
    reference: verified ? `${CREATURE_LIBRARY_SOURCE}: ${name}` : `${name} (source not verified)`,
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
  beast('bat', 'Bat', 'Tiny', '0', 12, 1, { walk: 5, fly: 30 }, scores(2, 15, 8, 2, 12, 4), [attack('Bite', 0, '1', 'piercing', 'Reach 5 ft.')], 'Blindsight 60 ft., passive Perception 11. Languages —.', 'Echolocation. Keen Hearing.'),
  beast('cat', 'Cat', 'Tiny', '0', 12, 2, { walk: 40, climb: 30 }, scores(3, 15, 10, 3, 12, 7), [attack('Claws', 0, '1', 'slashing', 'Reach 5 ft.')], 'Passive Perception 13. Languages —.', 'Keen Smell.', ['perception', 'stealth']),
  beast('crab', 'Crab', 'Tiny', '0', 11, 2, { walk: 20, swim: 20 }, scores(2, 11, 10, 1, 8, 2), [attack('Claw', 0, '1', 'bludgeoning', 'Reach 5 ft.')], 'Blindsight 30 ft., passive Perception 9. Languages —.', 'Amphibious. Natural armor.', ['stealth']),
  beast('frog', 'Frog', 'Tiny', '0', 11, 1, { walk: 20, swim: 20 }, scores(1, 13, 8, 1, 8, 3), [], 'Darkvision 30 ft., passive Perception 11. Languages —.', 'Amphibious. Standing Leap: long jump 10 ft., high jump 5 ft. No effective attacks.', ['perception', 'stealth']),
  beast('hawk', 'Hawk', 'Tiny', '0', 13, 1, { walk: 10, fly: 60 }, scores(5, 16, 8, 2, 14, 6), [attack('Talons', 5, '1', 'slashing', 'Reach 5 ft.')], 'Passive Perception 14. Languages —.', 'Keen Sight.', ['perception']),
  beast('lizard', 'Lizard', 'Tiny', '0', 10, 2, { walk: 20, climb: 20 }, scores(2, 11, 10, 1, 8, 3), [attack('Bite', 0, '1', 'piercing', 'Reach 5 ft.')], 'Darkvision 30 ft., passive Perception 9. Languages —.', ''),
  beast('octopus', 'Octopus', 'Small', '0', 12, 3, { walk: 5, swim: 30 }, scores(4, 15, 11, 3, 10, 4), [attack('Tentacles', 4, '1', 'bludgeoning', 'Reach 5 ft. Target is grappled (escape DC 10). Until the grapple ends, the octopus cannot use its tentacles on another target.')], 'Darkvision 30 ft., passive Perception 12. Languages —.', 'Hold Breath 30 minutes. Underwater Camouflage. Water Breathing. Ink Cloud, recharges after a short or long rest: underwater, a 5 ft. radius is heavily obscured for 1 minute, then the octopus can Dash as a bonus action.', ['perception', 'stealth']),
  beast('owl', 'Owl', 'Tiny', '0', 11, 1, { walk: 5, fly: 60 }, scores(3, 13, 8, 2, 12, 7), [attack('Talons', 3, '1', 'slashing', 'Reach 5 ft.')], 'Darkvision 120 ft., passive Perception 13. Languages —.', 'Flyby. Keen Hearing and Sight.', ['perception', 'stealth']),
  beast('poisonous-snake', 'Poisonous Snake', 'Tiny', '1/8', 13, 2, { walk: 30, swim: 30 }, scores(2, 16, 11, 1, 10, 3), [attack('Bite', 5, '1', 'piercing', 'Reach 5 ft. DC 10 Constitution, 5 (2d4) poison on a failed save, or half as much on a success.')], 'Blindsight 10 ft., passive Perception 10. Languages —.', ''),
  beast('quipper', 'Quipper', 'Tiny', '0', 13, 1, { swim: 40 }, scores(2, 16, 9, 1, 7, 2), [attack('Bite', 5, '1', 'piercing', 'Reach 5 ft.')], 'Darkvision 60 ft., passive Perception 8. Languages —.', 'Blood Frenzy. Water Breathing.'),
  beast('rat', 'Rat', 'Tiny', '0', 10, 1, { walk: 20 }, scores(2, 11, 9, 2, 10, 4), [attack('Bite', 0, '1', 'piercing', 'Reach 5 ft.')], 'Darkvision 30 ft., passive Perception 10. Languages —.', 'Keen Smell.'),
  beast('raven', 'Raven', 'Tiny', '0', 12, 1, { walk: 10, fly: 50 }, scores(2, 14, 8, 2, 12, 6), [attack('Beak', 4, '1', 'piercing', 'Reach 5 ft.')], 'Passive Perception 13. Languages —.', 'Mimicry. A hearer can tell the sounds are imitations with a DC 10 Insight check.', ['perception']),
  beast('sea-horse', 'Sea Horse', 'Tiny', '0', 11, 1, { swim: 20 }, scores(1, 12, 8, 1, 10, 2), [], 'Passive Perception 10. Languages —.', 'Water Breathing. No attacks.'),
  beast('spider', 'Spider', 'Tiny', '0', 12, 1, { walk: 20, climb: 20 }, scores(2, 14, 8, 1, 10, 2), [attack('Bite', 4, '1', 'piercing', 'Reach 5 ft. DC 9 Constitution or 2 (1d4) poison damage.')], 'Darkvision 30 ft., passive Perception 10. Languages —.', 'Spider Climb. Web Sense. Web Walker.', ['stealth']),
  beast('weasel', 'Weasel', 'Tiny', '0', 13, 1, { walk: 30 }, scores(3, 16, 8, 2, 12, 3), [attack('Bite', 5, '1', 'piercing', 'Reach 5 ft.')], 'Passive Perception 13. Languages —.', 'Keen Hearing and Smell.', ['perception', 'stealth']),
  creature('imp', 'Imp', 'fiend', 'Tiny', '1', 13, 10, { walk: 20, fly: 40 }, scores(6, 17, 13, 11, 12, 14), [attack('Sting', 5, '1d4+3', 'piercing', 'Bite in beast form. Reach 5 ft. DC 11 Constitution, 10 (3d6) poison on a failed save, or half as much on a success.')], 'Darkvision 120 ft., passive Perception 11. Languages Infernal, Common. Resistances: cold; bludgeoning, piercing, and slashing from nonmagical attacks that are not silvered. Immunities: fire, poison, poisoned.', 'Fiend (devil, shapechanger). Shapechanger: rat, raven, or spider form. Devil’s Sight. Magic Resistance. Invisibility until it attacks or concentration ends.', ['deception', 'insight', 'persuasion', 'stealth']),
  creature('pseudodragon', 'Pseudodragon', 'dragon', 'Tiny', '1/4', 13, 7, { walk: 15, fly: 60 }, scores(6, 15, 13, 10, 12, 10), [attack('Bite', 4, '1d4+2', 'piercing', 'Reach 5 ft.'), attack('Sting', 4, '1d4+2', 'piercing', 'Reach 5 ft. DC 11 Constitution or poisoned for 1 hour. If the save fails by 5 or more, the target falls unconscious for the same duration, or until it takes damage or another creature uses an action to shake it awake.')], 'Blindsight 10 ft., darkvision 60 ft., passive Perception 13. Languages: understands Common and Draconic but cannot speak. Natural armor.', 'Keen Senses. Magic Resistance. Limited Telepathy 100 ft.', ['perception', 'stealth']),
  creature('quasit', 'Quasit', 'fiend', 'Tiny', '1', 13, 7, { walk: 40 }, scores(5, 17, 10, 7, 10, 10), [attack('Claws', 4, '1d4+3', 'piercing', 'Bite in beast form. Reach 5 ft. DC 10 Constitution or 5 (2d4) poison damage and poisoned for 1 minute. The target can repeat the save at the end of each of its turns, ending the effect on a success.')], 'Darkvision 120 ft., passive Perception 10. Languages Abyssal, Common. Resistances: cold, fire, lightning; bludgeoning, piercing, and slashing from nonmagical attacks. Immunities: poison, poisoned.', 'Fiend (demon, shapechanger). Shapechanger: bat, centipede, or toad form. Magic Resistance. Scare (1/day): DC 10 Wisdom or frightened for 1 minute. Invisibility until it attacks, uses Scare, or concentration ends.', ['stealth']),
  creature('sprite', 'Sprite', 'fey', 'Tiny', '1/4', 15, 2, { walk: 10, fly: 40 }, scores(3, 18, 10, 14, 13, 11), [attack('Longsword', 2, '1', 'slashing', 'Reach 5 ft.'), attack('Shortbow', 6, '1', 'piercing', 'Range 40/160 ft. On a hit, the target must succeed on a DC 10 Constitution saving throw or become poisoned for 1 minute. If the saving throw result is 5 or lower, the poisoned target falls unconscious for the same duration, or until it takes damage or another creature takes an action to shake it awake.')], 'Passive Perception 13. Languages Common, Elvish, Sylvan. Leather armor.', 'Heart Sight: touch, learns current emotion; DC 10 Charisma or also learns alignment. Celestials, fiends, and undead automatically fail. Invisibility until it attacks, casts a spell, or concentration ends.', ['perception', 'stealth']),
  beast('wolf', 'Wolf', 'Medium', '1/4', 13, 11, { walk: 40 }, scores(12, 15, 12, 3, 12, 6), [attack('Bite', 4, '2d4+2', 'piercing', 'Reach 5 ft. If the target is a creature, DC 11 Strength or knocked prone.')], 'Passive Perception 13. Languages —.', 'Keen Hearing and Smell. Pack Tactics. Natural armor.', ['perception', 'stealth']),
  beast('panther', 'Panther', 'Medium', '1/4', 12, 13, { walk: 50, climb: 40 }, scores(14, 15, 10, 3, 14, 7), [attack('Bite', 4, '1d6+2', 'piercing', 'Reach 5 ft.'), attack('Claw', 4, '1d4+2', 'slashing', 'Reach 5 ft.')], 'Passive Perception 14. Languages —.', 'Keen Smell. Pounce: move 20 ft. straight and hit with a claw, DC 12 Strength or prone; if prone, one bite as a bonus action.', ['perception', 'stealth']),
  beast('mastiff', 'Mastiff', 'Medium', '1/8', 12, 5, { walk: 40 }, scores(13, 14, 12, 3, 12, 7), [attack('Bite', 3, '1d6+1', 'piercing', 'Reach 5 ft. If the target is a creature, DC 11 Strength or knocked prone.')], 'Passive Perception 13. Languages —.', 'Keen Hearing and Smell.', ['perception']),
  beast('boar', 'Boar', 'Medium', '1/4', 11, 11, { walk: 40 }, scores(13, 11, 12, 2, 9, 5), [attack('Tusk', 3, '1d6+1', 'slashing', 'Reach 5 ft.')], 'Passive Perception 9. Languages —.', 'Charge: move 20 ft. straight and hit with a tusk, extra 3 (1d6) slashing, DC 11 Strength or prone. Relentless, recharges after a short or long rest: 7 damage or less that would drop it to 0 leaves it at 1. Natural armor.'),
  beast('pony', 'Pony', 'Medium', '1/8', 10, 11, { walk: 40 }, scores(15, 10, 13, 2, 11, 7), [attack('Hooves', 4, '2d4+2', 'bludgeoning', 'Reach 5 ft.')], 'Passive Perception 10. Languages —.', ''),
  beast('mule', 'Mule', 'Medium', '1/8', 10, 11, { walk: 40 }, scores(14, 10, 13, 2, 10, 5), [attack('Hooves', 2, '1d4+2', 'bludgeoning', 'Reach 5 ft.')], 'Passive Perception 10. Languages —.', 'Beast of Burden. Sure-Footed.'),
  beast('giant-badger', 'Giant Badger', 'Medium', '1/4', 10, 13, { walk: 30, burrow: 10 }, scores(13, 10, 15, 2, 12, 5), [attack('Bite', 3, '1d6+1', 'piercing', 'Reach 5 ft.'), attack('Claws', 3, '2d4+1', 'slashing', 'Reach 5 ft.')], 'Darkvision 30 ft., passive Perception 11. Languages —.', 'Keen Smell. Multiattack: one bite and one claws.'),
  beast('giant-weasel', 'Giant Weasel', 'Medium', '1/8', 13, 9, { walk: 40 }, scores(11, 16, 10, 4, 12, 5), [attack('Bite', 5, '1d4+3', 'piercing', 'Reach 5 ft.')], 'Darkvision 60 ft., passive Perception 13. Languages —.', 'Keen Hearing and Smell.', ['perception', 'stealth']),
  beast('giant-wolf-spider', 'Giant Wolf Spider', 'Medium', '1/4', 13, 11, { walk: 40, climb: 40 }, scores(12, 16, 13, 3, 12, 4), [attack('Bite', 3, '1d6+1', 'piercing', 'Reach 5 ft. DC 11 Constitution, 7 (2d6) poison on a failed save, or half as much on a success. If the poison drops the target to 0 hit points, it is stable but poisoned for 1 hour and paralyzed while poisoned this way.')], 'Blindsight 10 ft., darkvision 60 ft., passive Perception 13. Languages —.', 'Spider Climb. Web Sense. Web Walker.', ['perception', 'stealth']),
  beast('giant-poisonous-snake', 'Giant Poisonous Snake', 'Medium', '1/4', 14, 11, { walk: 30, swim: 30 }, scores(10, 18, 13, 2, 10, 3), [attack('Bite', 6, '1d4+4', 'piercing', 'Reach 10 ft. DC 11 Constitution, 10 (3d6) poison on a failed save, or half as much on a success.')], 'Blindsight 10 ft., passive Perception 12. Languages —.', '', ['perception']),
  beast('giant-frog', 'Giant Frog', 'Medium', '1/4', 11, 18, { walk: 30, swim: 30 }, scores(12, 13, 11, 2, 10, 3), [attack('Bite', 3, '1d6+1', 'piercing', 'Reach 5 ft. Target is grappled (escape DC 11) and restrained. Until the grapple ends, the frog cannot bite another target.'), attack('Swallow', 3, '2d4', 'acid', 'Bite attack against a Small or smaller target the frog is grappling. On a hit, the target is swallowed. The swallowed target takes 5 (2d4) acid damage at the start of each of the frog’s turns. The frog can swallow only one target at a time.')], 'Darkvision 30 ft., passive Perception 12. Languages —.', 'Amphibious. Standing Leap: long jump 20 ft., high jump 10 ft.', ['perception', 'stealth']),
  beast('giant-rat', 'Giant Rat', 'Small', '1/8', 12, 7, { walk: 30 }, scores(7, 15, 11, 2, 10, 4), [attack('Bite', 4, '1d4+2', 'piercing', 'Reach 5 ft.')], 'Darkvision 60 ft., passive Perception 10. Languages —.', 'Keen Smell. Pack Tactics.'),
  beast('giant-crab', 'Giant Crab', 'Medium', '1/8', 15, 13, { walk: 30, swim: 30 }, scores(13, 15, 11, 1, 9, 3), [attack('Claw', 3, '1d6+1', 'bludgeoning', 'Reach 5 ft. Target is grappled (escape DC 11). The crab has two claws, each of which can grapple only one target.')], 'Blindsight 30 ft., passive Perception 9. Languages —.', 'Amphibious. Natural armor.', ['stealth']),
  beast('flying-snake', 'Flying Snake', 'Tiny', '1/8', 14, 5, { walk: 30, fly: 60, swim: 30 }, scores(4, 18, 11, 2, 12, 5), [attack('Bite', 6, '1', 'piercing', 'Reach 5 ft. Plus 7 (3d4) poison damage.')], 'Blindsight 10 ft., passive Perception 11. Languages —.', 'Flyby.'),
  beast('blood-hawk', 'Blood Hawk', 'Small', '1/8', 12, 7, { walk: 10, fly: 60 }, scores(6, 14, 10, 3, 14, 5), [attack('Beak', 4, '1d4+2', 'piercing', 'Reach 5 ft.')], 'Passive Perception 14. Languages —.', 'Keen Sight. Pack Tactics.', ['perception']),
  beast('baboon', 'Baboon', 'Small', '0', 12, 3, { walk: 30, climb: 30 }, scores(8, 14, 11, 4, 12, 6), [attack('Bite', 1, '1d4-1', 'piercing', 'Reach 5 ft.')], 'Passive Perception 11. Languages —.', 'Pack Tactics.'),
  beast('deer', 'Deer', 'Medium', '0', 13, 4, { walk: 50 }, scores(11, 16, 11, 2, 14, 5), [attack('Bite', 2, '1d4', 'piercing', 'Reach 5 ft.')], 'Passive Perception 12. Languages —.', ''),
  beast('eagle', 'Eagle', 'Small', '0', 12, 3, { walk: 10, fly: 60 }, scores(6, 15, 10, 2, 14, 7), [attack('Talons', 4, '1d4+2', 'slashing', 'Reach 5 ft.')], 'Passive Perception 14. Languages —.', 'Keen Sight.', ['perception']),
  beast('hyena', 'Hyena', 'Medium', '0', 11, 5, { walk: 50 }, scores(11, 13, 12, 2, 12, 5), [attack('Bite', 2, '1d6', 'piercing', 'Reach 5 ft.')], 'Passive Perception 13. Languages —.', 'Pack Tactics.', ['perception']),
  beast('jackal', 'Jackal', 'Small', '0', 12, 3, { walk: 40 }, scores(8, 15, 11, 3, 12, 6), [attack('Bite', 1, '1d4-1', 'piercing', 'Reach 5 ft.')], 'Passive Perception 13. Languages —.', 'Keen Hearing and Smell. Pack Tactics.', ['perception']),
  beast('badger', 'Badger', 'Tiny', '0', 10, 3, { walk: 20, burrow: 5 }, scores(4, 11, 12, 2, 12, 5), [attack('Bite', 2, '1', 'piercing', 'Reach 5 ft.')], 'Darkvision 30 ft., passive Perception 11. Languages —.', 'Keen Smell.'),
  beast('goat', 'Goat', 'Medium', '0', 10, 4, { walk: 40 }, scores(12, 10, 11, 2, 10, 5), [attack('Ram', 3, '1d4+1', 'bludgeoning', 'Reach 5 ft.')], 'Passive Perception 10. Languages —.', 'Charge: move 20 ft. straight and hit with a ram, extra 2 (1d4) bludgeoning, DC 10 Strength or prone. Sure-Footed.'),
  beast('giant-fire-beetle', 'Giant Fire Beetle', 'Small', '0', 13, 4, { walk: 30 }, scores(8, 10, 12, 1, 7, 3), [attack('Bite', 1, '1d6-1', 'slashing', 'Reach 5 ft.')], 'Blindsight 30 ft., passive Perception 8. Languages —.', 'Illumination: bright light 10 ft. and dim light for another 10 ft. Natural armor.'),
  beast('scorpion', 'Scorpion', 'Tiny', '0', 11, 1, { walk: 10 }, scores(2, 11, 8, 1, 8, 2), [attack('Sting', 2, '1', 'piercing', 'Reach 5 ft. DC 9 Constitution, 4 (1d8) poison on a failed save, or half as much on a success.')], 'Blindsight 10 ft., passive Perception 9. Languages —.', 'Natural armor.'),
  beast('vulture', 'Vulture', 'Medium', '0', 10, 5, { walk: 10, fly: 50 }, scores(7, 10, 13, 2, 12, 4), [attack('Beak', 2, '1d4', 'piercing', 'Reach 5 ft.')], 'Passive Perception 13. Languages —.', 'Keen Sight and Smell. Pack Tactics.', ['perception']),
  creature('swarm-of-rats', 'Swarm of Rats', 'beast', 'Medium', '1/4', 10, 24, { walk: 30 }, scores(9, 11, 9, 2, 10, 3), [attack('Bites', 2, '2d6', 'piercing', 'Reach 0 ft., one target in the swarm’s space. 3 (1d6) piercing if the swarm has half its hit points or fewer.')], 'Darkvision 30 ft., passive Perception 10. Languages —. Resistances: bludgeoning, piercing, slashing. Condition immunities: charmed, frightened, grappled, paralyzed, petrified, prone, restrained, stunned.', 'Swarm of Tiny beasts. Keen Smell. Swarm: can occupy another creature’s space and move through any opening large enough for a Tiny rat. Cannot regain hit points or gain temporary hit points.', [], true),
  beast('black-bear', 'Black Bear', 'Medium', '1/2', 11, 19, { walk: 40, climb: 30 }, scores(15, 10, 14, 2, 12, 7), [attack('Bite', 3, '1d6+2', 'piercing', 'Reach 5 ft.'), attack('Claws', 3, '2d4+2', 'slashing', 'Reach 5 ft.')], 'Passive Perception 13. Languages —.', 'Keen Smell. Multiattack: one bite and one claws. Natural armor.', ['perception']),
  beast('brown-bear', 'Brown Bear', 'Large', '1', 11, 34, { walk: 40, climb: 30 }, scores(19, 10, 16, 2, 13, 7), [attack('Bite', 5, '1d8+4', 'piercing', 'Reach 5 ft.'), attack('Claws', 5, '2d6+4', 'slashing', 'Reach 5 ft.')], 'Passive Perception 13. Languages —.', 'Keen Smell. Multiattack: one bite and one claws. Natural armor.', ['perception']),
  beast('giant-bat', 'Giant Bat', 'Large', '1/4', 13, 22, { walk: 10, fly: 60 }, scores(15, 16, 11, 2, 12, 6), [attack('Bite', 4, '1d6+2', 'piercing', 'Reach 5 ft.')], 'Blindsight 60 ft., passive Perception 11. Languages —.', 'Echolocation. Keen Hearing.'),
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
