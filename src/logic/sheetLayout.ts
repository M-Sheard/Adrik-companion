/**
 * Character-sheet layout is presentation metadata only.
 * Order and visibility never change statistics or rules.
 */

import {
  SHEET_SECTION_IDS,
  type CharacterState,
  type LocalCharacterLibrary,
  type SheetLayout,
  type SheetSectionId,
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

export function defaultSheetLayout(): SheetLayout {
  return { order: [...SHEET_SECTION_IDS], hidden: [] }
}

export function resolveSheetLayout(layout: SheetLayout | undefined | null): SheetLayout {
  const fallback = defaultSheetLayout()
  if (!layout) return fallback
  const known = new Set<string>(SHEET_SECTION_IDS)
  const seen = new Set<SheetSectionId>()
  const order: SheetSectionId[] = []
  for (const id of layout.order ?? []) {
    if (!known.has(id) || seen.has(id)) continue
    seen.add(id)
    order.push(id)
  }
  for (const id of SHEET_SECTION_IDS) {
    if (!seen.has(id)) order.push(id)
  }
  const hidden = [...new Set((layout.hidden ?? []).filter((id) => known.has(id)))]
  return { order, hidden }
}

export function moveSheetSection(layout: SheetLayout, id: SheetSectionId, direction: -1 | 1): SheetLayout {
  const resolved = resolveSheetLayout(layout)
  const index = resolved.order.indexOf(id)
  const nextIndex = index + direction
  if (index < 0 || nextIndex < 0 || nextIndex >= resolved.order.length) return resolved
  const order = [...resolved.order]
  const [moved] = order.splice(index, 1)
  order.splice(nextIndex, 0, moved!)
  return { ...resolved, order }
}

export function setSheetSectionHidden(layout: SheetLayout, id: SheetSectionId, hidden: boolean): SheetLayout {
  const resolved = resolveSheetLayout(layout)
  const next = new Set(resolved.hidden)
  if (hidden) next.add(id)
  else next.delete(id)
  return { ...resolved, hidden: [...next] }
}

export function applySheetLayout(state: CharacterState, layout: SheetLayout): CharacterState {
  return { ...state, sheetLayout: resolveSheetLayout(layout) }
}

export function resetCharacterSheetLayout(state: CharacterState): CharacterState {
  const next = { ...state }
  delete next.sheetLayout
  return next
}

export function layoutForNewCharacter(library: LocalCharacterLibrary): SheetLayout | undefined {
  if (!library.sheetLayoutDefaults) return undefined
  return resolveSheetLayout(library.sheetLayoutDefaults)
}

export function withSheetLayoutDefaults(
  library: LocalCharacterLibrary,
  layout: SheetLayout | undefined,
): LocalCharacterLibrary {
  if (!layout) {
    const next = { ...library }
    delete next.sheetLayoutDefaults
    return next
  }
  return { ...library, sheetLayoutDefaults: resolveSheetLayout(layout) }
}

export function visibleSheetSections(layout: SheetLayout): SheetSectionId[] {
  const resolved = resolveSheetLayout(layout)
  return resolved.order.filter((id) => !resolved.hidden.includes(id))
}
