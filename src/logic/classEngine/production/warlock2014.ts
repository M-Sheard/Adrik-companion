/**
 * Production 2014 PHB Warlock, three patrons, Pact Boon, and all 32 invocations.
 *
 * Pact Magic is independent of spellSlots[1–9]. Invocation and Mystic Arcanum
 * choices are required. Combat resolution stays player-facing.
 */

import { allClassListSpells } from '../../../data/spellLibrary.ts'
import { RULESET_2014_5E } from '../../../types.ts'
import { completeProgression } from '../definition.ts'
import type {
  ChoiceOption,
  ClassEngineDefinition,
  FeatureDefinition,
  SubclassEngineDefinition,
} from '../types.ts'
import { skillChoiceOptions } from './skillChoices.ts'
import {
  ARCHFEY_EXPANDED_SPELLS,
  FIEND_EXPANDED_SPELLS,
  GREAT_OLD_ONE_EXPANDED_SPELLS,
  MYSTIC_ARCANUM_BY_LEVEL,
} from './phbChoices2014.ts'

export const WARLOCK_MYSTIC_ARCANUM_6_ID = 'warlock-mystic-arcanum-6' as const
export const WARLOCK_MYSTIC_ARCANUM_7_ID = 'warlock-mystic-arcanum-7' as const
export const WARLOCK_MYSTIC_ARCANUM_8_ID = 'warlock-mystic-arcanum-8' as const
export const WARLOCK_MYSTIC_ARCANUM_9_ID = 'warlock-mystic-arcanum-9' as const
export const WARLOCK_DARK_ONE_LUCK_ID = 'warlock-dark-ones-own-luck' as const
export const WARLOCK_FIENDISH_RESILIENCE_ID = 'warlock-fiendish-resilience' as const
export const WARLOCK_FEY_PRESENCE_ID = 'warlock-fey-presence' as const
export const WARLOCK_MISTY_ESCAPE_ID = 'warlock-misty-escape' as const
export const WARLOCK_DARK_DELIRIUM_ID = 'warlock-dark-delirium' as const
export const WARLOCK_ENTROPIC_WARD_ID = 'warlock-entropic-ward' as const
export const WARLOCK_ELDRITCH_MASTER_ID = 'warlock-eldritch-master' as const

export const WARLOCK_CLASS_SKILL_IDS = [
  'arcana',
  'deception',
  'history',
  'intimidation',
  'investigation',
  'nature',
  'religion',
] as const

export const WARLOCK_SPELLS_KNOWN_BY_LEVEL: Record<number, number> = {
  1: 2, 2: 3, 3: 4, 4: 5, 5: 6, 6: 7, 7: 8, 8: 9, 9: 10, 10: 10,
  11: 11, 12: 11, 13: 12, 14: 12, 15: 13, 16: 13, 17: 14, 18: 14, 19: 15, 20: 15,
}

function inv(
  id: string,
  name: string,
  description: string,
  requires: ChoiceOption['requires'] = [],
): ChoiceOption {
  return { id, name, description, requires }
}

