import type { Ability, ResourceRecharge, RulesetId } from '../types.ts'
import { RULESET_2014_5E } from '../types.ts'

/**
 * Class, subclass, progression and resource definitions live here — not on
 * CharacterState and not in screens. Milestone 2 fills 2014 facts needed for
 * core math. Feature text, 2024 content and full 1–20 tables are deferred.
 *
 * The reusable class engine (Milestone 2.4B) uses `ClassEngineDefinition` in
 * `src/logic/classEngine/`. This catalog remains the production stub list.
 * `implemented: true` means a production class engine definition is wired.
 * 2014 Cleric, Fighter, Rogue, Barbarian, Monk, Paladin, Druid, Ranger, Bard,
 * and Wizard are engine-backed. Catalog `implemented` must match the production
 * class engine.
 */

export type SpellcastingProgression = 'full' | 'half' | 'third' | 'pact' | 'none'
export type PreparedStyle = 'prepared' | 'known' | 'pact' | 'none'

export type SpellcastingDefinition = {
  ability: Ability
  progression: SpellcastingProgression
  preparedStyle: PreparedStyle
}

export type ClassResourceDefinition = {
  id: string
  name: string
  recharge: ResourceRecharge
  maxFormula: 'level' | 'ability-mod' | 'proficiency' | 'fixed' | 'table'
  ability?: Ability
  fixedMax?: number
  table?: Record<number, number>
}

export type FeatureGrant = {
  id: string
  name: string
  level: number
  subclassId?: string
  choiceCount: number
  choicePrompt?: string
}

export type SubclassDefinition = {
  id: string
  classId: string
  name: string
  ruleset: RulesetId
  /** False until that subclass’s features are automated. */
  implemented: boolean
  resources: ClassResourceDefinition[]
  features: FeatureGrant[]
}

export type ClassDefinition = {
  id: string
  name: string
  ruleset: RulesetId
  hitDie: number
  savingThrows: Ability[]
  subclassLevel: number
  spellcasting: SpellcastingDefinition | null
  resources: ClassResourceDefinition[]
  features: FeatureGrant[]
  subclasses: SubclassDefinition[]
  /** True when level-up automation exists for this class. */
  implemented: boolean
  notes: string
}

function stubSubclass(classId: string, id: string, name: string, ruleset: RulesetId = RULESET_2014_5E): SubclassDefinition {
  return {
    id,
    classId,
    name,
    ruleset,
    implemented: false,
    resources: [],
    features: [],
  }
}

function implementedSubclass(
  classId: string,
  id: string,
  name: string,
  ruleset: RulesetId = RULESET_2014_5E,
): SubclassDefinition {
  return { ...stubSubclass(classId, id, name, ruleset), implemented: true }
}

const LIGHT_DOMAIN: SubclassDefinition = {
  id: 'cleric-light',
  classId: 'cleric',
  name: 'Light Domain',
  ruleset: RULESET_2014_5E,
  implemented: true,
  resources: [
    {
      id: 'warding-flare',
      name: 'Warding Flare',
      recharge: 'long',
      maxFormula: 'ability-mod',
      ability: 'wis',
    },
  ],
  features: [
    { id: 'cleric-light-warding-flare', name: 'Warding Flare', level: 1, subclassId: 'cleric-light', choiceCount: 0 },
    { id: 'cleric-light-radiance', name: 'Radiance of the Dawn', level: 2, subclassId: 'cleric-light', choiceCount: 0 },
    { id: 'cleric-light-improved-flare', name: 'Improved Warding Flare', level: 6, subclassId: 'cleric-light', choiceCount: 0 },
    { id: 'cleric-light-potent', name: 'Potent Spellcasting', level: 8, subclassId: 'cleric-light', choiceCount: 0 },
    { id: 'cleric-light-corona', name: 'Corona of Light', level: 17, subclassId: 'cleric-light', choiceCount: 0 },
  ],
}

