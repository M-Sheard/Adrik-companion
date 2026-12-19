/**
 * Remaining 2014 PHB subclasses for live classes: domains, oaths, Champion,
 * Eldritch Knight, Assassin, Arcane Trickster, Lore, Moon, Beast Master,
 * Totem, Shadow, Four Elements.
 *
 * Combat resolution stays player-facing. Spell lists that are always prepared
 * are automated. Required choices and resources are real.
 */

import { RULESET_2014_5E } from '../../../types.ts'
import type { FeatureDefinition, ResourceDefinition, SubclassEngineDefinition } from '../types.ts'
import { FIGHTING_STYLES_2014 } from './fightingStyles2014.ts'
import { PHB_LANGUAGES } from './phbChoices2014.ts'

function feature(
  partial: Omit<FeatureDefinition, 'source' | 'grant'> & { source?: FeatureDefinition['source']; grant?: FeatureDefinition['grant'] },
): FeatureDefinition {
  return {
    source: 'subclass',
    grant: 'automatic',
    ...partial,
  }
}

function restResource(
  id: string,
  name: string,
  featureId: string,
  subclassId: string,
  minLevel: number,
  recharge: ResourceDefinition['recharge'] = { short: 'none', long: 'all' },
): ResourceDefinition {
  return {
    id,
    name,
    minLevel,
    subclassId,
    grantedByFeatureId: featureId,
    recharge,
    max: { kind: 'fixed', value: 1 },
  }
}

function domain(
  id: string,
  name: string,
  spells: { spellId: string; minClassLevel: number }[],
  extras: FeatureDefinition[],
  resources: ResourceDefinition[] = [],
): SubclassEngineDefinition {
  return {
    id,
    classId: 'cleric',
    name,
    ruleset: RULESET_2014_5E,
    implemented: true,
    features: [
      feature({
        id: `${id}-spells`,
        name: `${name} Spells`,
        level: 1,
        subclassId: id,
        description: 'Domain spells are always prepared and do not count against the prepared limit.',
        alwaysPreparedSpells: spells,
      }),
      ...extras.map((row) => ({ ...row, subclassId: id })),
    ],
    resources,
  }
}

export const KNOWLEDGE_DOMAIN_2014 = domain(
  'cleric-knowledge',
  'Knowledge Domain',
  [
    { spellId: 'command', minClassLevel: 1 },
    { spellId: 'identify', minClassLevel: 1 },
    { spellId: 'augury', minClassLevel: 3 },
    { spellId: 'suggestion', minClassLevel: 3 },
    { spellId: 'nondetection', minClassLevel: 5 },
    { spellId: 'speak-with-dead', minClassLevel: 5 },
    { spellId: 'arcane-eye', minClassLevel: 7 },
    { spellId: 'confusion', minClassLevel: 7 },
    { spellId: 'legend-lore', minClassLevel: 9 },
    { spellId: 'scrying', minClassLevel: 9 },
  ],
  [
    feature({
      id: 'cleric-knowledge-blessings',
      name: 'Blessings of Knowledge',
      level: 1,
      grant: 'choice',
      description:
        'Choose two of Arcana, History, Nature, or Religion. You gain proficiency with those skills, and your proficiency bonus is doubled for any ability check you make with them.',
      choice: {
        id: 'knowledge-skills',
        prompt: 'Choose two Knowledge Domain skills',
        pick: 2,
        deferrable: false,
        options: ['arcana', 'history', 'nature', 'religion'].map((id) => ({
          id,
          name: id[0]!.toUpperCase() + id.slice(1),
          grantsSkillProficiency: true,
          grantsExpertise: true,
        })),
      },
    }),
    feature({
      id: 'cleric-knowledge-languages',
      name: 'Blessings of Knowledge (Languages)',
      level: 1,
      grant: 'choice',
      description: 'Learn two languages of your choice.',
      choice: {
        id: 'knowledge-languages',
        prompt: 'Choose two languages',
        pick: 2,
        deferrable: false,
        options: PHB_LANGUAGES,
      },
    }),
    feature({
      id: 'cleric-knowledge-channel',
      name: 'Channel Divinity: Knowledge of the Ages',
      level: 2,
      description: 'Action. Choose a skill or tool. For 10 minutes you have proficiency with it. Spend Channel Divinity separately.',
    }),
    feature({
      id: 'cleric-knowledge-thoughts',
      name: 'Channel Divinity: Read Thoughts',
      level: 6,
      description: 'Action. One creature within 60 feet makes a Wisdom save or you can read its surface thoughts for 1 minute. You can then cast suggestion on it without a slot. Spend Channel Divinity separately.',
    }),
    feature({
      id: 'cleric-knowledge-potent',
      name: 'Potent Spellcasting',
      level: 8,
      description: 'Add your Wisdom modifier to the damage you deal with any cleric cantrip. Add it at the table.',
    }),
    feature({
      id: 'cleric-knowledge-visions',
      name: 'Visions of the Past',
      level: 17,
      resourceIds: ['cleric-knowledge-visions'],
      description: 'Meditate for 1 minute to see visions of the recent past around an object or area. Returns after a short or long rest. The visions are described at the table.',
    }),
  ],
  [restResource('cleric-knowledge-visions', 'Visions of the Past', 'cleric-knowledge-visions', 'cleric-knowledge', 17, { short: 'all', long: 'all' })],
)

