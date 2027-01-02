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

/**
 * SRD 5.1 prints shorter names for these spells. The 2014 PHB names are the
 * player-facing names. The SRD id stays canonical so existing saves and class
 * features keep resolving. The PHB id is an alias for records saved while both
 * catalogue entries were offered.
 */
const PHB_NAME_BY_SRD_ID: Record<string, string> = {
  'acid-arrow': "Melf's Acid Arrow",
  'arcane-hand': "Bigby's Hand",
  'arcane-sword': "Mordenkainen's Sword",
  'arcanists-magic-aura': "Nystul's Magic Aura",
  'black-tentacles': "Evard's Black Tentacles",
  'faithful-hound': "Mordenkainen's Faithful Hound",
  'floating-disk': "Tenser's Floating Disk",
  'freezing-sphere': "Otiluke's Freezing Sphere",
  'hideous-laughter': "Tasha's Hideous Laughter",
  'instant-summons': "Drawmij's Instant Summons",
  'irresistible-dance': "Otto's Irresistible Dance",
  'magnificent-mansion': "Mordenkainen's Magnificent Mansion",
  'private-sanctum': "Mordenkainen's Private Sanctum",
  'resilient-sphere': "Otiluke's Resilient Sphere",
  'secret-chest': "Leomund's Secret Chest",
  'telepathic-bond': "Rary's Telepathic Bond",
  'tiny-hut': "Leomund's Tiny Hut",
}

const SRD_ID_BY_PHB_ALIAS: Record<string, string> = {
  'melfs-acid-arrow': 'acid-arrow',
  'bigbys-hand': 'arcane-hand',
  'mordenkainens-sword': 'arcane-sword',
  'nystuls-magic-aura': 'arcanists-magic-aura',
  'evards-black-tentacles': 'black-tentacles',
  'mordenkainens-faithful-hound': 'faithful-hound',
  'tensers-floating-disk': 'floating-disk',
  'otilukes-freezing-sphere': 'freezing-sphere',
  'tashas-hideous-laughter': 'hideous-laughter',
  'drawmijs-instant-summons': 'instant-summons',
  'ottos-irresistible-dance': 'irresistible-dance',
  'mordenkainens-magnificent-mansion': 'magnificent-mansion',
  'mordenkainens-private-sanctum': 'private-sanctum',
  'otilukes-resilient-sphere': 'resilient-sphere',
  'leomunds-secret-chest': 'secret-chest',
  'rarys-telepathic-bond': 'telepathic-bond',
  'leomunds-tiny-hut': 'tiny-hut',
}

const SRD_SHORT_NAME_BY_ID: Record<string, string> = {
  'acid-arrow': 'Acid Arrow',
  'arcane-hand': 'Arcane Hand',
  'arcane-sword': 'Arcane Sword',
  'arcanists-magic-aura': "Arcanist's Magic Aura",
  'black-tentacles': 'Black Tentacles',
  'faithful-hound': 'Faithful Hound',
  'floating-disk': 'Floating Disk',
  'freezing-sphere': 'Freezing Sphere',
  'hideous-laughter': 'Hideous Laughter',
  'instant-summons': 'Instant Summons',
  'irresistible-dance': 'Irresistible Dance',
  'magnificent-mansion': 'Magnificent Mansion',
  'private-sanctum': 'Private Sanctum',
  'resilient-sphere': 'Resilient Sphere',
  'secret-chest': 'Secret Chest',
  'telepathic-bond': 'Telepathic Bond',
  'tiny-hut': 'Tiny Hut',
}

export function canonicalSpellId(id: string): string {
  return SRD_ID_BY_PHB_ALIAS[id] ?? id
}

export function canonicalSpellIds(ids: readonly string[] | undefined): string[] {
  const seen = new Set<string>()
  const out: string[] = []
  for (const id of ids ?? []) {
    const canonical = canonicalSpellId(id)
    if (seen.has(canonical)) continue
    seen.add(canonical)
    out.push(canonical)
  }
  return out
}