const INVOCATIONS: ChoiceOption[] = [
  inv('agonizing-blast', 'Agonizing Blast', 'Prerequisite: eldritch blast known. Add Charisma modifier to the cantrip’s damage.', [{ kind: 'class-level', min: 2 }, { kind: 'known-cantrip', spellId: 'eldritch-blast' }]),
  inv('armor-of-shadows', 'Armor of Shadows', 'Cast mage armor on yourself at will, without a slot or components.'),
  inv('ascendant-step', 'Ascendant Step', 'Prerequisite: 9th level. Cast levitate on yourself at will, without a slot or components.', [{ kind: 'class-level', min: 9 }]),
  inv('beast-speech', 'Beast Speech', 'Cast speak with animals at will, without a slot.'),
  inv('beguiling-influence', 'Beguiling Influence', 'Proficiency in Deception and Persuasion. Tick those skills on the sheet.'),
  inv('bewitching-whispers', 'Bewitching Whispers', 'Prerequisite: 7th level. Cast compulsion once using a warlock slot. Regain when you finish a long rest.', [{ kind: 'class-level', min: 7 }]),
  {
    ...inv(
      'book-of-ancient-secrets',
      'Book of Ancient Secrets',
      'Prerequisite: Pact of the Tome. Choose two 1st-level ritual spells from any class list to record in your Book of Shadows; you may later inscribe additional rituals up to half your Warlock level (rounded up). They do not count against Warlock spells known.',
      [{ kind: 'choice', featureId: 'warlock-pact-boon', optionId: 'tome' }],
    ),
    grantsFeatureIds: ['warlock-ancient-secrets-rituals'],
  },
  inv('chains-of-carceri', 'Chains of Carceri', 'Prerequisite: 15th level, Pact of the Chain. Cast hold monster at will on celestials, fiends, or elementals without a slot. Recast on the same creature only after a long rest.', [{ kind: 'class-level', min: 15 }, { kind: 'choice', featureId: 'warlock-pact-boon', optionId: 'chain' }]),
  inv('devils-sight', "Devil's Sight", 'See normally in darkness, magical or not, to 120 feet.'),
  inv('dreadful-word', 'Dreadful Word', 'Prerequisite: 7th level. Cast confusion once using a warlock slot. Regain after a long rest.', [{ kind: 'class-level', min: 7 }]),
  inv('eldritch-sight', 'Eldritch Sight', 'Cast detect magic at will, without a slot.'),
  inv('eldritch-spear', 'Eldritch Spear', 'Prerequisite: eldritch blast known. The cantrip’s range is 300 feet.', [{ kind: 'known-cantrip', spellId: 'eldritch-blast' }]),
  inv('eyes-of-the-rune-keeper', 'Eyes of the Rune Keeper', 'You can read all writing.'),
  inv('fiendish-vigor', 'Fiendish Vigor', 'Cast false life on yourself at will as a 1st-level spell, without a slot or components.'),
  inv('gaze-of-two-minds', 'Gaze of Two Minds', 'Action. Touch a willing humanoid and perceive through its senses until the end of your next turn. Use your action each turn to maintain it.'),
  inv('lifedrinker', 'Lifedrinker', 'Prerequisite: 12th level, Pact of the Blade. When you hit with your pact weapon, deal extra necrotic damage equal to your Charisma modifier (minimum 1).', [{ kind: 'class-level', min: 12 }, { kind: 'choice', featureId: 'warlock-pact-boon', optionId: 'blade' }]),
  inv('mask-of-many-faces', 'Mask of Many Faces', 'Cast disguise self at will, without a slot.'),
  inv('master-of-myriad-forms', 'Master of Myriad Forms', 'Prerequisite: 15th level. Cast alter self at will, without a slot.', [{ kind: 'class-level', min: 15 }]),
  inv('minions-of-chaos', 'Minions of Chaos', 'Prerequisite: 9th level. Cast conjure elemental once using a warlock slot. Regain after a long rest.', [{ kind: 'class-level', min: 9 }]),
  inv('mire-the-mind', 'Mire the Mind', 'Prerequisite: 5th level. Cast slow once using a warlock slot. Regain after a long rest.', [{ kind: 'class-level', min: 5 }]),
  inv('misty-visions', 'Misty Visions', 'Cast silent image at will, without a slot or components.'),
  inv('one-with-shadows', 'One with Shadows', 'Prerequisite: 5th level. When you are in an area of dim light or darkness, you can become invisible until you move or take an action or reaction.', [{ kind: 'class-level', min: 5 }]),
  inv('otherworldly-leap', 'Otherworldly Leap', 'Prerequisite: 9th level. Cast jump on yourself at will, without a slot or components.', [{ kind: 'class-level', min: 9 }]),
  inv('repelling-blast', 'Repelling Blast', 'Prerequisite: eldritch blast known. When you hit a creature with the cantrip, you can push it 10 feet away.', [{ kind: 'known-cantrip', spellId: 'eldritch-blast' }]),
  inv('sculptor-of-flesh', 'Sculptor of Flesh', 'Prerequisite: 7th level. Cast polymorph once using a warlock slot. Regain after a long rest.', [{ kind: 'class-level', min: 7 }]),
  inv('sign-of-ill-omen', 'Sign of Ill Omen', 'Prerequisite: 5th level. Cast bestow curse once using a warlock slot. Regain after a long rest.', [{ kind: 'class-level', min: 5 }]),
  inv('thief-of-five-fates', 'Thief of Five Fates', 'Cast bane once using a warlock slot. Regain after a long rest.'),
  inv('thirsting-blade', 'Thirsting Blade', 'Prerequisite: 5th level, Pact of the Blade. Attack twice with your pact weapon when you take the Attack action.', [{ kind: 'class-level', min: 5 }, { kind: 'choice', featureId: 'warlock-pact-boon', optionId: 'blade' }]),
  inv('visions-of-distant-realms', 'Visions of Distant Realms', 'Prerequisite: 15th level. Cast arcane eye at will, without a slot.', [{ kind: 'class-level', min: 15 }]),
  inv('voice-of-the-chain-master', 'Voice of the Chain Master', 'Prerequisite: Pact of the Chain. Communicate telepathically with your familiar, perceive through its senses, and speak through it in your own voice even if it cannot speak.', [{ kind: 'choice', featureId: 'warlock-pact-boon', optionId: 'chain' }]),
  inv('whispers-of-the-grave', 'Whispers of the Grave', 'Prerequisite: 9th level. Cast speak with dead at will, without a slot.', [{ kind: 'class-level', min: 9 }]),
  inv('witch-sight', 'Witch Sight', 'Prerequisite: 15th level. See the true form of any shapechanger or creature concealed by illusion or transmutation magic within 30 feet, if it is not behind total cover.', [{ kind: 'class-level', min: 15 }]),
]