const PHB_2014: ClassDefinition[] = [
  {
    id: 'barbarian',
    name: 'Barbarian',
    ruleset: RULESET_2014_5E,
    hitDie: 12,
    savingThrows: ['str', 'con'],
    subclassLevel: 3,
    spellcasting: null,
    resources: [{ id: 'rage', name: 'Rage', recharge: 'long', maxFormula: 'table', table: { 1: 2, 3: 3, 6: 4, 12: 5, 17: 6 } }],
    features: [
      { id: 'barbarian-rage', name: 'Rage', level: 1, choiceCount: 0 },
      { id: 'barbarian-unarmoured-defence', name: 'Unarmoured Defence', level: 1, choiceCount: 0 },
    ],
    subclasses: [
      {
        id: 'barbarian-berserker',
        classId: 'barbarian',
        name: 'Path of the Berserker',
        ruleset: RULESET_2014_5E,
        implemented: true,
        resources: [],
        features: [{ id: 'barbarian-berserker-frenzy', name: 'Frenzy', level: 3, subclassId: 'barbarian-berserker', choiceCount: 0 }],
      },
      implementedSubclass('barbarian', 'barbarian-totem', 'Path of the Totem Warrior'),
    ],
    implemented: true,
    notes: '2014 Barbarian is automated by the production class engine. Path of the Berserker and Path of the Totem Warrior are implemented. Rage is unlimited at 20th level.',
  },
  {
    id: 'bard',
    name: 'Bard',
    ruleset: RULESET_2014_5E,
    hitDie: 8,
    savingThrows: ['dex', 'cha'],
    subclassLevel: 3,
    spellcasting: { ability: 'cha', progression: 'full', preparedStyle: 'known' },
    resources: [{ id: 'bardic-inspiration', name: 'Bardic Inspiration', recharge: 'long', maxFormula: 'ability-mod', ability: 'cha' }],
    features: [],
    subclasses: [
      implementedSubclass('bard', 'bard-lore', 'College of Lore'),
      {
        id: 'bard-valor',
        classId: 'bard',
        name: 'College of Valor',
        ruleset: RULESET_2014_5E,
        implemented: true,
        resources: [],
        features: [
          { id: 'bard-valor-combat-inspiration', name: 'Combat Inspiration', level: 3, subclassId: 'bard-valor', choiceCount: 0 },
        ],
      },
    ],
    implemented: true,
    notes: '2014 Bard is automated by the production class engine. College of Valor and College of Lore are implemented. Known spells and Magical Secrets are tracked separately from prepared casters.',
  },
  {
    id: 'cleric',
    name: 'Cleric',
    ruleset: RULESET_2014_5E,
    hitDie: 8,
    savingThrows: ['wis', 'cha'],
    subclassLevel: 1,
    spellcasting: { ability: 'wis', progression: 'full', preparedStyle: 'prepared' },
    resources: [
      { id: 'channel-divinity', name: 'Channel Divinity', recharge: 'short', maxFormula: 'table', table: { 2: 1, 6: 2, 18: 3 } },
    ],
    features: [
      { id: 'cleric-spellcasting', name: 'Spellcasting', level: 1, choiceCount: 0 },
      { id: 'cleric-domain', name: 'Divine Domain', level: 1, choiceCount: 1, choicePrompt: 'Choose a Divine Domain' },
      { id: 'cleric-channel', name: 'Channel Divinity', level: 2, choiceCount: 0 },
    ],
    subclasses: [
      implementedSubclass('cleric', 'cleric-knowledge', 'Knowledge Domain'),
      implementedSubclass('cleric', 'cleric-life', 'Life Domain'),
      LIGHT_DOMAIN,
      implementedSubclass('cleric', 'cleric-nature', 'Nature Domain'),
      implementedSubclass('cleric', 'cleric-tempest', 'Tempest Domain'),
      implementedSubclass('cleric', 'cleric-trickery', 'Trickery Domain'),
      implementedSubclass('cleric', 'cleric-war', 'War Domain'),
    ],
    implemented: true,
    notes: '2014 Cleric is automated by the production class engine. All seven PHB domains are implemented.',
  },
  {
    id: 'druid',
    name: 'Druid',
    ruleset: RULESET_2014_5E,
    hitDie: 8,
    savingThrows: ['int', 'wis'],
    subclassLevel: 2,
    spellcasting: { ability: 'wis', progression: 'full', preparedStyle: 'prepared' },
    resources: [{ id: 'wild-shape', name: 'Wild Shape', recharge: 'short', maxFormula: 'fixed', fixedMax: 2 }],
    features: [],
    subclasses: [
      {
        id: 'druid-land',
        classId: 'druid',
        name: 'Circle of the Land',
        ruleset: RULESET_2014_5E,
        implemented: true,
        resources: [{ id: 'druid-land-natural-recovery', name: 'Natural Recovery', recharge: 'long', maxFormula: 'fixed', fixedMax: 1 }],
        features: [{ id: 'druid-land-natural-recovery', name: 'Natural Recovery', level: 2, subclassId: 'druid-land', choiceCount: 0 }],
      },
      implementedSubclass('druid', 'druid-moon', 'Circle of the Moon'),
    ],
    implemented: true,
    notes: '2014 Druid is automated by the production class engine. Circle of the Land and Circle of the Moon are implemented. Wild Shape uses are unlimited at 20th level. Beast forms are tracked, not simulated.',
  },
  {
    id: 'fighter',
    name: 'Fighter',
    ruleset: RULESET_2014_5E,
    hitDie: 10,
    savingThrows: ['str', 'con'],
    subclassLevel: 3,
    spellcasting: null,
    resources: [
      { id: 'fighter-second-wind', name: 'Second Wind', recharge: 'short', maxFormula: 'fixed', fixedMax: 1 },
      { id: 'fighter-action-surge', name: 'Action Surge', recharge: 'short', maxFormula: 'table', table: { 2: 1, 17: 2 } },
      { id: 'fighter-indomitable', name: 'Indomitable', recharge: 'long', maxFormula: 'table', table: { 9: 1, 13: 2, 17: 3 } },
    ],
    features: [
      { id: 'fighter-fighting-style', name: 'Fighting Style', level: 1, choiceCount: 1, choicePrompt: 'Choose a Fighting Style' },
      { id: 'fighter-second-wind', name: 'Second Wind', level: 1, choiceCount: 0 },
      { id: 'fighter-action-surge', name: 'Action Surge', level: 2, choiceCount: 0 },
    ],
    subclasses: [
      implementedSubclass('fighter', 'fighter-champion', 'Champion'),
      {
        id: 'fighter-battle-master',
        classId: 'fighter',
        name: 'Battle Master',
        ruleset: RULESET_2014_5E,
        implemented: true,
        resources: [
          {
            id: 'fighter-bm-superiority-dice',
            name: 'Superiority Dice',
            recharge: 'short',
            maxFormula: 'table',
            table: { 3: 4, 7: 5, 15: 6 },
          },
        ],
        features: [
          { id: 'fighter-bm-combat-superiority', name: 'Combat Superiority', level: 3, subclassId: 'fighter-battle-master', choiceCount: 3 },
          { id: 'fighter-bm-student-of-war', name: 'Student of War', level: 3, subclassId: 'fighter-battle-master', choiceCount: 1 },
        ],
      },
      implementedSubclass('fighter', 'fighter-eldritch-knight', 'Eldritch Knight'),
    ],
    implemented: true,
    notes: '2014 Fighter is automated by the production class engine. Champion, Battle Master, and Eldritch Knight are implemented.',
  },
  {
    id: 'monk',
    name: 'Monk',
    ruleset: RULESET_2014_5E,
    hitDie: 8,
    savingThrows: ['str', 'dex'],
    subclassLevel: 3,
    spellcasting: null,
    resources: [{ id: 'ki', name: 'Ki', recharge: 'short', maxFormula: 'level' }],
    features: [
      { id: 'monk-martial-arts', name: 'Martial Arts', level: 1, choiceCount: 0 },
      { id: 'monk-ki', name: 'Ki', level: 2, choiceCount: 0 },
    ],
    subclasses: [
      {
        id: 'monk-open-hand',
        classId: 'monk',
        name: 'Way of the Open Hand',
        ruleset: RULESET_2014_5E,
        implemented: true,
        resources: [
          {
            id: 'monk-open-hand-wholeness',
            name: 'Wholeness of Body',
            recharge: 'long',
            maxFormula: 'fixed',
            fixedMax: 1,
          },
        ],
        features: [
          { id: 'monk-open-hand-technique', name: 'Open Hand Technique', level: 3, subclassId: 'monk-open-hand', choiceCount: 0 },
        ],
      },
      implementedSubclass('monk', 'monk-shadow', 'Way of Shadow'),
      implementedSubclass('monk', 'monk-four-elements', 'Way of the Four Elements'),
    ],
    implemented: true,
    notes: '2014 Monk is automated by the production class engine. Way of the Open Hand, Way of Shadow, and Way of the Four Elements are implemented.',
  },
  {
    id: 'paladin',
    name: 'Paladin',
    ruleset: RULESET_2014_5E,
    hitDie: 10,
    savingThrows: ['wis', 'cha'],
    subclassLevel: 3,
    spellcasting: { ability: 'cha', progression: 'half', preparedStyle: 'prepared' },
    resources: [{ id: 'channel-divinity', name: 'Channel Divinity', recharge: 'short', maxFormula: 'fixed', fixedMax: 1 }],
    features: [],
    subclasses: [
      {
        id: 'paladin-devotion',
        classId: 'paladin',
        name: 'Oath of Devotion',
        ruleset: RULESET_2014_5E,
        implemented: true,
        resources: [],
        features: [{ id: 'paladin-devotion-sacred-weapon', name: 'Sacred Weapon', level: 3, subclassId: 'paladin-devotion', choiceCount: 0 }],
      },
      implementedSubclass('paladin', 'paladin-ancients', 'Oath of the Ancients'),
      implementedSubclass('paladin', 'paladin-vengeance', 'Oath of Vengeance'),
    ],
    implemented: true,
    notes: '2014 Paladin is automated by the production class engine. Devotion, Ancients, and Vengeance are implemented. Half-caster slots begin at 2nd level. 2014 Paladin replaces the whole prepared list after a long rest.',
  },
  {
    id: 'ranger',
    name: 'Ranger',
    ruleset: RULESET_2014_5E,
    hitDie: 10,
    savingThrows: ['str', 'dex'],
    subclassLevel: 3,
    spellcasting: { ability: 'wis', progression: 'half', preparedStyle: 'known' },
    resources: [],
    features: [],
    subclasses: [
      {
        id: 'ranger-hunter',
        classId: 'ranger',
        name: 'Hunter',
        ruleset: RULESET_2014_5E,
        implemented: true,
        resources: [],
        features: [{ id: 'ranger-hunter-prey', name: "Hunter's Prey", level: 3, subclassId: 'ranger-hunter', choiceCount: 1 }],
      },
      implementedSubclass('ranger', 'ranger-beast-master', 'Beast Master'),
    ],
    implemented: true,
    notes: '2014 Ranger is automated by the production class engine. Hunter and Beast Master are implemented. Half-caster known spells begin at 2nd level. 2014 Ranger replaces one known spell when gaining a Ranger level.',
  },
  {
    id: 'rogue',
    name: 'Rogue',
    ruleset: RULESET_2014_5E,
    hitDie: 8,
    savingThrows: ['dex', 'int'],
    subclassLevel: 3,
    spellcasting: null,
    resources: [{ id: 'rogue-stroke-of-luck', name: 'Stroke of Luck', recharge: 'short', maxFormula: 'fixed', fixedMax: 1 }],
    features: [
      { id: 'rogue-expertise', name: 'Expertise', level: 1, choiceCount: 2, choicePrompt: 'Choose Expertise' },
      { id: 'rogue-sneak-attack', name: 'Sneak Attack', level: 1, choiceCount: 0 },
    ],
    subclasses: [
      {
        id: 'rogue-thief',
        classId: 'rogue',
        name: 'Thief',
        ruleset: RULESET_2014_5E,
        implemented: true,
        resources: [],
        features: [
          { id: 'rogue-thief-fast-hands', name: 'Fast Hands', level: 3, subclassId: 'rogue-thief', choiceCount: 0 },
          { id: 'rogue-thief-second-story-work', name: 'Second-Story Work', level: 3, subclassId: 'rogue-thief', choiceCount: 0 },
        ],
      },
      implementedSubclass('rogue', 'rogue-assassin', 'Assassin'),
      implementedSubclass('rogue', 'rogue-arcane-trickster', 'Arcane Trickster'),
    ],
    implemented: true,
    notes: '2014 Rogue is automated by the production class engine. Thief, Assassin, and Arcane Trickster are implemented. Arcane Trickster uses the third-caster table.',
  },
  {
    id: 'sorcerer',
    name: 'Sorcerer',
    ruleset: RULESET_2014_5E,
    hitDie: 6,
    savingThrows: ['con', 'cha'],
    subclassLevel: 1,
    spellcasting: { ability: 'cha', progression: 'full', preparedStyle: 'known' },
    resources: [{ id: 'sorcery-points', name: 'Sorcery Points', recharge: 'long', maxFormula: 'level' }],
    features: [],
    subclasses: [
      implementedSubclass('sorcerer', 'sorcerer-draconic', 'Draconic Bloodline'),
      implementedSubclass('sorcerer', 'sorcerer-wild', 'Wild Magic'),
    ],
    implemented: true,
    notes: '2014 Sorcerer is automated by the production class engine. Draconic Bloodline and Wild Magic are implemented. Font of Magic converts points and slots.',
  },
  {
    id: 'warlock',
    name: 'Warlock',
    ruleset: RULESET_2014_5E,
    hitDie: 8,
    savingThrows: ['wis', 'cha'],
    subclassLevel: 1,
    spellcasting: { ability: 'cha', progression: 'pact', preparedStyle: 'pact' },
    resources: [],
    features: [],
    subclasses: [
      implementedSubclass('warlock', 'warlock-archfey', 'The Archfey'),
      implementedSubclass('warlock', 'warlock-fiend', 'The Fiend'),
      implementedSubclass('warlock', 'warlock-great-old-one', 'The Great Old One'),
    ],
    implemented: true,
    notes: '2014 Warlock is automated by the production class engine. Pact Magic is independent of ordinary slots. All 32 PHB invocations and three patrons are implemented.',
  },
  {
    id: 'wizard',
    name: 'Wizard',
    ruleset: RULESET_2014_5E,
    hitDie: 6,
    savingThrows: ['int', 'wis'],
    subclassLevel: 2,
    spellcasting: { ability: 'int', progression: 'full', preparedStyle: 'prepared' },
    resources: [{ id: 'wizard-arcane-recovery', name: 'Arcane Recovery', recharge: 'long', maxFormula: 'fixed', fixedMax: 1 }],
    features: [
      { id: 'wizard-class-skills', name: 'Skills', level: 1, choiceCount: 2, choicePrompt: 'Choose two Wizard skills' },
      { id: 'wizard-arcane-recovery', name: 'Arcane Recovery', level: 1, choiceCount: 0 },
    ],
    subclasses: [
      implementedSubclass('wizard', 'wizard-abjuration', 'School of Abjuration'),
      implementedSubclass('wizard', 'wizard-conjuration', 'School of Conjuration'),
      implementedSubclass('wizard', 'wizard-divination', 'School of Divination'),
      implementedSubclass('wizard', 'wizard-enchantment', 'School of Enchantment'),
      implementedSubclass('wizard', 'wizard-evocation', 'School of Evocation'),
      implementedSubclass('wizard', 'wizard-illusion', 'School of Illusion'),
      implementedSubclass('wizard', 'wizard-necromancy', 'School of Necromancy'),
      implementedSubclass('wizard', 'wizard-transmutation', 'School of Transmutation'),
    ],
    implemented: true,
    notes: '2014 Wizard is automated by the production class engine. All eight PHB schools are implemented. The spellbook is independent of known spells. Arcane Recovery is used after a short rest finishes.',
  },
]