export const LIFE_DOMAIN_2014 = domain(
  'cleric-life',
  'Life Domain',
  [
    { spellId: 'bless', minClassLevel: 1 },
    { spellId: 'cure-wounds', minClassLevel: 1 },
    { spellId: 'lesser-restoration', minClassLevel: 3 },
    { spellId: 'spiritual-weapon', minClassLevel: 3 },
    { spellId: 'beacon-of-hope', minClassLevel: 5 },
    { spellId: 'revivify', minClassLevel: 5 },
    { spellId: 'death-ward', minClassLevel: 7 },
    { spellId: 'guardian-of-faith', minClassLevel: 7 },
    { spellId: 'mass-cure-wounds', minClassLevel: 9 },
    { spellId: 'raise-dead', minClassLevel: 9 },
  ],
  [
    feature({
      id: 'cleric-life-bonus-proficiency',
      name: 'Bonus Proficiency',
      level: 1,
      description: 'You gain proficiency with heavy armour.',
      mechanics: [{ mechanicId: 'grant-armor-training', params: { kinds: ['heavy'] } }],
    }),
    feature({
      id: 'cleric-life-disciple',
      name: 'Disciple of Life',
      level: 1,
      description: 'When you restore hit points to a creature with a 1st-level or higher spell, it regains additional hit points equal to 2 + the spell’s level. Add that on the Combat tab.',
    }),
    feature({
      id: 'cleric-life-preserve',
      name: 'Channel Divinity: Preserve Life',
      level: 2,
      description: 'Action. Restore hit points equal to 5 × Cleric level, divided among creatures within 30 feet. No target can exceed half its maximum. Constructs and undead are excluded. Spend Channel Divinity separately; apply healing on Combat.',
    }),
    feature({
      id: 'cleric-life-blessed',
      name: 'Blessed Healer',
      level: 6,
      description: 'When you cast a 1st-level or higher spell that restores hit points to a creature other than you, you regain hit points equal to 2 + the spell’s level.',
    }),
    feature({
      id: 'cleric-life-strike',
      name: 'Divine Strike',
      level: 8,
      description: 'Once on each of your turns when you hit with a weapon attack, deal extra 1d8 radiant damage, 2d8 at 14th. Apply at the table.',
    }),
    feature({
      id: 'cleric-life-supreme',
      name: 'Supreme Healing',
      level: 17,
      description: 'When you restore hit points with a spell, use the maximum of each die instead of rolling.',
    }),
  ],
)

export const NATURE_DOMAIN_2014 = domain(
  'cleric-nature',
  'Nature Domain',
  [
    { spellId: 'animal-friendship', minClassLevel: 1 },
    { spellId: 'speak-with-animals', minClassLevel: 1 },
    { spellId: 'barkskin', minClassLevel: 3 },
    { spellId: 'spike-growth', minClassLevel: 3 },
    { spellId: 'plant-growth', minClassLevel: 5 },
    { spellId: 'wind-wall', minClassLevel: 5 },
    { spellId: 'dominate-beast', minClassLevel: 7 },
    { spellId: 'grasping-vine', minClassLevel: 7 },
    { spellId: 'insect-plague', minClassLevel: 9 },
    { spellId: 'tree-stride', minClassLevel: 9 },
  ],
  [
    feature({
      id: 'cleric-nature-bonus-proficiency',
      name: 'Bonus Proficiency',
      level: 1,
      description: 'You gain proficiency with heavy armour.',
      mechanics: [{ mechanicId: 'grant-armor-training', params: { kinds: ['heavy'] } }],
    }),
    feature({
      id: 'cleric-nature-acolyte',
      name: 'Acolyte of Nature',
      level: 1,
      grant: 'choice',
      description: 'Choose one of Animal Handling, Nature, or Survival; you gain proficiency.',
      choice: {
        id: 'nature-skill',
        prompt: 'Choose a Nature Domain skill',
        pick: 1,
        deferrable: false,
        options: ['animal-handling', 'nature', 'survival'].map((id) => ({
          id,
          name: id[0]!.toUpperCase() + id.slice(1).replace('-', ' '),
          grantsSkillProficiency: true,
        })),
      },
    }),
    feature({
      id: 'cleric-nature-cantrip',
      name: 'Acolyte of Nature (Cantrip)',
      level: 1,
      grant: 'choice',
      description: 'You learn one druid cantrip of your choice. It does not count against your Cleric cantrip table.',
      choice: {
        id: 'nature-cantrip',
        prompt: 'Choose a druid cantrip',
        pick: 1,
        deferrable: false,
        options: [
          'druidcraft',
          'guidance',
          'mending',
          'poison-spray',
          'produce-flame',
          'resistance',
          'shillelagh',
          'thorn-whip',
        ].map((id) => ({
          id,
          name: id
            .split('-')
            .map((part) => part[0]!.toUpperCase() + part.slice(1))
            .join(' '),
          grantedCantrips: [{ spellId: id, minClassLevel: 1 }],
        })),
      },
    }),
    feature({
      id: 'cleric-nature-charm',
      name: 'Channel Divinity: Charm Animals and Plants',
      level: 2,
      description: 'Action. Each beast or plant creature within 30 feet that can see you must succeed on a Wisdom save or be charmed for 1 minute. Spend Channel Divinity separately.',
    }),
    feature({
      id: 'cleric-nature-dampen',
      name: 'Dampen Elements',
      level: 6,
      description: 'Reaction, when you or a creature within 30 feet takes acid, cold, fire, lightning, or thunder damage. Grant resistance to that instance. Apply at the table.',
    }),
    feature({
      id: 'cleric-nature-strike',
      name: 'Divine Strike',
      level: 8,
      description: 'Once on each of your turns when you hit with a weapon attack, deal extra 1d8 cold, fire, or lightning damage (your choice), 2d8 at 14th.',
    }),
    feature({
      id: 'cleric-nature-master',
      name: 'Master of Nature',
      level: 17,
      description: 'You command charmed beasts and plants. Commanding them is not automated.',
    }),
  ],
)