const PACTS: ChoiceOption[] = [
  {
    id: 'chain',
    name: 'Pact of the Chain',
    description:
      'You learn find familiar and can cast it as a ritual. The familiar can be an imp, pseudodragon, quasit, or sprite, and it can attack. Record it on the creature tracker.',
  },
  {
    id: 'blade',
    name: 'Pact of the Blade',
    description:
      'Action. Create a pact weapon in your empty hand, or bind a magic weapon. You are proficient with it. It counts as magical. The weapon disappears if you die, if it is more than 1 mile away, or if you use this again.',
  },
  {
    id: 'tome',
    name: 'Pact of the Tome',
    description:
      'Your Book of Shadows holds three cantrips of your choice from any class list. They do not count against warlock cantrips known.',
    grantsFeatureIds: ['warlock-tome-cantrips'],
  },
]

export const FIEND_2014: SubclassEngineDefinition = {
  id: 'warlock-fiend',
  classId: 'warlock',
  name: 'The Fiend',
  ruleset: RULESET_2014_5E,
  implemented: true,
  features: [
    {
      id: 'warlock-fiend-expanded',
      name: 'Expanded Spell List',
      level: 1,
      source: 'subclass',
      subclassId: 'warlock-fiend',
      grant: 'automatic',
      extraListSpells: FIEND_EXPANDED_SPELLS,
      description:
        'Burning Hands, Command, Blindness/Deafness, Scorching Ray, Fireball, Stinking Cloud, Fire Shield, Wall of Fire, Flame Strike, and Insect Plague are added to the warlock list for you. They are not automatically known; choose them as ordinary known warlock spells.',
    },
    {
      id: 'warlock-dark-ones-blessing',
      name: "Dark One's Blessing",
      level: 1,
      source: 'subclass',
      subclassId: 'warlock-fiend',
      grant: 'automatic',
      description:
        'When you reduce a hostile creature to 0 hit points, you gain temporary hit points equal to your Charisma modifier + Warlock level (minimum 1). Apply the temporary HP on the Combat tab.',
    },
    {
      id: 'warlock-dark-ones-own-luck',
      name: "Dark One's Own Luck",
      level: 6,
      source: 'subclass',
      subclassId: 'warlock-fiend',
      grant: 'automatic',
      resourceIds: [WARLOCK_DARK_ONE_LUCK_ID],
      description:
        'When you make an ability check or saving throw, you can add 1d10 to the roll. You can do so after seeing the roll but before the outcome. Returns after a short or long rest.',
    },
    {
      id: 'warlock-fiendish-resilience',
      name: 'Fiendish Resilience',
      level: 10,
      source: 'subclass',
      subclassId: 'warlock-fiend',
      grant: 'automatic',
      resourceIds: [WARLOCK_FIENDISH_RESILIENCE_ID],
      description:
        'When you finish a short or long rest, choose one damage type other than bludgeoning, piercing, or slashing. You have resistance to that damage type until you choose a different type after another rest. Apply resistance at the table.',
    },
    {
      id: 'warlock-hurl-through-hell',
      name: 'Hurl Through Hell',
      level: 14,
      source: 'subclass',
      subclassId: 'warlock-fiend',
      grant: 'automatic',
      description:
        'When you hit a creature with an attack, you can send it through the lower planes. It disappears until the end of your next turn and takes 10d10 psychic damage on return, or none if it is a fiend. Once you use this, you cannot do so again until you finish a long rest. Spend the use by recording it as a long-rest resource on the control for Dark One’s Own Luck notes, or apply 10d10 at the table after spending a custom reminder. Use a dedicated resource below.',
    },
  ],
  resources: [
    {
      id: WARLOCK_DARK_ONE_LUCK_ID,
      name: "Dark One's Own Luck",
      minLevel: 6,
      subclassId: 'warlock-fiend',
      grantedByFeatureId: 'warlock-dark-ones-own-luck',
      recharge: { short: 'all', long: 'all' },
      max: { kind: 'fixed', value: 1 },
    },
    {
      id: WARLOCK_FIENDISH_RESILIENCE_ID,
      name: 'Fiendish Resilience (choose type after rest)',
      minLevel: 10,
      subclassId: 'warlock-fiend',
      grantedByFeatureId: 'warlock-fiendish-resilience',
      recharge: { short: 'all', long: 'all' },
      max: { kind: 'fixed', value: 1 },
    },
    {
      id: 'warlock-hurl-through-hell',
      name: 'Hurl Through Hell',
      minLevel: 14,
      subclassId: 'warlock-fiend',
      grantedByFeatureId: 'warlock-hurl-through-hell',
      recharge: { short: 'none', long: 'all' },
      max: { kind: 'fixed', value: 1 },
    },
  ],
}