/** 2024 PHB classes will be registered here. Empty in Milestone 2 by design. */
const PHB_2024: ClassDefinition[] = []

const CATALOG: ClassDefinition[] = [...PHB_2014, ...PHB_2024]

export const CLASS_CATALOG_VERSION = 1 as const

export function classCatalog(ruleset: RulesetId): ClassDefinition[] {
  return CATALOG.filter((entry) => entry.ruleset === ruleset)
}

export function classDefinition(classId: string, ruleset: RulesetId): ClassDefinition | null {
  const key = classId.trim().toLowerCase()
  return CATALOG.find((entry) => entry.ruleset === ruleset && entry.id === key) ?? null
}

export function subclassDefinition(
  classId: string,
  subclassId: string | null,
  ruleset: RulesetId,
): SubclassDefinition | null {
  if (!subclassId) return null
  const cls = classDefinition(classId, ruleset)
  return cls?.subclasses.find((row) => row.id === subclassId) ?? null
}

/**
 * Resolve a free-text class name to a catalog id for this ruleset only.
 * Does not fall back to another ruleset’s definitions.
 */
export function classIdFromName(className: string, ruleset: RulesetId): string | null {
  const key = className.trim().toLowerCase()
  if (!key) return null
  return (
    classCatalog(ruleset).find((entry) => key.includes(entry.id) || key === entry.name.toLowerCase())?.id ?? null
  )
}

export function subclassIdFromName(classId: string, subclassName: string, ruleset: RulesetId): string | null {
  const cls = classDefinition(classId, ruleset)
  if (!cls) return null
  const key = subclassName.trim().toLowerCase()
  if (!key) return null
  return cls.subclasses.find((row) => key.includes(row.name.toLowerCase()) || key === row.id)?.id ?? null
}

export function classDefinitionForName(className: string, ruleset: RulesetId): ClassDefinition | null {
  const id = classIdFromName(className, ruleset)
  return id ? classDefinition(id, ruleset) : null
}