export const TEMPEST_DOMAIN_2014 = domain(
  'cleric-tempest',
  'Tempest Domain',
  [
    { spellId: 'fog-cloud', minClassLevel: 1 },
    { spellId: 'thunderwave', minClassLevel: 1 },
    { spellId: 'gust-of-wind', minClassLevel: 3 },
    { spellId: 'shatter', minClassLevel: 3 },
    { spellId: 'call-lightning', minClassLevel: 5 },
    { spellId: 'sleet-storm', minClassLevel: 5 },
    { spellId: 'control-water', minClassLevel: 7 },
    { spellId: 'ice-storm', minClassLevel: 7 },
    { spellId: 'destructive-wave', minClassLevel: 9 },
    { spellId: 'insect-plague', minClassLevel: 9 },
  ],
  [
    feature({
      id: 'cleric-tempest-bonus-proficiencies',
      name: 'Bonus Proficiencies',
      level: 1,
      description: 'You gain proficiency with martial weapons and heavy armour.',
      mechanics: [
        { mechanicId: 'grant-armor-training', params: { kinds: ['heavy'] } },
        { mechanicId: 'grant-proficiency', params: { proficiencies: ['martial-weapons'] } },
      ],
    }),
    feature({
      id: 'cleric-tempest-wrath',
      name: 'Wrath of the Storm',
      level: 1,
      resourceIds: ['cleric-tempest-wrath'],
      description: 'Reaction, when a creature within 5 feet hits you. It takes 2d8 lightning or thunder damage, half on a Dexterity save. Uses equal to Wisdom modifier (minimum 1). Returns after a long rest.',
    }),
    feature({
      id: 'cleric-tempest-destructive',
      name: 'Channel Divinity: Destructive Wrath',
      level: 2,
      description: 'When you roll lightning or thunder damage, deal maximum instead of rolling. Spend Channel Divinity separately.',
    }),
    feature({
      id: 'cleric-tempest-thunderbolt',
      name: 'Thunderbolt Strike',
      level: 6,
      description: 'When you deal lightning damage to a Large or smaller creature, you can also push it up to 10 feet away.',
    }),
    feature({
      id: 'cleric-tempest-strike',
      name: 'Divine Strike',
      level: 8,
      description: 'Once on each of your turns when you hit with a weapon attack, deal extra 1d8 thunder damage, 2d8 at 14th.',
    }),
    feature({
      id: 'cleric-tempest-born',
      name: 'Stormborn',
      level: 17,
      description: 'You have a flying speed equal to your current speed whenever you are not underground or indoors.',
    }),
  ],
  [
    {
      id: 'cleric-tempest-wrath',
      name: 'Wrath of the Storm',
      minLevel: 1,
      subclassId: 'cleric-tempest',
      grantedByFeatureId: 'cleric-tempest-wrath',
      recharge: { short: 'none', long: 'all' },
      max: { kind: 'ability-mod', ability: 'wis', min: 1 },
    },
  ],
)

export const TRICKERY_DOMAIN_2014 = domain(
  'cleric-trickery',
  'Trickery Domain',
  [
    { spellId: 'charm-person', minClassLevel: 1 },
    { spellId: 'disguise-self', minClassLevel: 1 },
    { spellId: 'mirror-image', minClassLevel: 3 },
    { spellId: 'pass-without-trace', minClassLevel: 3 },
    { spellId: 'blink', minClassLevel: 5 },
    { spellId: 'dispel-magic', minClassLevel: 5 },
    { spellId: 'dimension-door', minClassLevel: 7 },
    { spellId: 'polymorph', minClassLevel: 7 },
    { spellId: 'dominate-person', minClassLevel: 9 },
    { spellId: 'modify-memory', minClassLevel: 9 },
  ],
  [
    feature({
      id: 'cleric-trickery-blessing',
      name: 'Blessing of the Trickster',
      level: 1,
      description: 'Action. Touch a willing creature other than yourself. It has advantage on Dexterity (Stealth) checks. Lasts 1 hour or until you use this again.',
    }),
    feature({
      id: 'cleric-trickery-duplicate',
      name: 'Channel Divinity: Invoke Duplicity',
      level: 2,
      description: 'Action. Create an illusory duplicate in an unoccupied space within 30 feet for 1 minute (concentration). You can cast spells as if you were in the duplicate’s space. Spend Channel Divinity separately.',
    }),
    feature({
      id: 'cleric-trickery-cloak',
      name: 'Channel Divinity: Cloak of Shadows',
      level: 6,
      description: 'Action. Become invisible until the end of your next turn. Ends if you attack or cast a spell. Spend Channel Divinity separately.',
    }),
    feature({
      id: 'cleric-trickery-strike',
      name: 'Divine Strike',
      level: 8,
      description: 'Once on each of your turns when you hit with a weapon attack, deal extra 1d8 poison damage, 2d8 at 14th.',
    }),
    feature({
      id: 'cleric-trickery-improved',
      name: 'Improved Duplicity',
      level: 17,
      description: 'You can create up to four duplicates with Invoke Duplicity, moving any number on each of your turns.',
    }),
  ],
)

export const WAR_DOMAIN_2014 = domain(
  'cleric-war',
  'War Domain',
  [
    { spellId: 'divine-favor', minClassLevel: 1 },
    { spellId: 'shield-of-faith', minClassLevel: 1 },
    { spellId: 'magic-weapon', minClassLevel: 3 },
    { spellId: 'spiritual-weapon', minClassLevel: 3 },
    { spellId: 'crusaders-mantle', minClassLevel: 5 },
    { spellId: 'spirit-guardians', minClassLevel: 5 },
    { spellId: 'freedom-of-movement', minClassLevel: 7 },
    { spellId: 'stoneskin', minClassLevel: 7 },
    { spellId: 'flame-strike', minClassLevel: 9 },
    { spellId: 'hold-monster', minClassLevel: 9 },
  ],
  [
    feature({
      id: 'cleric-war-bonus-proficiencies',
      name: 'Bonus Proficiencies',
      level: 1,
      description: 'You gain proficiency with martial weapons and heavy armour.',
      mechanics: [
        { mechanicId: 'grant-armor-training', params: { kinds: ['heavy'] } },
        { mechanicId: 'grant-proficiency', params: { proficiencies: ['martial-weapons'] } },
      ],
    }),
    feature({
      id: 'cleric-war-priest',
      name: 'War Priest',
      level: 1,
      resourceIds: ['cleric-war-priest'],
      description: 'When you use the Attack action, you can make one weapon attack as a bonus action. Uses equal to Wisdom modifier (minimum 1). Returns after a long rest.',
    }),
    feature({
      id: 'cleric-war-guided',
      name: 'Channel Divinity: Guided Strike',
      level: 2,
      description: 'When you make an attack roll, gain a +10 bonus. You can use this after seeing the roll but before the outcome. Spend Channel Divinity separately.',
    }),
    feature({
      id: 'cleric-war-war-gods',
      name: "Channel Divinity: War God's Blessing",
      level: 6,
      description: 'Reaction, when a creature within 30 feet makes an attack roll. Grant a +10 bonus, after the roll but before the outcome. Spend Channel Divinity separately.',
    }),
    feature({
      id: 'cleric-war-strike',
      name: 'Divine Strike',
      level: 8,
      description: 'Once on each of your turns when you hit with a weapon attack, deal extra 1d8 damage of the weapon’s type, 2d8 at 14th.',
    }),
    feature({
      id: 'cleric-war-avatar',
      name: 'Avatar of Battle',
      level: 17,
      description: 'You gain resistance to bludgeoning, piercing, and slashing damage from nonmagical weapons. Apply at the table.',
    }),
  ],
  [
    {
      id: 'cleric-war-priest',
      name: 'War Priest',
      minLevel: 1,
      subclassId: 'cleric-war',
      grantedByFeatureId: 'cleric-war-priest',
      recharge: { short: 'none', long: 'all' },
      max: { kind: 'ability-mod', ability: 'wis', min: 1 },
    },
  ],
)

