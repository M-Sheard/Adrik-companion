import { describe, expect, it } from 'vitest'
import { RULESET_2014_5E } from '../types.ts'
import { createBlankCharacter } from '../data/defaults.ts'
import { parseCharacter, toBackup } from './validate.ts'
import {
  applyTabLayout,
  defaultTabLayout,
  moveTabSection,
  resolveCharacterTabLayout,
  sectionDefaultOpen,
  sectionIsOpen,
  setSectionOpen,
  setTabSectionHidden,
  TAB_SECTION_IDS,
  TAB_SECTION_LABELS,
} from './sheetLayout.ts'
import { LAYOUT_TAB_IDS } from '../types.ts'

function blank() {
  return createBlankCharacter({
    name: 'Collapse',
    race: 'Human',
    className: 'Fighter',
    subclass: '',
    level: 1,
    ruleset: RULESET_2014_5E,
    classId: 'fighter',
  })
}

describe('universal section collapse', () => {
  it('gives every customisable section a label and a default open state', () => {
    for (const tab of LAYOUT_TAB_IDS) {
      for (const id of TAB_SECTION_IDS[tab]) {
        expect(TAB_SECTION_LABELS[tab][id]).toBeTruthy()
        expect(typeof sectionDefaultOpen(tab, id)).toBe('boolean')
        expect(sectionIsOpen(blank(), tab, id)).toBe(sectionDefaultOpen(tab, id))
      }
    }
    expect(sectionDefaultOpen('combat', 'vitals')).toBe(true)
    expect(sectionDefaultOpen('combat', 'dice')).toBe(false)
    expect(sectionDefaultOpen('features', 'rest')).toBe(true)
    expect(sectionDefaultOpen('journal', 'story')).toBe(true)
    expect(sectionDefaultOpen('spells', 'catalogue')).toBe(true)
    expect(sectionDefaultOpen('character', 'notes')).toBe(false)
    expect(sectionDefaultOpen('character', 'identity')).toBe(true)
  })

  it('collapses and expands without changing hide, order, or character statistics', () => {
    const sheet = blank()
    const collapsed = setSectionOpen(sheet, 'features', 'rest', false)
    expect(sectionIsOpen(collapsed, 'features', 'rest')).toBe(false)
    expect(sectionIsOpen(collapsed, 'features', 'companions')).toBe(true)
    expect(collapsed.maxHp).toBe(sheet.maxHp)
    expect(collapsed.ac).toBe(sheet.ac)
    expect(collapsed.abilities).toEqual(sheet.abilities)
    expect(collapsed.spellSlots).toEqual(sheet.spellSlots)
    expect(collapsed.tabLayouts).toBeUndefined()
    expect(resolveCharacterTabLayout(collapsed, 'features')).toEqual(defaultTabLayout('features'))

    const expanded = setSectionOpen(collapsed, 'features', 'rest', true)
    expect(sectionIsOpen(expanded, 'features', 'rest')).toBe(true)
  })

  it('keeps collapse state independent from hiding and reordering on every tab', () => {
    let sheet = blank()
    for (const tab of LAYOUT_TAB_IDS) {
      const ids = TAB_SECTION_IDS[tab]
      sheet = setSectionOpen(sheet, tab, ids[0]!, false)
      const hidden = setTabSectionHidden(tab, defaultTabLayout(tab), ids[1]!, true)
      const moved = moveTabSection(tab, hidden, ids[ids.length - 1]!, -1)
      sheet = applyTabLayout(sheet, tab, moved)
      expect(sectionIsOpen(sheet, tab, ids[0]!)).toBe(false)
      expect(resolveCharacterTabLayout(sheet, tab).hidden).toContain(ids[1])
      expect(resolveCharacterTabLayout(sheet, tab).order.at(-2)).toBe(ids[ids.length - 1])
    }
    expect(sectionIsOpen(sheet, 'combat', 'vitals')).toBe(false)
    expect(sectionIsOpen(sheet, 'journal', 'story')).toBe(false)
  })

  it('persists collapse state through backup parse and ignores it on older backups', () => {
    const sheet = setSectionOpen(setSectionOpen(blank(), 'journal', 'story', false), 'combat', 'vitals', false)
    const backup = toBackup(sheet, '2026-12-20T00:00:00.000Z', RULESET_2014_5E)
    const errors: string[] = []
    const parsed = parseCharacter(JSON.parse(JSON.stringify(backup.character)) as unknown, errors)
    expect(errors).toEqual([])
    expect(parsed?.sectionOpen?.journal?.story).toBe(false)
    expect(parsed?.sectionOpen?.combat?.vitals).toBe(false)
    expect(parsed?.maxHp).toBe(sheet.maxHp)

    const older = { ...backup.character } as Record<string, unknown>
    delete older.sectionOpen
    const olderErrors: string[] = []
    const restored = parseCharacter(older, olderErrors)
    expect(olderErrors).toEqual([])
    expect(restored?.sectionOpen).toBeUndefined()
    expect(sectionIsOpen(restored!, 'journal', 'story')).toBe(true)
    expect(sectionIsOpen(restored!, 'combat', 'dice')).toBe(false)
  })
})
