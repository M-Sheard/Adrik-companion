import srdBard from './srdBardSpells.json'
import srdCleric from './srdClericSpells.json'
import srdDruid from './srdDruidSpells.json'
import srdGrant from './srdGrantSpells.json'
import srdPaladin from './srdPaladinSpells.json'
import srdRanger from './srdRangerSpells.json'
import srdSorcerer from './srdSorcererSpells.json'
import srdWarlock from './srdWarlockSpells.json'
import srdWizard from './srdWizardSpells.json'
import phb2014NonSrd from './phb2014NonSrdSpells.json'
import phb2014SpellNames from './phb2014SpellNames.json'
import type { CharacterState, LibrarySpell } from '../types.ts'

export const SRD_CLERIC_SPELLS = srdCleric as LibrarySpell[]
export const SRD_PALADIN_SPELLS = srdPaladin as LibrarySpell[]
export const SRD_DRUID_SPELLS = srdDruid as LibrarySpell[]
export const SRD_RANGER_SPELLS = srdRanger as LibrarySpell[]
export const SRD_BARD_SPELLS = srdBard as LibrarySpell[]
export const SRD_WIZARD_SPELLS = srdWizard as LibrarySpell[]
export const SRD_SORCERER_SPELLS = srdSorcerer as LibrarySpell[]
export const SRD_WARLOCK_SPELLS = srdWarlock as LibrarySpell[]
export const SRD_GRANT_SPELLS = srdGrant as LibrarySpell[]
export const PHB_2014_NON_SRD_SPELLS = phb2014NonSrd as LibrarySpell[]
export const PHB_2014_SPELL_NAMES = phb2014SpellNames as string[]

/** All bundled SRD datasets, including subclass/grant lookup records. */
export const SRD_ALL_SPELLS: LibrarySpell[] = [
  ...SRD_BARD_SPELLS, ...SRD_CLERIC_SPELLS, ...SRD_DRUID_SPELLS,
  ...SRD_GRANT_SPELLS, ...SRD_PALADIN_SPELLS, ...SRD_RANGER_SPELLS,
  ...SRD_SORCERER_SPELLS, ...SRD_WARLOCK_SPELLS, ...SRD_WIZARD_SPELLS,
]

export const LIGHT_DOMAIN_UNLOCKS: { id: string; minLevel: number }[] = [
  { id: 'burning-hands', minLevel: 1 },
  { id: 'faerie-fire', minLevel: 1 },
  { id: 'flaming-sphere', minLevel: 3 },
  { id: 'scorching-ray', minLevel: 3 },
  { id: 'daylight', minLevel: 5 },
  { id: 'fireball', minLevel: 5 },
  { id: 'guardian-of-faith', minLevel: 7 },
  { id: 'wall-of-fire', minLevel: 7 },
  { id: 'flame-strike', minLevel: 9 },
  { id: 'scrying', minLevel: 9 },
]

const LISTS: Record<string, LibrarySpell[]> = {
  cleric: [...SRD_CLERIC_SPELLS, ...PHB_2014_NON_SRD_SPELLS.filter((s) => s.classLists?.includes('cleric'))],
  paladin: [...SRD_PALADIN_SPELLS, ...PHB_2014_NON_SRD_SPELLS.filter((s) => s.classLists?.includes('paladin'))],
  druid: [...SRD_DRUID_SPELLS, ...PHB_2014_NON_SRD_SPELLS.filter((s) => s.classLists?.includes('druid'))],
  ranger: [...SRD_RANGER_SPELLS, ...PHB_2014_NON_SRD_SPELLS.filter((s) => s.classLists?.includes('ranger'))],
  bard: [...SRD_BARD_SPELLS, ...SRD_GRANT_SPELLS.filter((s) => s.id === 'dissonant-whispers' || s.id === 'phantasmal-force'), ...PHB_2014_NON_SRD_SPELLS.filter((s) => s.classLists?.includes('bard'))],
  wizard: [...SRD_WIZARD_SPELLS, ...SRD_GRANT_SPELLS.filter((s) => s.id === 'phantasmal-force'), ...PHB_2014_NON_SRD_SPELLS.filter((s) => s.classLists?.includes('wizard'))],
  sorcerer: [...SRD_SORCERER_SPELLS, ...SRD_GRANT_SPELLS.filter((s) => s.id === 'phantasmal-force'), ...PHB_2014_NON_SRD_SPELLS.filter((s) => s.classLists?.includes('sorcerer'))],
  warlock: [...SRD_WARLOCK_SPELLS, ...PHB_2014_NON_SRD_SPELLS.filter((s) => s.classLists?.includes('warlock'))],
}

