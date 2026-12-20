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
  applyTabLayout,
  defaultTabLayout,
  layoutCustomisationEnabled,
  layoutEditorVisible,
  moveTabSection,
  resetCharacterTabLayout,
  resolveCharacterTabLayout,
  resolveTabLayout,
  setTabSectionHidden,
  visibleTabSections,
  withLayoutCustomisation,
  withTabLayoutDefault,
} from './sheetLayout.ts'
import { LAYOUT_TAB_IDS } from '../types.ts'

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
    delete older.tabLayouts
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
    delete raw.tabLayoutDefaults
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

describe('five-tab layout customisation', () => {
  it('reorders and hides sections on every tab without changing mechanics', () => {
    const sheet = blank()
    for (const tab of LAYOUT_TAB_IDS) {
      const ids = defaultTabLayout(tab).order
      const moved = moveTabSection(tab, defaultTabLayout(tab), ids[ids.length - 1]!, -1)
      const hidden = setTabSectionHidden(tab, moved, ids[0]!, true)
      const next = applyTabLayout(sheet, tab, hidden)
      expect(next.maxHp).toBe(sheet.maxHp)
      expect(next.ac).toBe(sheet.ac)
      expect(next.abilities).toEqual(sheet.abilities)
      expect(next.spellSlots).toEqual(sheet.spellSlots)
      expect(next.customResources).toEqual(sheet.customResources)
      expect(resolveCharacterTabLayout(next, tab).order.at(-2)).toBe(ids[ids.length - 1])
      expect(visibleTabSections(tab, resolveCharacterTabLayout(next, tab))).not.toContain(ids[0])
    }
  })

  it('keeps each tab layout independent', () => {
    const combat = applyTabLayout(
      blank(),
      'combat',
      setTabSectionHidden('combat', moveTabSection('combat', defaultTabLayout('combat'), 'dice', -1), 'exhaustion', true),
    )
    const both = applyTabLayout(
      combat,
      'journal',
      setTabSectionHidden('journal', defaultTabLayout('journal'), 'story', true),
    )
    expect(resolveCharacterTabLayout(both, 'combat').hidden).toContain('exhaustion')
    expect(resolveCharacterTabLayout(both, 'journal').hidden).toContain('story')
    expect(resolveCharacterTabLayout(both, 'spells')).toEqual(defaultTabLayout('spells'))
    expect(resolveCharacterTabLayout(both, 'features')).toEqual(defaultTabLayout('features'))
    expect(resolveCharacterTabLayout(both, 'character')).toEqual(defaultTabLayout('character'))
  })

  it('keeps per-character layouts after backup parse', () => {
    let first = applyTabLayout(blank(), 'combat', setTabSectionHidden('combat', defaultTabLayout('combat'), 'dice', true))
    first = applyTabLayout(first, 'spells', moveTabSection('spells', defaultTabLayout('spells'), 'catalogue', -1))
    const libraryResult = createCharacter(emptyLibrary(), {
      name: 'Second',
      race: 'Human',
      className: 'Fighter',
      subclass: '',
      level: 1,
      ruleset: RULESET_2014_5E,
      classId: 'fighter',
    })
    expect(libraryResult.ok).toBe(true)
    if (!libraryResult.ok) return
    const backup = toBackup(first, '2026-12-20T00:00:00.000Z', RULESET_2014_5E)
    const errors: string[] = []
    const parsed = parseCharacter(JSON.parse(JSON.stringify(backup.character)) as unknown, errors)
    expect(errors).toEqual([])
    expect(parsed?.tabLayouts?.combat?.hidden).toContain('dice')
    expect(parsed?.tabLayouts?.spells?.order.indexOf('catalogue')).toBeLessThan(
      parsed?.tabLayouts?.spells?.order.indexOf('cantrips') ?? 0,
    )
    const second = libraryResult.library.characters.find((row) => row.state.identity.name === 'Second')
    expect(second?.state.tabLayouts).toBeUndefined()
    expect(resolveTabLayout('combat', second?.state.tabLayouts?.combat).hidden).toEqual([])
  })

  it('copies global per-tab defaults only onto newly created characters', () => {
    let library = withTabLayoutDefault(
      emptyLibrary(),
      'features',
      setTabSectionHidden('features', defaultTabLayout('features'), 'rest', true),
    )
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
    expect(library.characters.find((row) => row.id === existingId)?.state.tabLayouts?.features?.hidden).toContain('rest')

    library = withTabLayoutDefault(
      library,
      'journal',
      setTabSectionHidden('journal', defaultTabLayout('journal'), 'sessions', true),
    )
    const unchanged = library.characters.find((row) => row.id === existingId)?.state.tabLayouts
    expect(unchanged?.features?.hidden).toContain('rest')
    expect(unchanged?.journal?.hidden ?? []).not.toContain('sessions')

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
    expect(newer?.state.tabLayouts?.journal?.hidden).toContain('sessions')
    expect(newer?.state.tabLayouts?.features?.hidden).toContain('rest')
  })

  it('resets one tab without resetting the others', () => {
    let sheet = applyTabLayout(blank(), 'combat', setTabSectionHidden('combat', defaultTabLayout('combat'), 'dice', true))
    sheet = applyTabLayout(sheet, 'journal', setTabSectionHidden('journal', defaultTabLayout('journal'), 'story', true))
    const reset = resetCharacterTabLayout(sheet, 'combat')
    expect(resolveCharacterTabLayout(reset, 'combat').hidden).toEqual([])
    expect(resolveCharacterTabLayout(reset, 'journal').hidden).toContain('story')
  })

  it('keeps the customisation toggle off by default and persists it without clearing layouts', () => {
    const library = emptyLibrary()
    expect(layoutCustomisationEnabled(library)).toBe(false)
    const enabled = withLayoutCustomisation(library, true)
    const text = exportLibraryBackup(enabled, '2026-12-20T00:00:00.000Z')
    const errors: string[] = []
    const parsed = parseLibrary(JSON.parse(text) as unknown, errors)
    expect(errors).toEqual([])
    expect(parsed?.layoutCustomisationEnabled).toBe(true)

    let sheet = applyTabLayout(blank(), 'character', setSheetSectionHidden(defaultSheetLayout(), 'notes', true))
    const created = createCharacter(withLayoutCustomisation(emptyLibrary(), true), {
      name: 'Toggle',
      race: 'Human',
      className: 'Fighter',
      subclass: '',
      level: 1,
      ruleset: RULESET_2014_5E,
      classId: 'fighter',
    })
    expect(created.ok).toBe(true)
    if (!created.ok) return
    const withLayout = {
      ...created.library,
      characters: created.library.characters.map((row) => ({ ...row, state: sheet })),
    }
    const disabled = withLayoutCustomisation(withLayout, false)
    expect(layoutCustomisationEnabled(disabled)).toBe(false)
    expect(disabled.characters[0]?.state.sheetLayout?.hidden).toContain('notes')
    const restarted = parseLibrary(JSON.parse(exportLibraryBackup(disabled, '2026-12-20T00:00:00.000Z')) as unknown, [])
    expect(restarted?.layoutCustomisationEnabled).toBeUndefined()
    expect(layoutCustomisationEnabled(restarted ?? emptyLibrary())).toBe(false)
    expect(restarted?.characters[0]?.state.sheetLayout?.hidden).toContain('notes')
  })

  it('hides layout controls when customisation is disabled', () => {
    expect(layoutEditorVisible(false)).toBe(false)
    expect(layoutEditorVisible(true)).toBe(true)
    expect(layoutCustomisationEnabled(emptyLibrary())).toBe(false)
  })

  it('migrates a Character-only layout into the Character tab', () => {
    const raw = {
      ...blank(),
      sheetLayout: setSheetSectionHidden(moveSheetSection(defaultSheetLayout(), 'notes', -1), 'currency', true),
    }
    const errors: string[] = []
    const parsed = parseCharacter(raw, errors)
    expect(errors).toEqual([])
    expect(parsed?.tabLayouts?.character?.hidden).toContain('currency')
    expect(parsed?.tabLayouts?.character?.order.at(-2)).toBe('notes')
    expect(parsed?.tabLayouts?.combat).toBeUndefined()
    expect(parsed?.maxHp).toBe(blank().maxHp)
  })

  it('restores five-tab layouts and older backups without the new fields', () => {
    const sheet = applyTabLayout(
      blank(),
      'features',
      setTabSectionHidden('features', defaultTabLayout('features'), 'companionTracker', true),
    )
    const libraryResult = createCharacter(
      withLayoutCustomisation(
        withTabLayoutDefault(emptyLibrary(), 'combat', setTabSectionHidden('combat', defaultTabLayout('combat'), 'dice', true)),
        true,
      ),
      {
        name: 'Restore',
        race: 'Human',
        className: 'Fighter',
        subclass: '',
        level: 1,
        ruleset: RULESET_2014_5E,
        classId: 'fighter',
      },
    )
    expect(libraryResult.ok).toBe(true)
    if (!libraryResult.ok) return
    const library = {
      ...libraryResult.library,
      characters: libraryResult.library.characters.map((row) => ({ ...row, state: sheet })),
    }
    const text = exportLibraryBackup(library, '2026-12-20T00:00:00.000Z')
    const inspected = inspectBackupText(text)
    expect(inspected.kind).toBe('library')
    if (inspected.kind !== 'library') return
    expect(inspected.backup.characters[0]?.state.tabLayouts?.features?.hidden).toContain('companionTracker')
    expect(inspected.backup.tabLayoutDefaults?.combat?.hidden).toContain('dice')
    expect(inspected.backup.layoutCustomisationEnabled).toBe(true)

    const older = JSON.parse(text) as Record<string, unknown>
    delete older.tabLayoutDefaults
    delete older.layoutCustomisationEnabled
    const characters = older.characters as Array<{ state: Record<string, unknown> }>
    for (const row of characters) {
      delete row.state.tabLayouts
      delete row.state.sheetLayout
    }
    const errors: string[] = []
    const parsed = parseLibrary(older, errors)
    expect(errors).toEqual([])
    expect(parsed?.tabLayoutDefaults).toBeUndefined()
    expect(layoutCustomisationEnabled(parsed ?? emptyLibrary())).toBe(false)
    expect(parsed?.characters[0]?.state.tabLayouts).toBeUndefined()
    expect(resolveCharacterTabLayout(parsed!.characters[0]!.state, 'features')).toEqual(defaultTabLayout('features'))
  })

  it('does not apply new global defaults to an existing character that has no saved layout', () => {
    const created = createCharacter(emptyLibrary(), {
      name: 'Older',
      race: 'Human',
      className: 'Fighter',
      subclass: '',
      level: 1,
      ruleset: RULESET_2014_5E,
      classId: 'fighter',
    })
    expect(created.ok).toBe(true)
    if (!created.ok) return
    const library = withTabLayoutDefault(
      created.library,
      'combat',
      setTabSectionHidden('combat', defaultTabLayout('combat'), 'dice', true),
    )
    const older = library.characters[0]?.state
    expect(older?.tabLayouts).toBeUndefined()
    expect(resolveCharacterTabLayout(older!, 'combat').hidden).toEqual([])
  })
})