export const ARCHFEY_2014: SubclassEngineDefinition = {
  id: 'warlock-archfey',
  classId: 'warlock',
  name: 'The Archfey',
  ruleset: RULESET_2014_5E,
  implemented: true,
  features: [
    {
      id: 'warlock-archfey-expanded',
      name: 'Expanded Spell List',
      level: 1,
      source: 'subclass',
      subclassId: 'warlock-archfey',
      grant: 'automatic',
      extraListSpells: ARCHFEY_EXPANDED_SPELLS,
      description:
        'Faerie Fire, Sleep, Calm Emotions, Phantasmal Force, Blink, Plant Growth, Dominate Beast, Greater Invisibility, Dominate Person, and Seeming are added to the warlock list for you. Choose them as ordinary known warlock spells.',
    },
    {
      id: 'warlock-fey-presence',
      name: 'Fey Presence',
      level: 1,
      source: 'subclass',
      subclassId: 'warlock-archfey',
      grant: 'automatic',
      resourceIds: [WARLOCK_FEY_PRESENCE_ID],
      description:
        'Action. Each creature in a 10-foot cube originating from you must succeed on a Wisdom save against your spell save DC or be charmed or frightened by you (your choice) until the end of your next turn. Returns after a short or long rest.',
    },
    {
      id: 'warlock-misty-escape',
      name: 'Misty Escape',
      level: 6,
      source: 'subclass',
      subclassId: 'warlock-archfey',
      grant: 'automatic',
      resourceIds: [WARLOCK_MISTY_ESCAPE_ID],
      description:
        'Reaction, when you take damage. Turn invisible and teleport up to 60 feet. You remain invisible until the start of your next turn or until you attack or cast a spell. Returns after a short or long rest.',
    },
    {
      id: 'warlock-beguiling-defenses',
      name: 'Beguiling Defenses',
      level: 10,
      source: 'subclass',
      subclassId: 'warlock-archfey',
      grant: 'automatic',
      description:
        'You are immune to being charmed. If a creature tries to charm you, you can use your reaction to turn it back: the creature must succeed on a Wisdom save against your spell save DC or be charmed by you for 1 minute or until it takes damage.',
    },
    {
      id: 'warlock-dark-delirium',
      name: 'Dark Delirium',
      level: 14,
      source: 'subclass',
      subclassId: 'warlock-archfey',
      grant: 'automatic',
      resourceIds: [WARLOCK_DARK_DELIRIUM_ID],
      description:
        'Action. A creature within 60 feet must succeed on a Wisdom save or be charmed or frightened (your choice) for 1 minute or until your concentration ends. While affected it sees a phantasm. Returns after a short or long rest.',
    },
  ],
  resources: [
    { id: WARLOCK_FEY_PRESENCE_ID, name: 'Fey Presence', minLevel: 1, subclassId: 'warlock-archfey', grantedByFeatureId: 'warlock-fey-presence', recharge: { short: 'all', long: 'all' }, max: { kind: 'fixed', value: 1 } },
    { id: WARLOCK_MISTY_ESCAPE_ID, name: 'Misty Escape', minLevel: 6, subclassId: 'warlock-archfey', grantedByFeatureId: 'warlock-misty-escape', recharge: { short: 'all', long: 'all' }, max: { kind: 'fixed', value: 1 } },
    { id: WARLOCK_DARK_DELIRIUM_ID, name: 'Dark Delirium', minLevel: 14, subclassId: 'warlock-archfey', grantedByFeatureId: 'warlock-dark-delirium', recharge: { short: 'all', long: 'all' }, max: { kind: 'fixed', value: 1 } },
  ],
}