const byId = new Map<string, LibrarySpell>()
for (const spell of [
  ...SRD_CLERIC_SPELLS,
  ...SRD_PALADIN_SPELLS,
  ...SRD_DRUID_SPELLS,
  ...SRD_RANGER_SPELLS,
  ...SRD_BARD_SPELLS,
  ...SRD_WIZARD_SPELLS,
  ...SRD_SORCERER_SPELLS,
  ...SRD_WARLOCK_SPELLS,
  ...SRD_GRANT_SPELLS,
  ...PHB_2014_NON_SRD_SPELLS,
]) {
  if (!byId.has(spell.id)) byId.set(spell.id, spell)
}

export function classListIds(): string[] {
  return Object.keys(LISTS)
}

export function allClassListSpells(): LibrarySpell[] {
  const seen = new Set<string>()
  const out: LibrarySpell[] = []
  for (const list of Object.values(LISTS)) {
    for (const spell of list) {
      if (seen.has(spell.id)) continue
      seen.add(spell.id)
      out.push(spell)
    }
  }
  return out
}

export function isSpellOnAnyClassList(spellId: string): boolean {
  return Object.values(LISTS).some((list) => list.some((spell) => spell.id === spellId))
}

export function spellsOnList(listId: string): LibrarySpell[] {
  return LISTS[listId] ?? []
}

export function isSpellOnList(listId: string, spellId: string): boolean {
  return spellsOnList(listId).some((spell) => spell.id === spellId)
}

export function isCustomSpellId(state: CharacterState, spellId: string): boolean {
  return (state.customLibrarySpells ?? []).some((spell) => spell.id === spellId)
}

export function librarySpellById(id: string, extras: LibrarySpell[] = []): LibrarySpell | undefined {
  return byId.get(id) ?? extras.find((spell) => spell.id === id)
}

/**
 * Spells the character may pick from: the engine class list plus custom spells.
 * `listId` null/undefined is custom spells only — never the Cleric SRD dump.
 */
export function allLibrarySpells(state: CharacterState, listId?: string | null): LibrarySpell[] {
  const extras = state.customLibrarySpells ?? []
  const base = listId ? spellsOnList(listId) : []
  const seen = new Set(base.map((spell) => spell.id))
  return [...base, ...extras.filter((spell) => !seen.has(spell.id))]
}

export function resolveSpell(state: CharacterState, id: string): LibrarySpell | undefined {
  return librarySpellById(id, state.customLibrarySpells)
}

export function domainSpellIdsForLevel(level: number): string[] {
  return LIGHT_DOMAIN_UNLOCKS.filter((row) => level >= row.minLevel).map((row) => row.id)
}

export function isDomainSpellId(id: string): boolean {
  return LIGHT_DOMAIN_UNLOCKS.some((row) => row.id === id)
}

export function isDomainUnlocked(id: string, level: number): boolean {
  const row = LIGHT_DOMAIN_UNLOCKS.find((item) => item.id === id)
  return Boolean(row && level >= row.minLevel)
}

export function matchLibraryIdByName(name: string): string | undefined {
  const needle = name.trim().toLowerCase()
  return [...byId.values()].find((spell) => spell.name.toLowerCase() === needle)?.id
}

export function emptyLibrarySpell(partial: Partial<LibrarySpell> & Pick<LibrarySpell, 'id' | 'name'>): LibrarySpell {
  return {
    level: 1,
    isSrd: false,
    school: '',
    castingTime: '',
    range: '',
    components: [],
    material: '',
    duration: '',
    concentration: false,
    ritual: false,
    description: '',
    higherLevel: '',
    damageType: '',
    attackType: '',
    savingThrow: '',
    saveEffect: '',
    area: '',
    healAtSlot: {},
    damageAtSlot: {},
    damageAtCharacterLevel: {},
    ...partial,
  }
}

export const SRD_ATTRIBUTION =
  'Spell text from the 2014 D&D 5e System Reference Document (CC-BY-4.0), via the 5e-bits SRD dataset.'
