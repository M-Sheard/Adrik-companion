import { describe, expect, it } from 'vitest'
import { RULESET_2014_5E } from '../types.ts'
import { createBlankCharacter } from '../data/defaults.ts'
import { createCharacter, emptyLibrary, parseLibrary } from './characterLibrary.ts'
import { exportLibraryBackup, inspectBackupText } from './backup.ts'
import { parseCharacter, toBackup } from './validate.ts'
import {
  applySheetLayout,
  defaultSheetLayout,
  layoutForNewCharacter,
  moveSheetSection,
  resetCharacterSheetLayout,
  resolveSheetLayout,
  setSheetSectionHidden,
  visibleSheetSections,
  withSheetLayoutDefaults,
} from './sheetLayout.ts'

function blank() {
  return createBlankCharacter({
    name: 'Layout',
    race: 'Human',
    className: 'Fighter',
    subclass: '',
    level: 1,
    ruleset: RULESET_2014_5E,
    classId: 'fighter',
  })
}

describe('character sheet layout', () => {
  it('uses the default order when a character has no saved layout', () => {
    const layout = resolveSheetLayout(undefined)
    expect(layout.order[0]).toBe('identity')
    expect(layout.order).toContain('companions')
    expect(layout.hidden).toEqual([])
    expect(visibleSheetSections(layout)).toEqual(layout.order)
  })

  it('reorders and hides sections without changing character statistics', () => {
    const sheet = blank()
    const moved = moveSheetSection(defaultSheetLayout(), 'notes', -1)
    const hidden = setSheetSectionHidden(moved, 'currency', true)
    const next = applySheetLayout(sheet, hidden)
    expect(next.maxHp).toBe(sheet.maxHp)
    expect(next.ac).toBe(sheet.ac)
    expect(next.abilities).toEqual(sheet.abilities)
    expect(next.sheetLayout?.order.indexOf('notes')).toBeLessThan(next.sheetLayout!.order.indexOf('backstory'))
    expect(visibleSheetSections(next.sheetLayout!)).not.toContain('currency')
    expect(next.sheetLayout?.hidden).toContain('currency')
  })

  it('keeps a character layout through backup parse and gives older backups the default layout', () => {
    const sheet = applySheetLayout(
      blank(),
      setSheetSectionHidden(moveSheetSection(defaultSheetLayout(), 'companions', -1), 'notes', true),
    )
    const backup = toBackup(sheet, '2026-12-19T00:00:00.000Z', RULESET_2014_5E)
    const errors: string[] = []
    const parsed = parseCharacter(JSON.parse(JSON.stringify(backup.character)) as unknown, errors)
    expect(errors).toEqual([])
    expect(parsed?.sheetLayout?.hidden).toContain('notes')
    expect(parsed?.sheetLayout?.order[0]).toBe('companions')

    const older = { ...backup.character } as Record<string, unknown>
    delete older.sheetLayout
    const olderErrors: string[] = []
    const restored = parseCharacter(older, olderErrors)
    expect(olderErrors).toEqual([])
    expect(restored?.sheetLayout).toBeUndefined()
    expect(resolveSheetLayout(restored?.sheetLayout).order).toEqual(defaultSheetLayout().order)
  })

  it('copies global defaults only onto newly created characters', () => {
    const defaults = setSheetSectionHidden(moveSheetSection(defaultSheetLayout(), 'equipment', -1), 'skills', true)
    let library = withSheetLayoutDefaults(emptyLibrary(), defaults)
    const first = createCharacter(library, {
      name: 'Existing',
      race: 'Human',
      className: 'Fighter',
      subclass: '',
      level: 1,
      ruleset: RULESET_2014_5E,
      classId: 'fighter',
    })
    expect(first.ok).toBe(true)
    if (!first.ok) return
    library = first.library
    const existingId = library.activeCharacterId
    const existingLayout = library.characters.find((row) => row.id === existingId)?.state.sheetLayout
    expect(existingLayout?.hidden).toContain('skills')

    library = withSheetLayoutDefaults(library, setSheetSectionHidden(defaultSheetLayout(), 'notes', true))
    const unchanged = library.characters.find((row) => row.id === existingId)?.state.sheetLayout
    expect(unchanged?.hidden).toContain('skills')
    expect(unchanged?.hidden).not.toContain('notes')

    const second = createCharacter(library, {
      name: 'Newer',
      race: 'Human',
      className: 'Fighter',
      subclass: '',
      level: 1,
      ruleset: RULESET_2014_5E,
      classId: 'fighter',
    })
    expect(second.ok).toBe(true)
    if (!second.ok) return
    const newer = second.library.characters.find((row) => row.state.identity.name === 'Newer')
    expect(newer?.state.sheetLayout?.hidden).toContain('notes')
    expect(layoutForNewCharacter(second.library)?.hidden).toContain('notes')
  })

  it('preserves global defaults in a library backup and ignores them on older library files', () => {
    const library = withSheetLayoutDefaults(
      emptyLibrary(),
      setSheetSectionHidden(defaultSheetLayout(), 'personality', true),
    )
    const created = createCharacter(library, {
      name: 'Backup',
      race: 'Human',
      className: 'Fighter',
      subclass: '',
      level: 1,
      ruleset: RULESET_2014_5E,
      classId: 'fighter',
    })
    expect(created.ok).toBe(true)
    if (!created.ok) return
    const text = exportLibraryBackup(created.library, '2026-12-19T00:00:00.000Z')
    const inspected = inspectBackupText(text)
    expect(inspected.kind).toBe('library')
    if (inspected.kind !== 'library') return
    expect(inspected.backup.characters[0]?.state.sheetLayout?.hidden).toContain('personality')

    const parsedErrors: string[] = []
    const raw = JSON.parse(text) as Record<string, unknown>
    const parsed = parseLibrary(raw, parsedErrors)
    expect(parsedErrors).toEqual([])
    expect(parsed?.sheetLayoutDefaults?.hidden).toContain('personality')

    delete raw.sheetLayoutDefaults
    const olderErrors: string[] = []
    const older = parseLibrary(raw, olderErrors)
    expect(olderErrors).toEqual([])
    expect(older?.sheetLayoutDefaults).toBeUndefined()
  })

  it('resets only the current character layout', () => {
    const sheet = applySheetLayout(blank(), setSheetSectionHidden(defaultSheetLayout(), 'notes', true))
    const reset = resetCharacterSheetLayout(sheet)
    expect(reset.sheetLayout).toBeUndefined()
    expect(reset.identity.name).toBe('Layout')
  })
})