export const GREAT_OLD_ONE_2014: SubclassEngineDefinition = {
  id: 'warlock-great-old-one',
  classId: 'warlock',
  name: 'The Great Old One',
  ruleset: RULESET_2014_5E,
  implemented: true,
  features: [
    {
      id: 'warlock-goo-expanded',
      name: 'Expanded Spell List',
      level: 1,
      source: 'subclass',
      subclassId: 'warlock-great-old-one',
      grant: 'automatic',
      extraListSpells: GREAT_OLD_ONE_EXPANDED_SPELLS,
      description:
        'Dissonant Whispers, Tasha’s Hideous Laughter, Detect Thoughts, Phantasmal Force, Clairvoyance, Sending, Dominate Beast, Black Tentacles, Dominate Person, and Telekinesis are added to the warlock list for you. Choose them as ordinary known warlock spells.',
    },
    {
      id: 'warlock-awakened-mind',
      name: 'Awakened Mind',
      level: 1,
      source: 'subclass',
      subclassId: 'warlock-great-old-one',
      grant: 'automatic',
      description:
        'You can communicate telepathically with any creature you can see within 30 feet. It need not share a language, but it must understand at least one language.',
    },
    {
      id: 'warlock-entropic-ward',
      name: 'Entropic Ward',
      level: 6,
      source: 'subclass',
      subclassId: 'warlock-great-old-one',
      grant: 'automatic',
      resourceIds: [WARLOCK_ENTROPIC_WARD_ID],
      description:
        'Reaction, when a creature makes an attack roll against you. Impose disadvantage on that roll. If it misses, your next attack against that creature before the end of your next turn has advantage. Returns after a short or long rest.',
    },
    {
      id: 'warlock-thought-shield',
      name: 'Thought Shield',
      level: 10,
      source: 'subclass',
      subclassId: 'warlock-great-old-one',
      grant: 'automatic',
      description:
        'Your thoughts cannot be read unless you allow it. You have resistance to psychic damage, and whenever a creature deals psychic damage to you, it takes the same amount. Apply resistance and reflected damage at the table.',
    },
    {
      id: 'warlock-create-thrall',
      name: 'Create Thrall',
      level: 14,
      source: 'subclass',
      subclassId: 'warlock-great-old-one',
      grant: 'automatic',
      description:
        'Action. Touch an incapacitated humanoid. It is charmed by you until a remove curse is cast on it, you use this again, or you charm a different creature. You can communicate telepathically with it while you are on the same plane. Record the thrall as a companion.',
    },
  ],
  resources: [
    { id: WARLOCK_ENTROPIC_WARD_ID, name: 'Entropic Ward', minLevel: 6, subclassId: 'warlock-great-old-one', grantedByFeatureId: 'warlock-entropic-ward', recharge: { short: 'all', long: 'all' }, max: { kind: 'fixed', value: 1 } },
  ],
}

