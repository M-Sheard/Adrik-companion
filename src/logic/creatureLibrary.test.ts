import { describe, expect, it } from 'vitest'
import {
  CREATURE_LIBRARY_ADAPTATION,
  CREATURE_LIBRARY_ATTRIBUTION,
  CREATURE_LIBRARY_SOURCE_NOTICE,
  beastMasterEligibility,
  beastMasterForm,
  beastMasterForms,
  findFamiliarForm,
  findFamiliarForms,
  getCreatureTemplate,
  listCreatureTemplates,
  pactChainForms,
  searchCreatureTemplates,
} from './creatureLibrary.ts'

describe('creature library', () => {
  it('includes every 2014 Find Familiar form and Pact of the Chain extra with SRD source data', () => {
    expect(findFamiliarForms().map((row) => row.id)).toEqual([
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
    ])
    expect(pactChainForms().map((row) => row.id)).toEqual(['imp', 'pseudodragon', 'quasit', 'sprite'])
    const owl = findFamiliarForm('owl')
    expect(owl?.ac).toBe(11)
    expect(owl?.maxHp).toBe(1)
    expect(owl?.speeds.fly).toBe(60)
    expect(owl?.source).toBe('SRD 5.1')
    expect(owl?.license).toBe('CC BY 4.0')
    expect(findFamiliarForm('imp')).toBeNull()
  })

  it('returns copies so editing a lookup cannot change the stored template', () => {
    const first = getCreatureTemplate('wolf')
    expect(first).not.toBeNull()
    if (!first) return
    first.ac = 99
    first.maxHp = 1
    first.attacks[0]!.damage = '99'
    const second = getCreatureTemplate('wolf')
    expect(second?.ac).toBe(13)
    expect(second?.maxHp).toBe(11)
    expect(second?.attacks[0]?.damage).toBe('2d4+2')
  })

  it('searches eligible creatures and keeps official categories separate', () => {
    const familiarHits = searchCreatureTemplates('owl', 'find-familiar')
    expect(familiarHits.map((row) => row.id)).toEqual(['owl'])
    expect(searchCreatureTemplates('imp', 'find-familiar')).toEqual([])
    expect(searchCreatureTemplates('imp', 'pact-of-the-chain').map((row) => row.id)).toEqual(['imp'])
    expect(searchCreatureTemplates('wolf', 'beast-master').map((row) => row.id)).toEqual(['wolf', 'giant-wolf-spider'])
    expect(searchCreatureTemplates('wolf', 'find-familiar')).toEqual([])
  })

  it('refuses bears and Large fliers for 2014 Beast Master, and allows a legal fly speed', () => {
    const blackBear = getCreatureTemplate('black-bear')!
    const brownBear = getCreatureTemplate('brown-bear')!
    const giantBat = getCreatureTemplate('giant-bat')!
    const hawk = getCreatureTemplate('hawk')!
    expect(beastMasterEligibility(blackBear).eligible).toBe(false)
    expect(beastMasterEligibility(blackBear).reasons.join(' ')).toMatch(/CR 1\/4/)
    expect(beastMasterEligibility(brownBear).eligible).toBe(false)
    expect(beastMasterEligibility(brownBear).reasons.join(' ')).toMatch(/Medium or smaller/)
    expect(beastMasterEligibility(giantBat).eligible).toBe(false)
    expect(beastMasterEligibility(hawk).eligible).toBe(true)
    expect(beastMasterEligibility(hawk).flySpeedAllowed).toBe(true)
    expect(beastMasterForm('black-bear')).toBeNull()
    expect(beastMasterForm('hawk')?.flySpeed).toBe(true)
    expect(beastMasterForms().some((row) => row.id === 'black-bear' || row.id === 'brown-bear')).toBe(false)
    expect(searchCreatureTemplates('bear', 'beast-master')).toEqual([])
    const shown = searchCreatureTemplates('bear', 'beast-master', { includeIneligible: true })
    expect(shown.map((row) => row.id).sort()).toEqual(['black-bear', 'brown-bear'])
    expect(searchCreatureTemplates('imp', 'beast-master', { includeIneligible: true })).toEqual([])
    const swarm = getCreatureTemplate('swarm-of-rats')!
    expect(beastMasterEligibility(swarm).eligible).toBe(false)
    expect(beastMasterEligibility(swarm).reasons.join(' ')).toMatch(/swarm/i)
  })
})

const SRD_ATTRIBUTION =
  'This work includes material taken from the System Reference Document 5.1 (“SRD 5.1”) by Wizards of the Coast LLC and available at https://dnd.wizards.com/resources/systems-reference-document. The SRD 5.1 is licensed under the Creative Commons Attribution 4.0 International License available at https://creativecommons.org/licenses/by/4.0/legalcode.'

type ExpectedAttack = {
  name: string
  attackBonus: number
  damage: string
  damageType: string
  notesInclude: string[]
}

type ExpectedCreature = {
  id: string
  name: string
  creatureType: string
  size: string
  cr: string
  ac: number
  maxHp: number
  speeds: { walk: number; fly: number; swim: number; climb: number; burrow: number }
  scores: [number, number, number, number, number, number]
  skills: string[]
  senses: string[]
  languages: string
  attacks: ExpectedAttack[]
  features: string[]
}

