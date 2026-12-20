/**
 * Tab layout is presentation metadata only.
 * Order and visibility never change statistics or rules.
 */

import {
  LAYOUT_TAB_IDS,
  SHEET_SECTION_IDS,
  type CharacterState,
  type CharacterTabLayouts,
  type LayoutTabId,
  type LocalCharacterLibrary,
  type SheetLayout,
  type SheetSectionId,
  type TabLayout,
} from '../types.ts'

export const SHEET_SECTION_LABELS: Record<SheetSectionId, string> = {
  identity: 'Identity',
  companions: 'Companions',
  abilities: 'Ability scores',
  saves: 'Saving throws',
  skills: 'Skills',
  progression: 'Progression',
  currency: 'Currency',
  resources: 'Custom resources',
  equipment: 'Equipment',
  personality: 'Personality',
  backstory: 'Backstory',
  notes: 'Notes',
}

export const LAYOUT_TAB_LABELS: Record<LayoutTabId, string> = {
  combat: 'Combat',
  spells: 'Spells',
  features: 'Features',
  journal: 'Journal',
  character: 'Character',
}

export const TAB_SECTION_IDS: Record<LayoutTabId, readonly string[]> = {
  combat: [
    'vitals',
    'deathSaves',
    'pactMagic',
    'spellSlots',
    'abilities',
    'saves',
    'combatStats',
    'classResources',
    'concentration',
    'attacks',
    'spellShortcuts',
    'turn',
    'conditions',
    'effects',
    'exhaustion',
    'dice',
  ],
  spells: [
    'castingSummary',
    'spellSlots',
    'spellbook',
    'foundSpells',
    'preparedSpells',
    'knownSpells',
    'bookOfShadows',
    'magicalSecrets',
    'alwaysPrepared',
    'cantrips',
    'catalogue',
    'historicalNotes',
  ],
  features: [
    'classControls',
    'classResources',
    'channelDivinity',
    'scaling',
    'combatSuperiority',
    'classFeatures',
    'choices',
    'rest',
    'arcaneRecovery',
    'companions',
    'companionTracker',
  ],
  journal: ['story', 'sessions'],
  character: SHEET_SECTION_IDS,
}

/** Sections that already started collapsed keep that default. Other sections start open. */
export const TAB_SECTION_DEFAULT_OPEN: Record<LayoutTabId, Record<string, boolean>> = {
  combat: {
    turn: false,
    conditions: false,
    effects: false,
    exhaustion: false,
    dice: false,
  },
  spells: {},
  features: {},
  journal: {},
  character: {
    saves: false,
    skills: false,
    progression: false,
    currency: false,
    resources: false,
    personality: false,
    backstory: false,
    notes: false,
  },
}