const WARLOCK_FEATURES: FeatureDefinition[] = [
  {
    id: 'warlock-proficiencies',
    name: 'Proficiencies',
    level: 1,
    source: 'class',
    grant: 'automatic',
    description: 'Light armour, simple weapons. Saving throws: Wisdom and Charisma.',
    mechanics: [
      { mechanicId: 'grant-armor-training', params: { kinds: ['light'] } },
      { mechanicId: 'grant-proficiency', params: { proficiencies: ['simple-weapons', 'wisdom-saving-throws', 'charisma-saving-throws'] } },
    ],
  },
  {
    id: 'warlock-class-skills',
    name: 'Skills',
    level: 1,
    source: 'class',
    grant: 'choice',
    description: 'Choose two skills from Arcana, Deception, History, Intimidation, Investigation, Nature, and Religion.',
    choice: {
      id: 'class-skills',
      prompt: 'Choose two Warlock skills',
      pick: 2,
      deferrable: false,
      options: skillChoiceOptions(WARLOCK_CLASS_SKILL_IDS, 'two Warlock skill proficiencies'),
    },
  },
  {
    id: 'warlock-otherworldly-patron',
    name: 'Otherworldly Patron',
    level: 1,
    source: 'class',
    grant: 'automatic',
    description: 'Choose an Otherworldly Patron at 1st level.',
  },
  {
    id: 'warlock-pact-magic',
    name: 'Pact Magic',
    level: 1,
    source: 'class',
    grant: 'automatic',
    description:
      'Charisma is your spellcasting ability. Pact Magic slots are a separate table from 1st–9th-level spell slots. All pact slots are the same level, and they return when you finish a short or long rest. You know warlock spells and may replace one when you gain a Warlock level. Cantrips are known separately. 2014 has no general cantrip replacement. Rituals are not part of this class unless an invocation grants them.',
  },
  {
    id: 'warlock-eldritch-invocations',
    name: 'Eldritch Invocations',
    level: 2,
    source: 'class',
    grant: 'choice',
    description:
      'Choose invocations from the 2014 PHB list of 32. You can replace one invocation when you gain a Warlock level. Prerequisites are enforced. Combat effects stay on the table.',
    choice: {
      id: 'eldritch-invocations',
      prompt: 'Choose Eldritch Invocations',
      pick: 2,
      pickByMinLevel: { 2: 2, 5: 3, 7: 4, 9: 5, 12: 6, 15: 7, 18: 8 },
      deferrable: false,
      options: INVOCATIONS,
    },
  },
  {
    id: 'warlock-tome-cantrips',
    name: 'Pact of the Tome cantrips',
    level: 3,
    source: 'class',
    grant: 'automatic',
    description:
      'Choose three cantrips from any class list. They are stored in your Book of Shadows, do not count against warlock cantrips known, and are granted cantrips.',
    choice: {
      id: 'tome-cantrips',
      prompt: 'Choose three cantrips from any class list',
      pick: 3,
      deferrable: false,
      options: allClassListSpells()
        .filter((spell) => spell.level === 0)
        .slice()
        .sort((a, b) => a.name.localeCompare(b.name))
        .map((spell) => ({
          id: spell.id,
          name: `${spell.name} (${spell.school})`,
          grantedCantrips: [{ spellId: spell.id, minClassLevel: 3 }],
        })),
    },
  },
  {
    id: 'warlock-ancient-secrets-rituals',
    name: 'Book of Ancient Secrets (starting rituals)',
    level: 3,
    source: 'class',
    grant: 'automatic',
    description:
      'Choose two 1st-level spells that have the ritual tag from any class list. They appear in your Book of Shadows and do not count against Warlock spells known.',
    choice: {
      id: 'ancient-secrets-rituals',
      prompt: 'Choose two 1st-level ritual spells from any class list',
      pick: 2,
      deferrable: false,
      options: allClassListSpells()
        .filter((spell) => spell.level === 1 && spell.ritual)
        .slice()
        .sort((a, b) => a.name.localeCompare(b.name))
        .map((spell) => ({
          id: spell.id,
          name: `${spell.name} (${spell.school})`,
        })),
    },
  },
  {
    id: 'warlock-pact-boon',
    name: 'Pact Boon',
    level: 3,
    source: 'class',
    grant: 'choice',
    description: 'Choose Pact of the Chain, Pact of the Blade, or Pact of the Tome.',
    choice: {
      id: 'pact-boon',
      prompt: 'Choose a Pact Boon',
      pick: 1,
      deferrable: false,
      options: PACTS,
    },
  },
  {
    id: 'warlock-asi-4',
    name: 'Ability Score Improvement',
    level: 4,
    source: 'class',
    grant: 'automatic',
    description: 'Increase one ability score by 2, or two ability scores by 1, to a maximum of 20.',
  },
  {
    id: 'warlock-asi-8',
    name: 'Ability Score Improvement',
    level: 8,
    source: 'class',
    grant: 'automatic',
    description: 'Increase one ability score by 2, or two ability scores by 1, to a maximum of 20.',
  },
  {
    id: 'warlock-mystic-6',
    name: 'Mystic Arcanum (6th level)',
    level: 11,
    source: 'class',
    grant: 'choice',
    resourceIds: [WARLOCK_MYSTIC_ARCANUM_6_ID],
    description: 'Choose one 6th-level warlock spell as a Mystic Arcanum. You can cast it once without a slot. It returns after a long rest.',
    choice: {
      id: 'mystic-6',
      prompt: 'Choose a 6th-level Mystic Arcanum',
      pick: 1,
      deferrable: false,
      options: MYSTIC_ARCANUM_BY_LEVEL[6],
    },
  },
  {
    id: 'warlock-asi-12',
    name: 'Ability Score Improvement',
    level: 12,
    source: 'class',
    grant: 'automatic',
    description: 'Increase one ability score by 2, or two ability scores by 1, to a maximum of 20.',
  },
  {
    id: 'warlock-mystic-7',
    name: 'Mystic Arcanum (7th level)',
    level: 13,
    source: 'class',
    grant: 'choice',
    resourceIds: [WARLOCK_MYSTIC_ARCANUM_7_ID],
    description: 'Choose one 7th-level warlock spell as a Mystic Arcanum. Once per long rest, no slot.',
    choice: {
      id: 'mystic-7',
      prompt: 'Choose a 7th-level Mystic Arcanum',
      pick: 1,
      deferrable: false,
      options: MYSTIC_ARCANUM_BY_LEVEL[7],
    },
  },
  {
    id: 'warlock-mystic-8',
    name: 'Mystic Arcanum (8th level)',
    level: 15,
    source: 'class',
    grant: 'choice',
    resourceIds: [WARLOCK_MYSTIC_ARCANUM_8_ID],
    description: 'Choose one 8th-level warlock spell as a Mystic Arcanum. Once per long rest, no slot.',
    choice: {
      id: 'mystic-8',
      prompt: 'Choose an 8th-level Mystic Arcanum',
      pick: 1,
      deferrable: false,
      options: MYSTIC_ARCANUM_BY_LEVEL[8],
    },
  },
  {
    id: 'warlock-asi-16',
    name: 'Ability Score Improvement',
    level: 16,
    source: 'class',
    grant: 'automatic',
    description: 'Increase one ability score by 2, or two ability scores by 1, to a maximum of 20.',
  },
  {
    id: 'warlock-mystic-9',
    name: 'Mystic Arcanum (9th level)',
    level: 17,
    source: 'class',
    grant: 'choice',
    resourceIds: [WARLOCK_MYSTIC_ARCANUM_9_ID],
    description: 'Choose one 9th-level warlock spell as a Mystic Arcanum. Once per long rest, no slot.',
    choice: {
      id: 'mystic-9',
      prompt: 'Choose a 9th-level Mystic Arcanum',
      pick: 1,
      deferrable: false,
      options: MYSTIC_ARCANUM_BY_LEVEL[9],
    },
  },
  {
    id: 'warlock-asi-19',
    name: 'Ability Score Improvement',
    level: 19,
    source: 'class',
    grant: 'automatic',
    description: 'Increase one ability score by 2, or two ability scores by 1, to a maximum of 20.',
  },
  {
    id: 'warlock-eldritch-master',
    name: 'Eldritch Master',
    level: 20,
    source: 'class',
    grant: 'automatic',
    resourceIds: [WARLOCK_ELDRITCH_MASTER_ID],
    description:
      'You can spend 1 minute entreating your patron to regain all expended Pact Magic slots. Once you do, you cannot do so again until you finish a long rest. Ordinary short-rest Pact Magic recovery does not consume this feature.',
  },
]