const SRD_CREATURES: ExpectedCreature[] = [
  {
    id: 'bat',
    name: 'Bat',
    creatureType: 'beast',
    size: 'Tiny',
    cr: '0',
    ac: 12,
    maxHp: 1,
    speeds: { walk: 5, fly: 30, swim: 0, climb: 0, burrow: 0 },
    scores: [2, 15, 8, 2, 12, 4],
    skills: [],
    senses: ['Blindsight 60 ft.', 'passive Perception 11'],
    languages: 'Languages —.',
    attacks: [{ name: 'Bite', attackBonus: 0, damage: '1', damageType: 'piercing', notesInclude: ['Reach 5 ft.'] }],
    features: ['Echolocation', 'Keen Hearing'],
  },
  {
    id: 'cat',
    name: 'Cat',
    creatureType: 'beast',
    size: 'Tiny',
    cr: '0',
    ac: 12,
    maxHp: 2,
    speeds: { walk: 40, fly: 0, swim: 0, climb: 30, burrow: 0 },
    scores: [3, 15, 10, 3, 12, 7],
    skills: ['perception', 'stealth'],
    senses: ['passive Perception 13'],
    languages: 'Languages —.',
    attacks: [{ name: 'Claws', attackBonus: 0, damage: '1', damageType: 'slashing', notesInclude: ['Reach 5 ft.'] }],
    features: ['Keen Smell'],
  },
  {
    id: 'crab',
    name: 'Crab',
    creatureType: 'beast',
    size: 'Tiny',
    cr: '0',
    ac: 11,
    maxHp: 2,
    speeds: { walk: 20, fly: 0, swim: 20, climb: 0, burrow: 0 },
    scores: [2, 11, 10, 1, 8, 2],
    skills: ['stealth'],
    senses: ['Blindsight 30 ft.', 'passive Perception 9'],
    languages: 'Languages —.',
    attacks: [{ name: 'Claw', attackBonus: 0, damage: '1', damageType: 'bludgeoning', notesInclude: ['Reach 5 ft.'] }],
    features: ['Amphibious'],
  },
  {
    id: 'frog',
    name: 'Frog',
    creatureType: 'beast',
    size: 'Tiny',
    cr: '0',
    ac: 11,
    maxHp: 1,
    speeds: { walk: 20, fly: 0, swim: 20, climb: 0, burrow: 0 },
    scores: [1, 13, 8, 1, 8, 3],
    skills: ['perception', 'stealth'],
    senses: ['Darkvision 30 ft.', 'passive Perception 11'],
    languages: 'Languages —.',
    attacks: [],
    features: ['Amphibious', 'Standing Leap', 'No effective attacks'],
  },
  {
    id: 'hawk',
    name: 'Hawk',
    creatureType: 'beast',
    size: 'Tiny',
    cr: '0',
    ac: 13,
    maxHp: 1,
    speeds: { walk: 10, fly: 60, swim: 0, climb: 0, burrow: 0 },
    scores: [5, 16, 8, 2, 14, 6],
    skills: ['perception'],
    senses: ['passive Perception 14'],
    languages: 'Languages —.',
    attacks: [{ name: 'Talons', attackBonus: 5, damage: '1', damageType: 'slashing', notesInclude: ['Reach 5 ft.'] }],
    features: ['Keen Sight'],
  },
  {
    id: 'lizard',
    name: 'Lizard',
    creatureType: 'beast',
    size: 'Tiny',
    cr: '0',
    ac: 10,
    maxHp: 2,
    speeds: { walk: 20, fly: 0, swim: 0, climb: 20, burrow: 0 },
    scores: [2, 11, 10, 1, 8, 3],
    skills: [],
    senses: ['Darkvision 30 ft.', 'passive Perception 9'],
    languages: 'Languages —.',
    attacks: [{ name: 'Bite', attackBonus: 0, damage: '1', damageType: 'piercing', notesInclude: ['Reach 5 ft.'] }],
    features: [],
  },
  {
    id: 'octopus',
    name: 'Octopus',
    creatureType: 'beast',
    size: 'Small',
    cr: '0',
    ac: 12,
    maxHp: 3,
    speeds: { walk: 5, fly: 0, swim: 30, climb: 0, burrow: 0 },
    scores: [4, 15, 11, 3, 10, 4],
    skills: ['perception', 'stealth'],
    senses: ['Darkvision 30 ft.', 'passive Perception 12'],
    languages: 'Languages —.',
    attacks: [
      {
        name: 'Tentacles',
        attackBonus: 4,
        damage: '1',
        damageType: 'bludgeoning',
        notesInclude: ['escape DC 10', 'cannot use its tentacles on another target'],
      },
    ],
    features: ['Hold Breath', 'Underwater Camouflage', 'Water Breathing', 'Ink Cloud'],
  },
  {
    id: 'owl',
    name: 'Owl',
    creatureType: 'beast',
    size: 'Tiny',
    cr: '0',
    ac: 11,
    maxHp: 1,
    speeds: { walk: 5, fly: 60, swim: 0, climb: 0, burrow: 0 },
    scores: [3, 13, 8, 2, 12, 7],
    skills: ['perception', 'stealth'],
    senses: ['Darkvision 120 ft.', 'passive Perception 13'],
    languages: 'Languages —.',
    attacks: [{ name: 'Talons', attackBonus: 3, damage: '1', damageType: 'slashing', notesInclude: ['Reach 5 ft.'] }],
    features: ['Flyby', 'Keen Hearing and Sight'],
  },
  {
    id: 'poisonous-snake',
    name: 'Poisonous Snake',
    creatureType: 'beast',
    size: 'Tiny',
    cr: '1/8',
    ac: 13,
    maxHp: 2,
    speeds: { walk: 30, fly: 0, swim: 30, climb: 0, burrow: 0 },
    scores: [2, 16, 11, 1, 10, 3],
    skills: [],
    senses: ['Blindsight 10 ft.', 'passive Perception 10'],
    languages: 'Languages —.',
    attacks: [
      {
        name: 'Bite',
        attackBonus: 5,
        damage: '1',
        damageType: 'piercing',
        notesInclude: ['DC 10 Constitution', '5 (2d4) poison', 'half as much on a success'],
      },
    ],
    features: [],
  },
  {
    id: 'quipper',
    name: 'Quipper',
    creatureType: 'beast',
    size: 'Tiny',
    cr: '0',
    ac: 13,
    maxHp: 1,
    speeds: { walk: 0, fly: 0, swim: 40, climb: 0, burrow: 0 },
    scores: [2, 16, 9, 1, 7, 2],
    skills: [],
    senses: ['Darkvision 60 ft.', 'passive Perception 8'],
    languages: 'Languages —.',
    attacks: [{ name: 'Bite', attackBonus: 5, damage: '1', damageType: 'piercing', notesInclude: ['Reach 5 ft.'] }],
    features: ['Blood Frenzy', 'Water Breathing'],
  },
  {
    id: 'rat',
    name: 'Rat',
    creatureType: 'beast',
    size: 'Tiny',
    cr: '0',
    ac: 10,
    maxHp: 1,
    speeds: { walk: 20, fly: 0, swim: 0, climb: 0, burrow: 0 },
    scores: [2, 11, 9, 2, 10, 4],
    skills: [],
    senses: ['Darkvision 30 ft.', 'passive Perception 10'],
    languages: 'Languages —.',
    attacks: [{ name: 'Bite', attackBonus: 0, damage: '1', damageType: 'piercing', notesInclude: ['Reach 5 ft.'] }],
    features: ['Keen Smell'],
  },
  {
    id: 'raven',
    name: 'Raven',
    creatureType: 'beast',
    size: 'Tiny',
    cr: '0',
    ac: 12,
    maxHp: 1,
    speeds: { walk: 10, fly: 50, swim: 0, climb: 0, burrow: 0 },
    scores: [2, 14, 8, 2, 12, 6],
    skills: ['perception'],
    senses: ['passive Perception 13'],
    languages: 'Languages —.',
    attacks: [{ name: 'Beak', attackBonus: 4, damage: '1', damageType: 'piercing', notesInclude: ['Reach 5 ft.'] }],
    features: ['Mimicry', 'DC 10 Insight'],
  },
  {
    id: 'sea-horse',
    name: 'Sea Horse',
    creatureType: 'beast',
    size: 'Tiny',
    cr: '0',
    ac: 11,
    maxHp: 1,
    speeds: { walk: 0, fly: 0, swim: 20, climb: 0, burrow: 0 },
    scores: [1, 12, 8, 1, 10, 2],
    skills: [],
    senses: ['passive Perception 10'],
    languages: 'Languages —.',
    attacks: [],
    features: ['Water Breathing'],
  },
  {
    id: 'spider',
    name: 'Spider',
    creatureType: 'beast',
    size: 'Tiny',
    cr: '0',
    ac: 12,
    maxHp: 1,
    speeds: { walk: 20, fly: 0, swim: 0, climb: 20, burrow: 0 },
    scores: [2, 14, 8, 1, 10, 2],
    skills: ['stealth'],
    senses: ['Darkvision 30 ft.', 'passive Perception 10'],
    languages: 'Languages —.',
    attacks: [
      {
        name: 'Bite',
        attackBonus: 4,
        damage: '1',
        damageType: 'piercing',
        notesInclude: ['DC 9 Constitution or 2 (1d4) poison damage'],
      },
    ],
    features: ['Spider Climb', 'Web Sense', 'Web Walker'],
  },
  {
    id: 'weasel',
    name: 'Weasel',
    creatureType: 'beast',
    size: 'Tiny',
    cr: '0',
    ac: 13,
    maxHp: 1,
    speeds: { walk: 30, fly: 0, swim: 0, climb: 0, burrow: 0 },
    scores: [3, 16, 8, 2, 12, 3],
    skills: ['perception', 'stealth'],
    senses: ['passive Perception 13'],
    languages: 'Languages —.',
    attacks: [{ name: 'Bite', attackBonus: 5, damage: '1', damageType: 'piercing', notesInclude: ['Reach 5 ft.'] }],
    features: ['Keen Hearing and Smell'],
  },
  {
    id: 'imp',
    name: 'Imp',
    creatureType: 'fiend',
    size: 'Tiny',
    cr: '1',
    ac: 13,
    maxHp: 10,
    speeds: { walk: 20, fly: 40, swim: 0, climb: 0, burrow: 0 },
    scores: [6, 17, 13, 11, 12, 14],
    skills: ['deception', 'insight', 'persuasion', 'stealth'],
    senses: ['Darkvision 120 ft.', 'passive Perception 11'],
    languages: 'Languages Infernal, Common.',
    attacks: [
      {
        name: 'Sting',
        attackBonus: 5,
        damage: '1d4+3',
        damageType: 'piercing',
        notesInclude: ['Bite in beast form', 'DC 11 Constitution', '10 (3d6) poison', 'half as much on a success'],
      },
    ],
    features: ['devil, shapechanger', 'Devil’s Sight', 'Magic Resistance', 'Invisibility', 'silvered'],
  },
  {
    id: 'pseudodragon',
    name: 'Pseudodragon',
    creatureType: 'dragon',
    size: 'Tiny',
    cr: '1/4',
    ac: 13,
    maxHp: 7,
    speeds: { walk: 15, fly: 60, swim: 0, climb: 0, burrow: 0 },
    scores: [6, 15, 13, 10, 12, 10],
    skills: ['perception', 'stealth'],
    senses: ['Blindsight 10 ft.', 'darkvision 60 ft.', 'passive Perception 13'],
    languages: 'understands Common and Draconic but cannot speak',
    attacks: [
      { name: 'Bite', attackBonus: 4, damage: '1d4+2', damageType: 'piercing', notesInclude: ['Reach 5 ft.'] },
      {
        name: 'Sting',
        attackBonus: 4,
        damage: '1d4+2',
        damageType: 'piercing',
        notesInclude: ['DC 11 Constitution or poisoned for 1 hour', 'fails by 5 or more', 'falls unconscious'],
      },
    ],
    features: ['Keen Senses', 'Magic Resistance', 'Limited Telepathy'],
  },
  {
    id: 'quasit',
    name: 'Quasit',
    creatureType: 'fiend',
    size: 'Tiny',
    cr: '1',
    ac: 13,
    maxHp: 7,
    speeds: { walk: 40, fly: 0, swim: 0, climb: 0, burrow: 0 },
    scores: [5, 17, 10, 7, 10, 10],
    skills: ['stealth'],
    senses: ['Darkvision 120 ft.', 'passive Perception 10'],
    languages: 'Languages Abyssal, Common.',
    attacks: [
      {
        name: 'Claws',
        attackBonus: 4,
        damage: '1d4+3',
        damageType: 'piercing',
        notesInclude: [
          'Bite in beast form',
          'DC 10 Constitution or 5 (2d4) poison damage and poisoned for 1 minute',
          'repeat the save',
        ],
      },
    ],
    features: ['demon, shapechanger', 'Magic Resistance', 'Scare', 'Invisibility'],
  },
  {
    id: 'sprite',
    name: 'Sprite',
    creatureType: 'fey',
    size: 'Tiny',
    cr: '1/4',
    ac: 15,
    maxHp: 2,
    speeds: { walk: 10, fly: 40, swim: 0, climb: 0, burrow: 0 },
    scores: [3, 18, 10, 14, 13, 11],
    skills: ['perception', 'stealth'],
    senses: ['passive Perception 13'],
    languages: 'Languages Common, Elvish, Sylvan.',
    attacks: [
      { name: 'Longsword', attackBonus: 2, damage: '1', damageType: 'slashing', notesInclude: ['Reach 5 ft.'] },
      {
        name: 'Shortbow',
        attackBonus: 6,
        damage: '1',
        damageType: 'piercing',
        notesInclude: [
          'Range 40/160 ft.',
          'DC 10 Constitution saving throw or become poisoned for 1 minute',
          'saving throw result is 5 or lower',
          'falls unconscious',
          'shake it awake',
        ],
      },
    ],
    features: ['Heart Sight', 'DC 10 Charisma', 'Invisibility'],
  },
  {
    id: 'wolf',
    name: 'Wolf',
    creatureType: 'beast',
    size: 'Medium',
    cr: '1/4',
    ac: 13,
    maxHp: 11,
    speeds: { walk: 40, fly: 0, swim: 0, climb: 0, burrow: 0 },
    scores: [12, 15, 12, 3, 12, 6],
    skills: ['perception', 'stealth'],
    senses: ['passive Perception 13'],
    languages: 'Languages —.',
    attacks: [
      {
        name: 'Bite',
        attackBonus: 4,
        damage: '2d4+2',
        damageType: 'piercing',
        notesInclude: ['DC 11 Strength or knocked prone'],
      },
    ],
    features: ['Keen Hearing and Smell', 'Pack Tactics'],
  },
  {
    id: 'panther',
    name: 'Panther',
    creatureType: 'beast',
    size: 'Medium',
    cr: '1/4',
    ac: 12,
    maxHp: 13,
    speeds: { walk: 50, fly: 0, swim: 0, climb: 40, burrow: 0 },
    scores: [14, 15, 10, 3, 14, 7],
    skills: ['perception', 'stealth'],
    senses: ['passive Perception 14'],
    languages: 'Languages —.',
    attacks: [
      { name: 'Bite', attackBonus: 4, damage: '1d6+2', damageType: 'piercing', notesInclude: ['Reach 5 ft.'] },
      { name: 'Claw', attackBonus: 4, damage: '1d4+2', damageType: 'slashing', notesInclude: ['Reach 5 ft.'] },
    ],
    features: ['Keen Smell', 'Pounce', 'DC 12 Strength'],
  },
  {
    id: 'mastiff',
    name: 'Mastiff',
    creatureType: 'beast',
    size: 'Medium',
    cr: '1/8',
    ac: 12,
    maxHp: 5,
    speeds: { walk: 40, fly: 0, swim: 0, climb: 0, burrow: 0 },
    scores: [13, 14, 12, 3, 12, 7],
    skills: ['perception'],
    senses: ['passive Perception 13'],
    languages: 'Languages —.',
    attacks: [
      {
        name: 'Bite',
        attackBonus: 3,
        damage: '1d6+1',
        damageType: 'piercing',
        notesInclude: ['DC 11 Strength or knocked prone'],
      },
    ],
    features: ['Keen Hearing and Smell'],
  },
  {
    id: 'boar',
    name: 'Boar',
    creatureType: 'beast',
    size: 'Medium',
    cr: '1/4',
    ac: 11,
    maxHp: 11,
    speeds: { walk: 40, fly: 0, swim: 0, climb: 0, burrow: 0 },
    scores: [13, 11, 12, 2, 9, 5],
    skills: [],
    senses: ['passive Perception 9'],
    languages: 'Languages —.',
    attacks: [{ name: 'Tusk', attackBonus: 3, damage: '1d6+1', damageType: 'slashing', notesInclude: ['Reach 5 ft.'] }],
    features: ['Charge', '3 (1d6)', 'Relentless'],
  },
  {
    id: 'pony',
    name: 'Pony',
    creatureType: 'beast',
    size: 'Medium',
    cr: '1/8',
    ac: 10,
    maxHp: 11,
    speeds: { walk: 40, fly: 0, swim: 0, climb: 0, burrow: 0 },
    scores: [15, 10, 13, 2, 11, 7],
    skills: [],
    senses: ['passive Perception 10'],
    languages: 'Languages —.',
    attacks: [{ name: 'Hooves', attackBonus: 4, damage: '2d4+2', damageType: 'bludgeoning', notesInclude: ['Reach 5 ft.'] }],
    features: [],
  },
  {
    id: 'mule',
    name: 'Mule',
    creatureType: 'beast',
    size: 'Medium',
    cr: '1/8',
    ac: 10,
    maxHp: 11,
    speeds: { walk: 40, fly: 0, swim: 0, climb: 0, burrow: 0 },
    scores: [14, 10, 13, 2, 10, 5],
    skills: [],
    senses: ['passive Perception 10'],
    languages: 'Languages —.',
    attacks: [{ name: 'Hooves', attackBonus: 2, damage: '1d4+2', damageType: 'bludgeoning', notesInclude: ['Reach 5 ft.'] }],
    features: ['Beast of Burden', 'Sure-Footed'],
  },
  {
    id: 'giant-badger',
    name: 'Giant Badger',
    creatureType: 'beast',
    size: 'Medium',
    cr: '1/4',
    ac: 10,
    maxHp: 13,
    speeds: { walk: 30, fly: 0, swim: 0, climb: 0, burrow: 10 },
    scores: [13, 10, 15, 2, 12, 5],
    skills: [],
    senses: ['Darkvision 30 ft.', 'passive Perception 11'],
    languages: 'Languages —.',
    attacks: [
      { name: 'Bite', attackBonus: 3, damage: '1d6+1', damageType: 'piercing', notesInclude: ['Reach 5 ft.'] },
      { name: 'Claws', attackBonus: 3, damage: '2d4+1', damageType: 'slashing', notesInclude: ['Reach 5 ft.'] },
    ],
    features: ['Keen Smell', 'Multiattack'],
  },
  {
    id: 'giant-weasel',
    name: 'Giant Weasel',
    creatureType: 'beast',
    size: 'Medium',
    cr: '1/8',
    ac: 13,
    maxHp: 9,
    speeds: { walk: 40, fly: 0, swim: 0, climb: 0, burrow: 0 },
    scores: [11, 16, 10, 4, 12, 5],
    skills: ['perception', 'stealth'],
    senses: ['Darkvision 60 ft.', 'passive Perception 13'],
    languages: 'Languages —.',
    attacks: [{ name: 'Bite', attackBonus: 5, damage: '1d4+3', damageType: 'piercing', notesInclude: ['Reach 5 ft.'] }],
    features: ['Keen Hearing and Smell'],
  },
  {
    id: 'giant-wolf-spider',
    name: 'Giant Wolf Spider',
    creatureType: 'beast',
    size: 'Medium',
    cr: '1/4',
    ac: 13,
    maxHp: 11,
    speeds: { walk: 40, fly: 0, swim: 0, climb: 40, burrow: 0 },
    scores: [12, 16, 13, 3, 12, 4],
    skills: ['perception', 'stealth'],
    senses: ['Blindsight 10 ft.', 'darkvision 60 ft.', 'passive Perception 13'],
    languages: 'Languages —.',
    attacks: [
      {
        name: 'Bite',
        attackBonus: 3,
        damage: '1d6+1',
        damageType: 'piercing',
        notesInclude: ['DC 11 Constitution', '7 (2d6) poison', 'half as much on a success', 'paralyzed'],
      },
    ],
    features: ['Spider Climb', 'Web Sense', 'Web Walker'],
  },
  {
    id: 'giant-poisonous-snake',
    name: 'Giant Poisonous Snake',
    creatureType: 'beast',
    size: 'Medium',
    cr: '1/4',
    ac: 14,
    maxHp: 11,
    speeds: { walk: 30, fly: 0, swim: 30, climb: 0, burrow: 0 },
    scores: [10, 18, 13, 2, 10, 3],
    skills: ['perception'],
    senses: ['Blindsight 10 ft.', 'passive Perception 12'],
    languages: 'Languages —.',
    attacks: [
      {
        name: 'Bite',
        attackBonus: 6,
        damage: '1d4+4',
        damageType: 'piercing',
        notesInclude: ['Reach 10 ft.', 'DC 11 Constitution', '10 (3d6) poison', 'half as much on a success'],
      },
    ],
    features: [],
  },
  {
    id: 'giant-frog',
    name: 'Giant Frog',
    creatureType: 'beast',
    size: 'Medium',
    cr: '1/4',
    ac: 11,
    maxHp: 18,
    speeds: { walk: 30, fly: 0, swim: 30, climb: 0, burrow: 0 },
    scores: [12, 13, 11, 2, 10, 3],
    skills: ['perception', 'stealth'],
    senses: ['Darkvision 30 ft.', 'passive Perception 12'],
    languages: 'Languages —.',
    attacks: [
      {
        name: 'Bite',
        attackBonus: 3,
        damage: '1d6+1',
        damageType: 'piercing',
        notesInclude: ['escape DC 11', 'restrained'],
      },
      {
        name: 'Swallow',
        attackBonus: 3,
        damage: '2d4',
        damageType: 'acid',
        notesInclude: ['Small or smaller', '5 (2d4) acid', 'only one target'],
      },
    ],
    features: ['Amphibious', 'Standing Leap'],
  },
  {
    id: 'giant-rat',
    name: 'Giant Rat',
    creatureType: 'beast',
    size: 'Small',
    cr: '1/8',
    ac: 12,
    maxHp: 7,
    speeds: { walk: 30, fly: 0, swim: 0, climb: 0, burrow: 0 },
    scores: [7, 15, 11, 2, 10, 4],
    skills: [],
    senses: ['Darkvision 60 ft.', 'passive Perception 10'],
    languages: 'Languages —.',
    attacks: [{ name: 'Bite', attackBonus: 4, damage: '1d4+2', damageType: 'piercing', notesInclude: ['Reach 5 ft.'] }],
    features: ['Keen Smell', 'Pack Tactics'],
  },
  {
    id: 'giant-crab',
    name: 'Giant Crab',
    creatureType: 'beast',
    size: 'Medium',
    cr: '1/8',
    ac: 15,
    maxHp: 13,
    speeds: { walk: 30, fly: 0, swim: 30, climb: 0, burrow: 0 },
    scores: [13, 15, 11, 1, 9, 3],
    skills: ['stealth'],
    senses: ['Blindsight 30 ft.', 'passive Perception 9'],
    languages: 'Languages —.',
    attacks: [
      {
        name: 'Claw',
        attackBonus: 3,
        damage: '1d6+1',
        damageType: 'bludgeoning',
        notesInclude: ['escape DC 11', 'two claws'],
      },
    ],
    features: ['Amphibious'],
  },
  {
    id: 'flying-snake',
    name: 'Flying Snake',
    creatureType: 'beast',
    size: 'Tiny',
    cr: '1/8',
    ac: 14,
    maxHp: 5,
    speeds: { walk: 30, fly: 60, swim: 30, climb: 0, burrow: 0 },
    scores: [4, 18, 11, 2, 12, 5],
    skills: [],
    senses: ['Blindsight 10 ft.', 'passive Perception 11'],
    languages: 'Languages —.',
    attacks: [
      {
        name: 'Bite',
        attackBonus: 6,
        damage: '1',
        damageType: 'piercing',
        notesInclude: ['Plus 7 (3d4) poison damage'],
      },
    ],
    features: ['Flyby'],
  },
  {
    id: 'blood-hawk',
    name: 'Blood Hawk',
    creatureType: 'beast',
    size: 'Small',
    cr: '1/8',
    ac: 12,
    maxHp: 7,
    speeds: { walk: 10, fly: 60, swim: 0, climb: 0, burrow: 0 },
    scores: [6, 14, 10, 3, 14, 5],
    skills: ['perception'],
    senses: ['passive Perception 14'],
    languages: 'Languages —.',
    attacks: [{ name: 'Beak', attackBonus: 4, damage: '1d4+2', damageType: 'piercing', notesInclude: ['Reach 5 ft.'] }],
    features: ['Keen Sight', 'Pack Tactics'],
  },
  {
    id: 'baboon',
    name: 'Baboon',
    creatureType: 'beast',
    size: 'Small',
    cr: '0',
    ac: 12,
    maxHp: 3,
    speeds: { walk: 30, fly: 0, swim: 0, climb: 30, burrow: 0 },
    scores: [8, 14, 11, 4, 12, 6],
    skills: [],
    senses: ['passive Perception 11'],
    languages: 'Languages —.',
    attacks: [{ name: 'Bite', attackBonus: 1, damage: '1d4-1', damageType: 'piercing', notesInclude: ['Reach 5 ft.'] }],
    features: ['Pack Tactics'],
  },
  {
    id: 'deer',
    name: 'Deer',
    creatureType: 'beast',
    size: 'Medium',
    cr: '0',
    ac: 13,
    maxHp: 4,
    speeds: { walk: 50, fly: 0, swim: 0, climb: 0, burrow: 0 },
    scores: [11, 16, 11, 2, 14, 5],
    skills: [],
    senses: ['passive Perception 12'],
    languages: 'Languages —.',
    attacks: [{ name: 'Bite', attackBonus: 2, damage: '1d4', damageType: 'piercing', notesInclude: ['Reach 5 ft.'] }],
    features: [],
  },
  {
    id: 'eagle',
    name: 'Eagle',
    creatureType: 'beast',
    size: 'Small',
    cr: '0',
    ac: 12,
    maxHp: 3,
    speeds: { walk: 10, fly: 60, swim: 0, climb: 0, burrow: 0 },
    scores: [6, 15, 10, 2, 14, 7],
    skills: ['perception'],
    senses: ['passive Perception 14'],
    languages: 'Languages —.',
    attacks: [{ name: 'Talons', attackBonus: 4, damage: '1d4+2', damageType: 'slashing', notesInclude: ['Reach 5 ft.'] }],
    features: ['Keen Sight'],
  },
  {
    id: 'hyena',
    name: 'Hyena',
    creatureType: 'beast',
    size: 'Medium',
    cr: '0',
    ac: 11,
    maxHp: 5,
    speeds: { walk: 50, fly: 0, swim: 0, climb: 0, burrow: 0 },
    scores: [11, 13, 12, 2, 12, 5],
    skills: ['perception'],
    senses: ['passive Perception 13'],
    languages: 'Languages —.',
    attacks: [{ name: 'Bite', attackBonus: 2, damage: '1d6', damageType: 'piercing', notesInclude: ['Reach 5 ft.'] }],
    features: ['Pack Tactics'],
  },
  {
    id: 'jackal',
    name: 'Jackal',
    creatureType: 'beast',
    size: 'Small',
    cr: '0',
    ac: 12,
    maxHp: 3,
    speeds: { walk: 40, fly: 0, swim: 0, climb: 0, burrow: 0 },
    scores: [8, 15, 11, 3, 12, 6],
    skills: ['perception'],
    senses: ['passive Perception 13'],
    languages: 'Languages —.',
    attacks: [{ name: 'Bite', attackBonus: 1, damage: '1d4-1', damageType: 'piercing', notesInclude: ['Reach 5 ft.'] }],
    features: ['Keen Hearing and Smell', 'Pack Tactics'],
  },
  {
    id: 'badger',
    name: 'Badger',
    creatureType: 'beast',
    size: 'Tiny',
    cr: '0',
    ac: 10,
    maxHp: 3,
    speeds: { walk: 20, fly: 0, swim: 0, climb: 0, burrow: 5 },
    scores: [4, 11, 12, 2, 12, 5],
    skills: [],
    senses: ['Darkvision 30 ft.', 'passive Perception 11'],
    languages: 'Languages —.',
    attacks: [{ name: 'Bite', attackBonus: 2, damage: '1', damageType: 'piercing', notesInclude: ['Reach 5 ft.'] }],
    features: ['Keen Smell'],
  },
  {
    id: 'goat',
    name: 'Goat',
    creatureType: 'beast',
    size: 'Medium',
    cr: '0',
    ac: 10,
    maxHp: 4,
    speeds: { walk: 40, fly: 0, swim: 0, climb: 0, burrow: 0 },
    scores: [12, 10, 11, 2, 10, 5],
    skills: [],
    senses: ['passive Perception 10'],
    languages: 'Languages —.',
    attacks: [{ name: 'Ram', attackBonus: 3, damage: '1d4+1', damageType: 'bludgeoning', notesInclude: ['Reach 5 ft.'] }],
    features: ['Charge', '2 (1d4)', 'Sure-Footed'],
  },
  {
    id: 'giant-fire-beetle',
    name: 'Giant Fire Beetle',
    creatureType: 'beast',
    size: 'Small',
    cr: '0',
    ac: 13,
    maxHp: 4,
    speeds: { walk: 30, fly: 0, swim: 0, climb: 0, burrow: 0 },
    scores: [8, 10, 12, 1, 7, 3],
    skills: [],
    senses: ['Blindsight 30 ft.', 'passive Perception 8'],
    languages: 'Languages —.',
    attacks: [{ name: 'Bite', attackBonus: 1, damage: '1d6-1', damageType: 'slashing', notesInclude: ['Reach 5 ft.'] }],
    features: ['Illumination', 'bright light 10 ft.'],
  },
  {
    id: 'scorpion',
    name: 'Scorpion',
    creatureType: 'beast',
    size: 'Tiny',
    cr: '0',
    ac: 11,
    maxHp: 1,
    speeds: { walk: 10, fly: 0, swim: 0, climb: 0, burrow: 0 },
    scores: [2, 11, 8, 1, 8, 2],
    skills: [],
    senses: ['Blindsight 10 ft.', 'passive Perception 9'],
    languages: 'Languages —.',
    attacks: [
      {
        name: 'Sting',
        attackBonus: 2,
        damage: '1',
        damageType: 'piercing',
        notesInclude: ['DC 9 Constitution', '4 (1d8) poison', 'half as much on a success'],
      },
    ],
    features: [],
  },
  {
    id: 'vulture',
    name: 'Vulture',
    creatureType: 'beast',
    size: 'Medium',
    cr: '0',
    ac: 10,
    maxHp: 5,
    speeds: { walk: 10, fly: 50, swim: 0, climb: 0, burrow: 0 },
    scores: [7, 10, 13, 2, 12, 4],
    skills: ['perception'],
    senses: ['passive Perception 13'],
    languages: 'Languages —.',
    attacks: [{ name: 'Beak', attackBonus: 2, damage: '1d4', damageType: 'piercing', notesInclude: ['Reach 5 ft.'] }],
    features: ['Keen Sight and Smell', 'Pack Tactics'],
  },
  {
    id: 'swarm-of-rats',
    name: 'Swarm of Rats',
    creatureType: 'beast',
    size: 'Medium',
    cr: '1/4',
    ac: 10,
    maxHp: 24,
    speeds: { walk: 30, fly: 0, swim: 0, climb: 0, burrow: 0 },
    scores: [9, 11, 9, 2, 10, 3],
    skills: [],
    senses: ['Darkvision 30 ft.', 'passive Perception 10'],
    languages: 'Languages —.',
    attacks: [
      {
        name: 'Bites',
        attackBonus: 2,
        damage: '2d6',
        damageType: 'piercing',
        notesInclude: ['Reach 0 ft.', '3 (1d6) piercing', 'half its hit points or fewer'],
      },
    ],
    features: ['Swarm of Tiny beasts', 'Keen Smell', 'Resistances: bludgeoning, piercing, slashing'],
  },
  {
    id: 'black-bear',
    name: 'Black Bear',
    creatureType: 'beast',
    size: 'Medium',
    cr: '1/2',
    ac: 11,
    maxHp: 19,
    speeds: { walk: 40, fly: 0, swim: 0, climb: 30, burrow: 0 },
    scores: [15, 10, 14, 2, 12, 7],
    skills: ['perception'],
    senses: ['passive Perception 13'],
    languages: 'Languages —.',
    attacks: [
      { name: 'Bite', attackBonus: 3, damage: '1d6+2', damageType: 'piercing', notesInclude: ['Reach 5 ft.'] },
      { name: 'Claws', attackBonus: 3, damage: '2d4+2', damageType: 'slashing', notesInclude: ['Reach 5 ft.'] },
    ],
    features: ['Keen Smell', 'Multiattack'],
  },
  {
    id: 'brown-bear',
    name: 'Brown Bear',
    creatureType: 'beast',
    size: 'Large',
    cr: '1',
    ac: 11,
    maxHp: 34,
    speeds: { walk: 40, fly: 0, swim: 0, climb: 30, burrow: 0 },
    scores: [19, 10, 16, 2, 13, 7],
    skills: ['perception'],
    senses: ['passive Perception 13'],
    languages: 'Languages —.',
    attacks: [
      { name: 'Bite', attackBonus: 5, damage: '1d8+4', damageType: 'piercing', notesInclude: ['Reach 5 ft.'] },
      { name: 'Claws', attackBonus: 5, damage: '2d6+4', damageType: 'slashing', notesInclude: ['Reach 5 ft.'] },
    ],
    features: ['Keen Smell', 'Multiattack'],
  },
  {
    id: 'giant-bat',
    name: 'Giant Bat',
    creatureType: 'beast',
    size: 'Large',
    cr: '1/4',
    ac: 13,
    maxHp: 22,
    speeds: { walk: 10, fly: 60, swim: 0, climb: 0, burrow: 0 },
    scores: [15, 16, 11, 2, 12, 6],
    skills: [],
    senses: ['Blindsight 60 ft.', 'passive Perception 11'],
    languages: 'Languages —.',
    attacks: [{ name: 'Bite', attackBonus: 4, damage: '1d6+2', damageType: 'piercing', notesInclude: ['Reach 5 ft.'] }],
    features: ['Echolocation', 'Keen Hearing'],
  },
]