function oath(
  id: string,
  name: string,
  spells: { spellId: string; minClassLevel: number }[],
  extras: FeatureDefinition[],
  resources: ResourceDefinition[] = [],
): SubclassEngineDefinition {
  return {
    id,
    classId: 'paladin',
    name,
    ruleset: RULESET_2014_5E,
    implemented: true,
    features: [
      feature({
        id: `${id}-spells`,
        name: 'Oath Spells',
        level: 3,
        subclassId: id,
        description: 'Oath spells are always prepared and do not count against the prepared limit.',
        alwaysPreparedSpells: spells,
      }),
      ...extras.map((row) => ({ ...row, subclassId: id })),
    ],
    resources,
  }
}

export const ANCIENTS_2014 = oath(
  'paladin-ancients',
  'Oath of the Ancients',
  [
    { spellId: 'ensnaring-strike', minClassLevel: 3 },
    { spellId: 'speak-with-animals', minClassLevel: 3 },
    { spellId: 'moonbeam', minClassLevel: 5 },
    { spellId: 'misty-step', minClassLevel: 5 },
    { spellId: 'plant-growth', minClassLevel: 9 },
    { spellId: 'protection-from-energy', minClassLevel: 9 },
    { spellId: 'ice-storm', minClassLevel: 13 },
    { spellId: 'stoneskin', minClassLevel: 13 },
    { spellId: 'commune-with-nature', minClassLevel: 17 },
    { spellId: 'tree-stride', minClassLevel: 17 },
  ],
  [
    feature({ id: 'paladin-ancients-natures-wrath', name: "Channel Divinity: Nature's Wrath", level: 3, description: 'Action. Spectral vines ensnare a creature within 10 feet. It must succeed on a Strength or Dexterity save or be restrained. Spend Channel Divinity separately.' }),
    feature({ id: 'paladin-ancients-turn-the-faithless', name: 'Channel Divinity: Turn the Faithless', level: 3, description: 'Action. Each fey or fiend within 30 feet that can hear you must succeed on a Wisdom save or be turned for 1 minute or until it takes damage. Spend Channel Divinity separately.' }),
    feature({ id: 'paladin-ancients-ward', name: 'Aura of Warding', level: 7, description: 'You and friendly creatures within 10 feet (30 at 18th) have resistance to damage from spells. Apply at the table.' }),
    feature({ id: 'paladin-ancients-undying', name: 'Undying Sentinel', level: 15, resourceIds: ['paladin-ancients-undying'], description: 'When you are reduced to 0 hit points and not killed outright, you can drop to 1 instead. Returns after a long rest. You also do not suffer the frailty of old age and cannot be aged magically.' }),
    feature({ id: 'paladin-ancients-elder', name: 'Elder Champion', level: 20, resourceIds: ['paladin-ancients-elder'], description: 'Action. For 1 minute you regain 10 hit points at the start of each of your turns, appear as nature’s elder champion, and cast paladin spells of 1st level as a bonus action. Returns after a long rest.' }),
  ],
  [
    restResource('paladin-ancients-undying', 'Undying Sentinel', 'paladin-ancients-undying', 'paladin-ancients', 15),
    restResource('paladin-ancients-elder', 'Elder Champion', 'paladin-ancients-elder', 'paladin-ancients', 20),
  ],
)

export const VENGEANCE_2014 = oath(
  'paladin-vengeance',
  'Oath of Vengeance',
  [
    { spellId: 'bane', minClassLevel: 3 },
    { spellId: 'hunters-mark', minClassLevel: 3 },
    { spellId: 'hold-person', minClassLevel: 5 },
    { spellId: 'misty-step', minClassLevel: 5 },
    { spellId: 'haste', minClassLevel: 9 },
    { spellId: 'protection-from-energy', minClassLevel: 9 },
    { spellId: 'banishment', minClassLevel: 13 },
    { spellId: 'dimension-door', minClassLevel: 13 },
    { spellId: 'hold-monster', minClassLevel: 17 },
    { spellId: 'scrying', minClassLevel: 17 },
  ],
  [
    feature({ id: 'paladin-vengeance-abjure', name: 'Channel Divinity: Abjure Enemy', level: 3, description: 'Action. One creature within 60 feet must succeed on a Wisdom save or be frightened for 1 minute or until it takes damage. Fiends and undead have disadvantage. Spend Channel Divinity separately.' }),
    feature({ id: 'paladin-vengeance-vow', name: 'Channel Divinity: Vow of Enmity', level: 3, description: 'Bonus action. Choose a creature within 10 feet. You have advantage on attack rolls against it for 1 minute or until it drops to 0 or falls unconscious. Spend Channel Divinity separately.' }),
    feature({ id: 'paladin-vengeance-relentless', name: 'Relentless Avenger', level: 7, description: 'When you hit a creature with an opportunity attack, you can move up to half your speed immediately after as part of the same reaction. This movement does not provoke opportunity attacks.' }),
    feature({ id: 'paladin-vengeance-soul', name: 'Soul of Vengeance', level: 15, description: 'When a creature under your Vow of Enmity makes an attack, you can use your reaction to make a melee weapon attack against it if it is in reach.' }),
    feature({ id: 'paladin-vengeance-angel', name: 'Avenging Angel', level: 20, resourceIds: ['paladin-vengeance-angel'], description: 'Action. For 1 hour you sprout wings (fly 60 feet) and emit a 30-foot aura of menace. Hostile creatures that enter or start there must succeed on a Wisdom save or be frightened. Returns after a long rest.' }),
  ],
  [restResource('paladin-vengeance-angel', 'Avenging Angel', 'paladin-vengeance-angel', 'paladin-vengeance', 20)],
)