export const WARLOCK_2014: ClassEngineDefinition = {
  id: 'warlock',
  name: 'Warlock',
  ruleset: RULESET_2014_5E,
  hitDie: 8,
  savingThrows: ['wis', 'cha'],
  subclassLevel: 1,
  subclassChoicePrompt: 'Choose an Otherworldly Patron',
  implemented: true,
  origin: 'production',
  spellcasting: {
    ability: 'cha',
    slotProgression: 'pact',
    pactTableId: 'pact-2014',
    collection: { kind: 'known' },
    preparation: { kind: 'none' },
    preparationChange: { kind: 'none' },
    knownChange: { kind: 'replace', trigger: 'class-level', quantity: 1 },
    listId: 'warlock',
    cantrips: 'table',
    ritual: 'none',
    replaceCantripOnLevelUp: false,
  },
  resources: [
    { id: WARLOCK_MYSTIC_ARCANUM_6_ID, name: 'Mystic Arcanum (6th)', minLevel: 11, grantedByFeatureId: 'warlock-mystic-6', recharge: { short: 'none', long: 'all' }, max: { kind: 'fixed', value: 1 } },
    { id: WARLOCK_MYSTIC_ARCANUM_7_ID, name: 'Mystic Arcanum (7th)', minLevel: 13, grantedByFeatureId: 'warlock-mystic-7', recharge: { short: 'none', long: 'all' }, max: { kind: 'fixed', value: 1 } },
    { id: WARLOCK_MYSTIC_ARCANUM_8_ID, name: 'Mystic Arcanum (8th)', minLevel: 15, grantedByFeatureId: 'warlock-mystic-8', recharge: { short: 'none', long: 'all' }, max: { kind: 'fixed', value: 1 } },
    { id: WARLOCK_MYSTIC_ARCANUM_9_ID, name: 'Mystic Arcanum (9th)', minLevel: 17, grantedByFeatureId: 'warlock-mystic-9', recharge: { short: 'none', long: 'all' }, max: { kind: 'fixed', value: 1 } },
    { id: WARLOCK_ELDRITCH_MASTER_ID, name: 'Eldritch Master', minLevel: 20, grantedByFeatureId: 'warlock-eldritch-master', recharge: { short: 'none', long: 'all' }, max: { kind: 'fixed', value: 1 } },
  ],
  features: WARLOCK_FEATURES,
  subclasses: [ARCHFEY_2014, FIEND_2014, GREAT_OLD_ONE_2014],
  progression: completeProgression([
    { level: 1, featureIds: ['warlock-proficiencies', 'warlock-class-skills', 'warlock-otherworldly-patron', 'warlock-pact-magic'], cantripsKnown: 2, spellsKnown: 2 },
    { level: 2, featureIds: ['warlock-eldritch-invocations'], spellsKnown: 3 },
    { level: 3, featureIds: ['warlock-pact-boon'], spellsKnown: 4 },
    { level: 4, featureIds: ['warlock-asi-4'], events: ['asi'], cantripsKnown: 3, spellsKnown: 5 },
    { level: 5, spellsKnown: 6 },
    { level: 6, spellsKnown: 7 },
    { level: 7, spellsKnown: 8 },
    { level: 8, featureIds: ['warlock-asi-8'], events: ['asi'], spellsKnown: 9 },
    { level: 9, spellsKnown: 10 },
    { level: 10, cantripsKnown: 4 },
    { level: 11, featureIds: ['warlock-mystic-6'], spellsKnown: 11 },
    { level: 12, featureIds: ['warlock-asi-12'], events: ['asi'] },
    { level: 13, featureIds: ['warlock-mystic-7'], spellsKnown: 12 },
    { level: 15, featureIds: ['warlock-mystic-8'], spellsKnown: 13 },
    { level: 16, featureIds: ['warlock-asi-16'], events: ['asi'] },
    { level: 17, featureIds: ['warlock-mystic-9'], spellsKnown: 14 },
    { level: 19, featureIds: ['warlock-asi-19'], events: ['asi'], spellsKnown: 15 },
    { level: 20, featureIds: ['warlock-eldritch-master'] },
  ]),
  notes:
    'Production 2014 Warlock. Pact Magic is independent of ordinary slots. All 32 PHB invocations, three patrons, and three pact boons are implemented. Invocation combat effects stay on the table.',
}