export const TAB_SECTION_LABELS: Record<LayoutTabId, Record<string, string>> = {
  combat: {
    vitals: 'Hit points and combat stats',
    deathSaves: 'Death saves',
    pactMagic: 'Pact Magic',
    spellSlots: 'Spell slots',
    abilities: 'Ability scores',
    saves: 'Saving throws',
    combatStats: 'Proficiency and passive scores',
    classResources: 'Class resources',
    concentration: 'Concentration and effects',
    attacks: 'Attacks and armour',
    spellShortcuts: 'Spell shortcuts',
    turn: 'This turn',
    conditions: 'Conditions',
    effects: 'Temporary effects',
    exhaustion: 'Exhaustion',
    dice: 'Dice and checks',
  },
  spells: {
    castingSummary: 'Spellcasting summary',
    spellSlots: 'Spell slots',
    spellbook: 'Spellbook',
    foundSpells: 'Found, not yet copied',
    preparedSpells: 'Prepared spells',
    knownSpells: 'Known spells',
    bookOfShadows: 'Book of Shadows rituals',
    alwaysPrepared: 'Always prepared',
    cantrips: 'Known cantrips',
    catalogue: 'Spell catalogue',
    magicalSecrets: 'Magical Secrets catalogue',
    historicalNotes: 'Historical notes',
  },
  features: {
    classControls: 'Class controls',
    classResources: 'Class resources',
    channelDivinity: 'Channel Divinity',
    scaling: 'Scaling features',
    combatSuperiority: 'Combat Superiority',
    classFeatures: 'Class features',
    choices: 'Choices',
    rest: 'Rest',
    arcaneRecovery: 'Arcane Recovery',
    companions: 'Companions',
    companionTracker: 'Companion tracker',
  },
  journal: {
    story: 'Story so far',
    sessions: 'Sessions',
  },
  character: SHEET_SECTION_LABELS,
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function defaultTabLayout(tab: LayoutTabId): TabLayout {
  return { order: [...TAB_SECTION_IDS[tab]], hidden: [] }
}

export function resolveTabLayout(tab: LayoutTabId, layout: TabLayout | SheetLayout | undefined | null): TabLayout {
  const ids = TAB_SECTION_IDS[tab]
  const known = new Set(ids)
  const fallback = defaultTabLayout(tab)
  if (!layout) return fallback
  const seen = new Set<string>()
  const order: string[] = []
  for (const id of layout.order ?? []) {
    if (!known.has(id) || seen.has(id)) continue
    seen.add(id)
    order.push(id)
  }
  for (const id of ids) {
    if (!seen.has(id)) order.push(id)
  }
  const hidden = [...new Set((layout.hidden ?? []).filter((id) => known.has(id)))]
  return { order, hidden }
}

export function parseTabLayout(tab: LayoutTabId, raw: unknown): TabLayout | undefined {
  if (!isRecord(raw)) return undefined
  return resolveTabLayout(tab, {
    order: Array.isArray(raw.order) ? raw.order.filter((id): id is string => typeof id === 'string') : [],
    hidden: Array.isArray(raw.hidden) ? raw.hidden.filter((id): id is string => typeof id === 'string') : [],
  })
}

export function parseTabLayouts(raw: unknown): CharacterTabLayouts | undefined {
  if (!isRecord(raw)) return undefined
  const layouts: CharacterTabLayouts = {}
  for (const tab of LAYOUT_TAB_IDS) {
    const parsed = parseTabLayout(tab, raw[tab])
    if (parsed) layouts[tab] = parsed
  }
  return Object.keys(layouts).length ? layouts : undefined
}

export function defaultSheetLayout(): SheetLayout {
  return { order: [...SHEET_SECTION_IDS], hidden: [] }
}

export function resolveSheetLayout(layout: SheetLayout | TabLayout | undefined | null): SheetLayout {
  const resolved = resolveTabLayout('character', layout)
  return {
    order: resolved.order as SheetSectionId[],
    hidden: resolved.hidden as SheetSectionId[],
  }
}

export function moveTabSection(tab: LayoutTabId, layout: TabLayout, id: string, direction: -1 | 1): TabLayout {
  const resolved = resolveTabLayout(tab, layout)
  const index = resolved.order.indexOf(id)
  const nextIndex = index + direction
  if (index < 0 || nextIndex < 0 || nextIndex >= resolved.order.length) return resolved
  const order = [...resolved.order]
  const [moved] = order.splice(index, 1)
  order.splice(nextIndex, 0, moved!)
  return { ...resolved, order }
}

export function setTabSectionHidden(tab: LayoutTabId, layout: TabLayout, id: string, hidden: boolean): TabLayout {
  const resolved = resolveTabLayout(tab, layout)
  const next = new Set(resolved.hidden)
  if (hidden) next.add(id)
  else next.delete(id)
  return { ...resolved, hidden: [...next] }
}

export function moveSheetSection(layout: SheetLayout, id: SheetSectionId, direction: -1 | 1): SheetLayout {
  return resolveSheetLayout(moveTabSection('character', layout, id, direction))
}

export function setSheetSectionHidden(layout: SheetLayout, id: SheetSectionId, hidden: boolean): SheetLayout {
  return resolveSheetLayout(setTabSectionHidden('character', layout, id, hidden))
}

export function characterTabLayouts(state: CharacterState): CharacterTabLayouts {
  const layouts: CharacterTabLayouts = { ...(state.tabLayouts ?? {}) }
  if (!layouts.character && state.sheetLayout) layouts.character = resolveSheetLayout(state.sheetLayout)
  return layouts
}

export function resolveCharacterTabLayout(state: CharacterState, tab: LayoutTabId): TabLayout {
  return resolveTabLayout(tab, characterTabLayouts(state)[tab])
}

export function applyTabLayout(state: CharacterState, tab: LayoutTabId, layout: TabLayout): CharacterState {
  const resolved = resolveTabLayout(tab, layout)
  const tabLayouts = { ...characterTabLayouts(state), [tab]: resolved }
  const next: CharacterState = { ...state, tabLayouts }
  if (tab === 'character') next.sheetLayout = resolveSheetLayout(resolved)
  else if (tabLayouts.character) next.sheetLayout = resolveSheetLayout(tabLayouts.character)
  return next
}

export function applySheetLayout(state: CharacterState, layout: SheetLayout): CharacterState {
  return applyTabLayout(state, 'character', layout)
}

export function resetCharacterTabLayout(state: CharacterState, tab: LayoutTabId): CharacterState {
  const tabLayouts = { ...characterTabLayouts(state) }
  delete tabLayouts[tab]
  const next: CharacterState = { ...state }
  if (Object.keys(tabLayouts).length) next.tabLayouts = tabLayouts
  else delete next.tabLayouts
  if (tab === 'character') delete next.sheetLayout
  else if (tabLayouts.character) next.sheetLayout = resolveSheetLayout(tabLayouts.character)
  return next
}

export function resetCharacterSheetLayout(state: CharacterState): CharacterState {
  return resetCharacterTabLayout(state, 'character')
}

export function libraryTabDefaults(library: LocalCharacterLibrary): CharacterTabLayouts {
  const defaults: CharacterTabLayouts = { ...(library.tabLayoutDefaults ?? {}) }
  if (!defaults.character && library.sheetLayoutDefaults) {
    defaults.character = resolveSheetLayout(library.sheetLayoutDefaults)
  }
  return defaults
}

export function layoutForNewCharacter(library: LocalCharacterLibrary): SheetLayout | undefined {
  const character = libraryTabDefaults(library).character
  if (!character) return undefined
  return resolveSheetLayout(character)
}

export function layoutsForNewCharacter(library: LocalCharacterLibrary): CharacterTabLayouts | undefined {
  const defaults = libraryTabDefaults(library)
  return Object.keys(defaults).length ? defaults : undefined
}

export function withSheetLayoutDefaults(
  library: LocalCharacterLibrary,
  layout: SheetLayout | undefined,
): LocalCharacterLibrary {
  return withTabLayoutDefault(library, 'character', layout)
}

export function withTabLayoutDefault(
  library: LocalCharacterLibrary,
  tab: LayoutTabId,
  layout: TabLayout | undefined,
): LocalCharacterLibrary {
  const defaults = { ...libraryTabDefaults(library) }
  if (!layout) delete defaults[tab]
  else defaults[tab] = resolveTabLayout(tab, layout)
  const next: LocalCharacterLibrary = { ...library }
  if (Object.keys(defaults).length) next.tabLayoutDefaults = defaults
  else delete next.tabLayoutDefaults
  if (defaults.character) next.sheetLayoutDefaults = resolveSheetLayout(defaults.character)
  else delete next.sheetLayoutDefaults
  return next
}

export function resetTabLayoutDefaults(library: LocalCharacterLibrary, tab?: LayoutTabId): LocalCharacterLibrary {
  if (!tab) {
    const next = { ...library }
    delete next.tabLayoutDefaults
    delete next.sheetLayoutDefaults
    return next
  }
  return withTabLayoutDefault(library, tab, undefined)
}

export function withLayoutCustomisation(library: LocalCharacterLibrary, enabled: boolean): LocalCharacterLibrary {
  return { ...library, layoutCustomisationEnabled: enabled }
}

export function layoutCustomisationEnabled(library: LocalCharacterLibrary): boolean {
  return library.layoutCustomisationEnabled === true
}

/** Gameplay tabs never host layout controls. The editor is available only from Game Settings. */
export function layoutEditorVisible(enabled: boolean): boolean {
  return enabled
}

export function visibleTabSections(tab: LayoutTabId, layout: TabLayout): string[] {
  const resolved = resolveTabLayout(tab, layout)
  return resolved.order.filter((id) => !resolved.hidden.includes(id))
}

export function visibleSheetSections(layout: SheetLayout): SheetSectionId[] {
  return visibleTabSections('character', layout) as SheetSectionId[]
}

export function tabSectionBox(state: CharacterState, tab: LayoutTabId, id: string) {
  const layout = resolveCharacterTabLayout(state, tab)
  return {
    hidden: layout.hidden.includes(id),
    style: { order: layout.order.indexOf(id) },
  }
}

export function sectionDefaultOpen(tab: LayoutTabId, id: string): boolean {
  return TAB_SECTION_DEFAULT_OPEN[tab][id] ?? true
}

export function sectionIsOpen(state: CharacterState, tab: LayoutTabId, id: string): boolean {
  const saved = state.sectionOpen?.[tab]?.[id]
  return typeof saved === 'boolean' ? saved : sectionDefaultOpen(tab, id)
}

export function setSectionOpen(state: CharacterState, tab: LayoutTabId, id: string, open: boolean): CharacterState {
  if (!TAB_SECTION_IDS[tab].includes(id)) return state
  const currentTab = { ...(state.sectionOpen?.[tab] ?? {}) }
  currentTab[id] = open
  return {
    ...state,
    sectionOpen: {
      ...(state.sectionOpen ?? {}),
      [tab]: currentTab,
    },
  }
}

export function parseSectionOpen(raw: unknown): CharacterState['sectionOpen'] {
  if (!isRecord(raw)) return undefined
  const parsed: NonNullable<CharacterState['sectionOpen']> = {}
  for (const tab of LAYOUT_TAB_IDS) {
    const value = raw[tab]
    if (!isRecord(value)) continue
    const sections: Record<string, boolean> = {}
    for (const id of TAB_SECTION_IDS[tab]) {
      if (typeof value[id] === 'boolean') sections[id] = value[id]
    }
    if (Object.keys(sections).length) parsed[tab] = sections
  }
  return Object.keys(parsed).length ? parsed : undefined
}