export const CHAMPION_2014: SubclassEngineDefinition = {
  id: 'fighter-champion',
  classId: 'fighter',
  name: 'Champion',
  ruleset: RULESET_2014_5E,
  implemented: true,
  features: [
    feature({ id: 'fighter-champion-improved-critical', name: 'Improved Critical', level: 3, subclassId: 'fighter-champion', description: 'Your weapon attacks score a critical hit on a roll of 19 or 20. Apply at the table; the app does not roll attacks.' }),
    feature({ id: 'fighter-champion-remarkable-athlete', name: 'Remarkable Athlete', level: 7, subclassId: 'fighter-champion', description: 'Add half your proficiency bonus (round up) to any Strength, Dexterity, or Constitution check that does not already use proficiency. Running long jump distance increases by your Strength modifier in feet. Apply on the check; the sheet does not auto-add it.' }),
    feature({
      id: 'fighter-champion-additional-fighting-style',
      name: 'Additional Fighting Style',
      level: 10,
      subclassId: 'fighter-champion',
      grant: 'choice',
      description:
        'Choose a second Fighting Style. You cannot take the same style twice. The engine excludes the Fighting Style you already chose at 1st level.',
      choice: {
        id: 'additional-fighting-style',
        prompt: 'Choose a second Fighting Style',
        pick: 1,
        deferrable: false,
        options: FIGHTING_STYLES_2014,
        excludeSelectedFromFeatureIds: ['fighter-fighting-style'],
      },
    }),
    feature({ id: 'fighter-champion-superior-critical', name: 'Superior Critical', level: 15, subclassId: 'fighter-champion', grant: 'improvement', improvesFeatureId: 'fighter-champion-improved-critical', description: 'Your weapon attacks score a critical hit on a roll of 18–20.' }),
    feature({ id: 'fighter-champion-survivor', name: 'Survivor', level: 18, subclassId: 'fighter-champion', description: 'At the start of each of your turns, you regain hit points equal to 5 + Constitution modifier if you are at half hit points or fewer and not at 0. Apply on the Combat tab.' }),
  ],
  resources: [],
}

export const ELDRITCH_KNIGHT_2014: SubclassEngineDefinition = {
  id: 'fighter-eldritch-knight',
  classId: 'fighter',
  name: 'Eldritch Knight',
  ruleset: RULESET_2014_5E,
  implemented: true,
  spellcasting: {
    ability: 'int',
    slotProgression: 'third',
    slotTableId: 'third-caster-2014',
    collection: { kind: 'known' },
    preparation: { kind: 'none' },
    preparationChange: { kind: 'none' },
    knownChange: { kind: 'replace', trigger: 'class-level', quantity: 1 },
    listId: 'wizard',
    cantrips: 'table',
    ritual: 'none',
    replaceCantripOnLevelUp: false,
    knownSchoolRestriction: {
      schools: ['Abjuration', 'Evocation'],
      unrestrictedAtClassLevels: [8, 14, 20],
      unrestrictedQuota: 1,
    },
  },
  features: [
    feature({ id: 'fighter-ek-spellcasting', name: 'Spellcasting', level: 3, subclassId: 'fighter-eldritch-knight', description: 'Intelligence is your spellcasting ability. You know wizard cantrips and wizard spells. At 3rd level you know three 1st-level wizard spells: two must be abjuration or evocation, and one may be from any school. Later spells follow the same school restriction except at 8th, 14th, and 20th. You may replace one known wizard spell when you gain a Fighter level. 2014 has no general cantrip replacement.' }),
    feature({ id: 'fighter-ek-bond', name: 'Weapon Bond', level: 3, subclassId: 'fighter-eldritch-knight', description: 'A 1-hour ritual bonds a weapon. You cannot be disarmed of it unless you are incapacitated, and you can summon it as a bonus action. You can have up to two bonded weapons.' }),
    feature({ id: 'fighter-ek-war-magic', name: 'War Magic', level: 7, subclassId: 'fighter-eldritch-knight', description: 'When you use your action to cast a cantrip, you can make one weapon attack as a bonus action.' }),
    feature({ id: 'fighter-ek-eldritch-strike', name: 'Eldritch Strike', level: 10, subclassId: 'fighter-eldritch-knight', description: 'When you hit a creature with a weapon attack, that creature has disadvantage on the next saving throw it makes against a spell you cast before the end of your next turn.' }),
    feature({ id: 'fighter-ek-arcane-charge', name: 'Arcane Charge', level: 15, subclassId: 'fighter-eldritch-knight', description: 'When you use Action Surge, you can teleport up to 30 feet to an unoccupied space you can see before or after the extra action.' }),
    feature({ id: 'fighter-ek-improved-war-magic', name: 'Improved War Magic', level: 18, subclassId: 'fighter-eldritch-knight', grant: 'improvement', improvesFeatureId: 'fighter-ek-war-magic', description: 'When you use your action to cast a spell, you can make one weapon attack as a bonus action.' }),
  ],
  resources: [],
}