describe('SRD 5.1 creature library audit', () => {
  it('uses the prescribed SRD 5.1 attribution and says entries are adapted or condensed', () => {
    expect(CREATURE_LIBRARY_ATTRIBUTION).toBe(SRD_ATTRIBUTION)
    expect(CREATURE_LIBRARY_ADAPTATION).toBe(
      'Creature entries in this library have been adapted or condensed for this application.',
    )
    expect(CREATURE_LIBRARY_ATTRIBUTION).not.toMatch(/drawn from the System Reference Document/)
    expect(CREATURE_LIBRARY_SOURCE_NOTICE).toContain('only when that creature’s own stat block was checked')
  })

  it('labels a template SRD 5.1 only when that creature is on the verified SRD list', () => {
    const templates = listCreatureTemplates()
    const verifiedIds = SRD_CREATURES.map((row) => row.id).sort()
    expect(templates.map((row) => row.id).sort()).toEqual(verifiedIds)
    expect(templates).toHaveLength(48)
    for (const template of templates) {
      expect(verifiedIds).toContain(template.id)
      expect(template.source).toBe('SRD 5.1')
      expect(template.license).toBe('CC BY 4.0')
      expect(template.reference).toBe(`SRD 5.1: ${template.name}`)
      expect(template.proficientSaves).toEqual([])
    }
    expect(getCreatureTemplate('not-an-srd-creature')).toBeNull()
    expect(CREATURE_LIBRARY_ATTRIBUTION).not.toContain('not-an-srd-creature')
  })

  it.each(SRD_CREATURES)('matches the SRD 5.1 stat block for $name', (expected) => {
    const creature = getCreatureTemplate(expected.id)
    expect(creature).not.toBeNull()
    if (!creature) return
    expect(creature.name).toBe(expected.name)
    expect(creature.creatureType).toBe(expected.creatureType)
    expect(creature.size).toBe(expected.size)
    expect(creature.cr).toBe(expected.cr)
    expect(creature.ac).toBe(expected.ac)
    expect(creature.maxHp).toBe(expected.maxHp)
    expect(creature.speeds).toEqual(expected.speeds)
    expect([
      creature.abilityScores.str,
      creature.abilityScores.dex,
      creature.abilityScores.con,
      creature.abilityScores.int,
      creature.abilityScores.wis,
      creature.abilityScores.cha,
    ]).toEqual(expected.scores)
    expect(creature.proficientSkills).toEqual(expected.skills)
    for (const sense of expected.senses) expect(creature.abilities.toLowerCase()).toContain(sense.toLowerCase())
    expect(creature.abilities).toContain(expected.languages)
    expect(creature.attacks.map((row) => row.name)).toEqual(expected.attacks.map((row) => row.name))
    expected.attacks.forEach((attack, index) => {
      const actual = creature.attacks[index]
      expect(actual?.attackBonus).toBe(attack.attackBonus)
      expect(actual?.damage).toBe(attack.damage)
      expect(actual?.damageType).toBe(attack.damageType)
      for (const note of attack.notesInclude) expect(actual?.notes).toContain(note)
    })
    const featureText = `${creature.abilities} ${creature.features}`
    for (const feature of expected.features) expect(featureText).toContain(feature)
  })

  it('keeps the SRD 5.1 Sprite attacks: Longsword 1 slashing and Shortbow 1 piercing', () => {
    const sprite = getCreatureTemplate('sprite')
    expect(sprite?.attacks.map((row) => row.name)).toEqual(['Longsword', 'Shortbow'])
    const longsword = sprite?.attacks.find((row) => row.name === 'Longsword')
    const shortbow = sprite?.attacks.find((row) => row.name === 'Shortbow')
    expect(longsword).toMatchObject({ attackBonus: 2, damage: '1', damageType: 'slashing' })
    expect(shortbow?.attackBonus).toBe(6)
    expect(shortbow?.damage).toBe('1')
    expect(shortbow?.damageType).toBe('piercing')
    expect(shortbow?.notes).toContain('DC 10 Constitution saving throw or become poisoned for 1 minute')
    expect(shortbow?.notes).toContain('saving throw result is 5 or lower')
    expect(shortbow?.notes).toContain('falls unconscious')
    expect(shortbow?.notes).not.toMatch(/Fail by 5/i)
    expect(sprite?.attacks.some((row) => row.name === 'Shortsword' || row.damage === '1d4-1')).toBe(false)
  })

  it('does not keep the previously incorrect quasit, mule, spider, scorpion, flying snake, or vulture attacks', () => {
    expect(getCreatureTemplate('quasit')?.attacks[0]?.damage).toBe('1d4+3')
    expect(getCreatureTemplate('quasit')?.attacks[0]?.notes).toContain('5 (2d4) poison')
    expect(getCreatureTemplate('mule')?.attacks[0]).toMatchObject({ attackBonus: 2, damage: '1d4+2' })
    expect(getCreatureTemplate('spider')?.attacks[0]?.notes).not.toMatch(/half/i)
    expect(getCreatureTemplate('scorpion')?.attacks[0]?.notes).toContain('1d8')
    expect(getCreatureTemplate('scorpion')?.attacks[0]?.notes).not.toContain('1d6')
    expect(getCreatureTemplate('flying-snake')?.attacks[0]?.notes).not.toMatch(/DC|half/i)
    expect(getCreatureTemplate('vulture')?.attacks[0]?.damage).toBe('1d4')
    expect(getCreatureTemplate('bat')?.proficientSkills).toEqual([])
    expect(getCreatureTemplate('frog')?.abilities).toContain('passive Perception 11')
  })
})