export function spellIdListIncludes(ids: readonly string[] | undefined, spellId: string): boolean {
  const canonical = canonicalSpellId(spellId)
  return (ids ?? []).some((id) => canonicalSpellId(id) === canonical)
}

function withPlayerFacingName(spell: LibrarySpell): LibrarySpell {
  const name = PHB_NAME_BY_SRD_ID[spell.id]
  return name && spell.name !== name ? { ...spell, name } : spell
}

function isPhbAliasId(id: string): boolean {
  return id in SRD_ID_BY_PHB_ALIAS
}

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

function classList(spells: LibrarySpell[]): LibrarySpell[] {
  const seen = new Set<string>()
  const out: LibrarySpell[] = []
  for (const spell of spells) {
    if (isPhbAliasId(spell.id) || seen.has(spell.id)) continue
    seen.add(spell.id)
    out.push(withPlayerFacingName(spell))
  }
  return out
}

const LISTS: Record<string, LibrarySpell[]> = {
  cleric: classList([...SRD_CLERIC_SPELLS, ...PHB_2014_NON_SRD_SPELLS.filter((s) => s.classLists?.includes('cleric'))]),
  paladin: classList([...SRD_PALADIN_SPELLS, ...PHB_2014_NON_SRD_SPELLS.filter((s) => s.classLists?.includes('paladin'))]),
  druid: classList([...SRD_DRUID_SPELLS, ...PHB_2014_NON_SRD_SPELLS.filter((s) => s.classLists?.includes('druid'))]),
  ranger: classList([...SRD_RANGER_SPELLS, ...PHB_2014_NON_SRD_SPELLS.filter((s) => s.classLists?.includes('ranger'))]),
  bard: classList([...SRD_BARD_SPELLS, ...SRD_GRANT_SPELLS.filter((s) => s.id === 'dissonant-whispers' || s.id === 'phantasmal-force'), ...PHB_2014_NON_SRD_SPELLS.filter((s) => s.classLists?.includes('bard'))]),
  wizard: classList([...SRD_WIZARD_SPELLS, ...SRD_GRANT_SPELLS.filter((s) => s.id === 'phantasmal-force'), ...PHB_2014_NON_SRD_SPELLS.filter((s) => s.classLists?.includes('wizard'))]),
  sorcerer: classList([...SRD_SORCERER_SPELLS, ...SRD_GRANT_SPELLS.filter((s) => s.id === 'phantasmal-force'), ...PHB_2014_NON_SRD_SPELLS.filter((s) => s.classLists?.includes('sorcerer'))]),
  warlock: classList([...SRD_WARLOCK_SPELLS, ...PHB_2014_NON_SRD_SPELLS.filter((s) => s.classLists?.includes('warlock'))]),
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
  if (!byId.has(spell.id)) byId.set(spell.id, withPlayerFacingName(spell))
}
for (const [aliasId, canonicalId] of Object.entries(SRD_ID_BY_PHB_ALIAS)) {
  const canonical = byId.get(canonicalId)
  if (canonical) byId.set(aliasId, canonical)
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
  const canonical = canonicalSpellId(spellId)
  return Object.values(LISTS).some((list) => list.some((spell) => spell.id === canonical))
}

export function spellsOnList(listId: string): LibrarySpell[] {
  return LISTS[listId] ?? []
}

export function isSpellOnList(listId: string, spellId: string): boolean {
  const canonical = canonicalSpellId(spellId)
  return spellsOnList(listId).some((spell) => spell.id === canonical)
}

export function isCustomSpellId(state: CharacterState, spellId: string): boolean {
  return (state.customLibrarySpells ?? []).some((spell) => spell.id === spellId)
}

export function librarySpellById(id: string, extras: LibrarySpell[] = []): LibrarySpell | undefined {
  const canonical = canonicalSpellId(id)
  return byId.get(canonical) ?? extras.find((spell) => spell.id === id || spell.id === canonical)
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
  const canonical = [...new Set([...byId.values()])].find((spell) => {
    if (spell.name.toLowerCase() === needle) return true
    return SRD_SHORT_NAME_BY_ID[spell.id]?.toLowerCase() === needle
  })
  return canonical?.id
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