export const ASSASSIN_2014: SubclassEngineDefinition = {
  id: 'rogue-assassin',
  classId: 'rogue',
  name: 'Assassin',
  ruleset: RULESET_2014_5E,
  implemented: true,
  features: [
    feature({
      id: 'rogue-assassin-tools',
      name: 'Bonus Proficiencies',
      level: 3,
      subclassId: 'rogue-assassin',
      description: 'You gain proficiency with the disguise kit and the poisoner’s kit.',
      mechanics: [{ mechanicId: 'grant-proficiency', params: { proficiencies: ['disguise-kit', 'poisoners-kit'] } }],
    }),
    feature({ id: 'rogue-assassin-assassinate', name: 'Assassinate', level: 3, subclassId: 'rogue-assassin', description: 'You have advantage on attack rolls against any creature that has not taken a turn in combat. Any hit you score against a surprised creature is a critical hit. Apply at the table.' }),
    feature({ id: 'rogue-assassin-infiltration', name: 'Infiltration Expertise', level: 9, subclassId: 'rogue-assassin', description: 'You can spend 7 days and 25 gp to create a false identity. Checks to pass as that identity automatically succeed if you keep the cover. Record the identity in notes.' }),
    feature({ id: 'rogue-assassin-impostor', name: 'Impostor', level: 13, subclassId: 'rogue-assassin', description: 'After 3 hours of study you can mimic a person’s speech, writing, and mannerisms. Deception checks to pass as that person have advantage.' }),
    feature({ id: 'rogue-assassin-death-strike', name: 'Death Strike', level: 17, subclassId: 'rogue-assassin', description: 'When you hit a surprised creature, it must succeed on a Constitution save (DC 8 + proficiency + Dexterity) or take double damage from the attack. Resolve at the table.' }),
  ],
  resources: [],
}

export const ARCANE_TRICKSTER_2014: SubclassEngineDefinition = {
  id: 'rogue-arcane-trickster',
  classId: 'rogue',
  name: 'Arcane Trickster',
  ruleset: RULESET_2014_5E,
  implemented: true,
  spellcasting: {
    ability: 'int',
    slotProgression: 'third',
    slotTableId: 'third-caster-2014',
    collection: { kind: 'known' },
    preparation: { kind: 'none' },
    preparationChange: { kind: 'none' },
    knownChange: { kind: 'replace', trigger: 'class-level', quantity: 1 },
    listId: 'wizard',
    cantrips: 'table',
    ritual: 'none',
    replaceCantripOnLevelUp: false,
    knownSchoolRestriction: {
      schools: ['Enchantment', 'Illusion'],
      unrestrictedAtClassLevels: [8, 14, 20],
      unrestrictedQuota: 1,
    },
  },
  features: [
    feature({ id: 'rogue-at-spellcasting', name: 'Spellcasting', level: 3, subclassId: 'rogue-arcane-trickster', description: 'Intelligence is your spellcasting ability. You know mage hand, and it is invisible when you cast it. At 3rd level you know three 1st-level wizard spells: two must be enchantment or illusion, and one may be from any school. Later spells follow the same restriction except at 8th, 14th, and 20th. 2014 has no general cantrip replacement.', grantedCantrips: [{ spellId: 'mage-hand', minClassLevel: 3 }] }),
    feature({ id: 'rogue-at-mage-hand', name: 'Mage Hand Legerdemain', level: 3, subclassId: 'rogue-arcane-trickster', description: 'When you cast mage hand, you can make it invisible, stow or retrieve objects on a creature, and use thieves’ tools at range. Sleight of Hand checks with it are Dexterity (Sleight of Hand) vs Wisdom (Perception).' }),
    feature({ id: 'rogue-at-magical-ambush', name: 'Magical Ambush', level: 9, subclassId: 'rogue-arcane-trickster', description: 'If you are hidden from a creature when you cast a spell on it, it has disadvantage on any saving throw against the spell this turn.' }),
    feature({ id: 'rogue-at-versatile', name: 'Versatile Trickster', level: 13, subclassId: 'rogue-arcane-trickster', description: 'You can use mage hand to distract. Bonus action: a creature within 5 feet of the hand has disadvantage on the next attack roll you make against it before the end of the turn.' }),
    feature({ id: 'rogue-at-spell-thief', name: 'Spell Thief', level: 17, subclassId: 'rogue-arcane-trickster', resourceIds: ['rogue-at-spell-thief'], description: 'Reaction, when a creature casts a spell that targets you or includes you. It makes a save using its spellcasting ability against your spell save DC. On a failure you negate the spell’s effect on you, and if the level is at most your AT slot level you steal it for 8 hours or until you use this again. Returns after a long rest.' }),
  ],
  resources: [restResource('rogue-at-spell-thief', 'Spell Thief', 'rogue-at-spell-thief', 'rogue-arcane-trickster', 17)],
}

export const LORE_2014: SubclassEngineDefinition = {
  id: 'bard-lore',
  classId: 'bard',
  name: 'College of Lore',
  ruleset: RULESET_2014_5E,
  implemented: true,
  features: [
    feature({
      id: 'bard-lore-bonus-proficiencies',
      name: 'Bonus Proficiencies',
      level: 3,
      subclassId: 'bard-lore',
      grant: 'choice',
      description: 'Choose three additional skill proficiencies.',
      choice: {
        id: 'lore-skills',
        prompt: 'Choose three additional skills',
        pick: 3,
        deferrable: false,
        options: [
          'acrobatics', 'animal-handling', 'arcana', 'athletics', 'deception', 'history', 'insight',
          'intimidation', 'investigation', 'medicine', 'nature', 'perception', 'performance', 'persuasion',
          'religion', 'sleight-of-hand', 'stealth', 'survival',
        ].map((id) => ({ id, name: id, grantsSkillProficiency: true })),
      },
    }),
    feature({ id: 'bard-lore-cutting-words', name: 'Cutting Words', level: 3, subclassId: 'bard-lore', description: 'Reaction, when a creature you can see within 60 feet makes an attack, check, or damage roll. Expend one Bardic Inspiration die and subtract the number from the roll. Spend Bardic Inspiration separately; apply the die at the table.' }),
    feature({ id: 'bard-lore-additional-secrets', name: 'Additional Magical Secrets', level: 6, subclassId: 'bard-lore', description: 'You learn two spells of your choice from any class. They count as bard spells and do not count against the number of bard spells you know. They use the Magical Secrets picker (any list).', mechanics: [{ mechanicId: 'magical-secrets', params: { count: 2, countsTowardKnownTable: false } }] }),
    feature({ id: 'bard-lore-peerless', name: 'Peerless Skill', level: 14, subclassId: 'bard-lore', description: 'When you make an ability check, you can expend one Bardic Inspiration die and add it to the roll. You can wait until after the roll but before the outcome. Spend Bardic Inspiration separately.' }),
  ],
  resources: [],
}

export const MOON_2014: SubclassEngineDefinition = {
  id: 'druid-moon',
  classId: 'druid',
  name: 'Circle of the Moon',
  ruleset: RULESET_2014_5E,
  implemented: true,
  features: [
    feature({
      id: 'druid-moon-combat-wild-shape',
      name: 'Combat Wild Shape',
      level: 2,
      subclassId: 'druid-moon',
      description:
        'You can Wild Shape as a bonus action. While you are in a recorded Wild Shape form, spend a spell slot on the creature tracker and enter 1d8 hit points per slot level to heal that form. The app does not roll the dice for you.',
    }),
    feature({
      id: 'druid-moon-circle-forms',
      name: 'Circle Forms',
      level: 2,
      subclassId: 'druid-moon',
      description:
        'You can transform into a beast with CR as high as 1 (at 2nd), then CR equal to one-third your Druid level from 6th (CR 2 at 6, 3 at 9, 4 at 12, 5 at 15, 6 at 18). Swimming and flying limits still follow the Wild Shape table. The Features scaling readout and the creature tracker show this Moon CR, not Circle of the Land.',
    }),
    feature({
      id: 'druid-moon-primal-strike',
      name: 'Primal Strike',
      level: 6,
      subclassId: 'druid-moon',
      description: 'Your attacks in beast form count as magical for overcoming resistance and immunity to nonmagical attacks.',
    }),
    feature({
      id: 'druid-moon-elemental',
      name: 'Elemental Wild Shape',
      level: 10,
      subclassId: 'druid-moon',
      description:
        'Expend two Wild Shape uses on the creature tracker to assume an air, earth, fire, or water elemental form. Enter that elemental’s HP, AC, and speed from its stat block. Archdruid (20th) does not consume uses.',
    }),
    feature({
      id: 'druid-moon-thousand',
      name: 'Thousand Forms',
      level: 14,
      subclassId: 'druid-moon',
      description: 'You can cast alter self at will. The app does not track the spell’s duration or options.',
    }),
  ],
  resources: [],
}

export const BEAST_MASTER_2014: SubclassEngineDefinition = {
  id: 'ranger-beast-master',
  classId: 'ranger',
  name: 'Beast Master',
  ruleset: RULESET_2014_5E,
  implemented: true,
  features: [
    feature({
      id: 'ranger-bm-companion',
      name: "Ranger's Companion",
      level: 3,
      subclassId: 'ranger-beast-master',
      grant: 'choice',
      description:
        'You gain a beast companion of CR 1/4 or lower that is Medium or smaller and that is not a swarm. The 2014 Ranger’s Companion feature does not ban fly speeds. Add it on the creature tracker with its HP, AC, CR, and speed. It adds your proficiency bonus to AC, attacks, damage, and proficient checks and saves, and its HP maximum equals the beast’s HP or four times your Ranger level, whichever is higher. It acts on your turn when you command it (action for Attack). If it dies you can obtain another after an 8-hour bond.',
      choice: {
        id: 'beast-companion',
        prompt: 'Choose a companion (record its stats on the creature tracker)',
        pick: 1,
        deferrable: false,
        options: [
          { id: 'wolf', name: 'Wolf' },
          { id: 'panther', name: 'Panther' },
          { id: 'boar', name: 'Boar' },
          { id: 'giant-frog', name: 'Giant frog' },
          { id: 'hawk', name: 'Hawk (fly speed allowed in 2014)' },
          { id: 'other-cr-quarter', name: 'Other CR 1/4 or lower Medium or smaller beast (notes)' },
        ],
      },
    }),
    feature({ id: 'ranger-bm-exceptional', name: 'Exceptional Training', level: 7, subclassId: 'ranger-beast-master', description: 'On any of your turns when your companion does not attack, you can use a bonus action to command it to take Dash, Disengage, Dodge, or Help.' }),
    feature({ id: 'ranger-bm-bestial-fury', name: 'Bestial Fury', level: 11, subclassId: 'ranger-beast-master', description: 'When you command the companion to take the Attack action, it can make two attacks.' }),
    feature({ id: 'ranger-bm-share-spells', name: 'Share Spells', level: 15, subclassId: 'ranger-beast-master', description: 'When you cast a spell targeting yourself, you can also affect your companion if it is within 30 feet.' }),
  ],
  resources: [],
}

export const TOTEM_2014: SubclassEngineDefinition = {
  id: 'barbarian-totem',
  classId: 'barbarian',
  name: 'Path of the Totem Warrior',
  ruleset: RULESET_2014_5E,
  implemented: true,
  features: [
    feature({
      id: 'barbarian-totem-spirit-seeker',
      name: 'Spirit Seeker',
      level: 3,
      subclassId: 'barbarian-totem',
      description: 'You gain the ability to cast the beast sense and speak with animals spells, but only as rituals.',
    }),
    feature({
      id: 'barbarian-totem-spirit',
      name: 'Totem Spirit',
      level: 3,
      subclassId: 'barbarian-totem',
      grant: 'choice',
      description: 'Choose Bear, Eagle, or Wolf. While raging: Bear — resistance to all damage except psychic; Eagle — others have disadvantage on opportunity attacks against you and you can Dash as a bonus action; Wolf — allies have advantage on melee attacks against enemies within 5 feet of you. Apply at the table.',
      choice: {
        id: 'totem-spirit',
        prompt: 'Choose a Totem Spirit',
        pick: 1,
        deferrable: false,
        options: [
          { id: 'bear', name: 'Bear' },
          { id: 'eagle', name: 'Eagle' },
          { id: 'wolf', name: 'Wolf' },
        ],
      },
    }),
    feature({
      id: 'barbarian-totem-aspect',
      name: 'Aspect of the Beast',
      level: 6,
      subclassId: 'barbarian-totem',
      grant: 'choice',
      description: 'Bear: double carrying capacity, advantage to push/lift/break. Eagle: see up to 1 mile, dim light does not impose disadvantage on Perception. Wolf: track at a fast pace, move stealthily at a normal pace.',
      choice: {
        id: 'totem-aspect',
        prompt: 'Choose an Aspect of the Beast',
        pick: 1,
        deferrable: false,
        options: [
          { id: 'bear', name: 'Bear' },
          { id: 'eagle', name: 'Eagle' },
          { id: 'wolf', name: 'Wolf' },
        ],
      },
    }),
    feature({
      id: 'barbarian-totem-attunement',
      name: 'Spirit Walker',
      level: 10,
      subclassId: 'barbarian-totem',
      description: 'You can cast commune with nature as a ritual. When you do, a spiritual version of one of your totems appears to convey the information.',
    }),
    feature({
      id: 'barbarian-totem-attunement-totemic',
      name: 'Totemic Attunement',
      level: 14,
      subclassId: 'barbarian-totem',
      grant: 'choice',
      description: 'Bear: enemies within 5 feet have disadvantage on attacks against anyone but you. Eagle: fly equal to your current speed while raging; if you end your turn in the air and nothing else is holding you up, you fall. Wolf: while raging, knock a Large or smaller creature prone when you hit it with a melee weapon attack (bonus action).',
      choice: {
        id: 'totem-attunement',
        prompt: 'Choose a Totemic Attunement',
        pick: 1,
        deferrable: false,
        options: [
          { id: 'bear', name: 'Bear' },
          { id: 'eagle', name: 'Eagle' },
          { id: 'wolf', name: 'Wolf' },
        ],
      },
    }),
  ],
  resources: [],
}

export const SHADOW_2014: SubclassEngineDefinition = {
  id: 'monk-shadow',
  classId: 'monk',
  name: 'Way of Shadow',
  ruleset: RULESET_2014_5E,
  implemented: true,
  features: [
    feature({ id: 'monk-shadow-arts', name: 'Shadow Arts', level: 3, subclassId: 'monk-shadow', description: 'You can spend 2 ki points to cast darkness, darkvision, pass without trace, or silence, without providing material components. You also gain the minor illusion cantrip if you do not already know it.', grantedCantrips: [{ spellId: 'minor-illusion', minClassLevel: 3 }] }),
    feature({ id: 'monk-shadow-step', name: 'Shadow Step', level: 6, subclassId: 'monk-shadow', description: 'When you are in dim light or darkness, you can teleport up to 60 feet to an unoccupied space you can see that is also in dim light or darkness, as a bonus action. You then have advantage on the first melee attack you make before the end of the turn.' }),
    feature({ id: 'monk-shadow-cloak', name: 'Cloak of Shadows', level: 11, subclassId: 'monk-shadow', description: 'When you are in an area of dim light or darkness, you can use your action to become invisible. You remain invisible until you make an attack, cast a spell, or are in an area of bright light.' }),
    feature({ id: 'monk-shadow-opportunist', name: 'Opportunist', level: 17, subclassId: 'monk-shadow', description: 'When a creature within 5 feet of you is hit by an attack made by a creature other than you, you can use your reaction to make a melee attack against that creature.' }),
  ],
  resources: [],
}

export const FOUR_ELEMENTS_2014: SubclassEngineDefinition = {
  id: 'monk-four-elements',
  classId: 'monk',
  name: 'Way of the Four Elements',
  ruleset: RULESET_2014_5E,
  implemented: true,
  features: [
    feature({
      id: 'monk-four-elements-disciplines',
      name: 'Disciple of the Elements',
      level: 3,
      subclassId: 'monk-four-elements',
      grant: 'choice',
      description:
        'You know Elemental Attunement and one other elemental discipline. You learn one more at 6th, 11th, and 17th. You can spend additional ki to increase some disciplines as if you had cast them using a higher-level slot (slot level = ki points). Casting a discipline is otherwise as the spell. Spend ki on the Ki control; resolve the spell at the table.',
      choice: {
        id: 'elemental-disciplines',
        prompt: 'Choose elemental disciplines (Elemental Attunement is free and always known)',
        pick: 1,
        pickByMinLevel: { 3: 1, 6: 2, 11: 3, 17: 4 },
        deferrable: false,
        options: [
          { id: 'fangs-of-the-fire-snake', name: 'Fangs of the Fire Snake' },
          { id: 'fist-of-four-thunders', name: 'Fist of Four Thunders (thunderwave)' },
          { id: 'fist-of-unbroken-air', name: 'Fist of Unbroken Air' },
          { id: 'rush-of-the-gale-spirits', name: 'Rush of the Gale Spirits (gust of wind)', requires: [{ kind: 'class-level', min: 6 }] },
          { id: 'shape-the-flowing-river', name: 'Shape the Flowing River' },
          { id: 'sweeping-cinder-strike', name: 'Sweeping Cinder Strike (burning hands)' },
          { id: 'water-whip', name: 'Water Whip' },
          { id: 'clench-of-the-north-wind', name: 'Clench of the North Wind (hold person)', requires: [{ kind: 'class-level', min: 6 }] },
          { id: 'gong-of-the-summit', name: 'Gong of the Summit (shatter)', requires: [{ kind: 'class-level', min: 6 }] },
          { id: 'flames-of-the-phoenix', name: 'Flames of the Phoenix (fireball)', requires: [{ kind: 'class-level', min: 11 }] },
          { id: 'mist-stance', name: 'Mist Stance (gaseous form)', requires: [{ kind: 'class-level', min: 11 }] },
          { id: 'ride-the-wind', name: 'Ride the Wind (fly)', requires: [{ kind: 'class-level', min: 11 }] },
          { id: 'eternal-mountain-defense', name: 'Eternal Mountain Defense (stoneskin)', requires: [{ kind: 'class-level', min: 17 }] },
          { id: 'river-of-hungry-flame', name: 'River of Hungry Flame (wall of fire)', requires: [{ kind: 'class-level', min: 17 }] },
          { id: 'breath-of-winter', name: 'Breath of Winter (cone of cold)', requires: [{ kind: 'class-level', min: 17 }] },
          { id: 'wave-of-rolling-earth', name: 'Wave of Rolling Earth (wall of stone)', requires: [{ kind: 'class-level', min: 17 }] },
        ],
      },
    }),
  ],
  resources: [],
}

export const CLERIC_REMAINING_DOMAINS = [
  KNOWLEDGE_DOMAIN_2014,
  LIFE_DOMAIN_2014,
  NATURE_DOMAIN_2014,
  TEMPEST_DOMAIN_2014,
  TRICKERY_DOMAIN_2014,
  WAR_DOMAIN_2014,
]
