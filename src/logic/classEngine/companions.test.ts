import { describe, expect, it } from 'vitest'
import { DATA_VERSION, RULESET_2014_5E } from '../../types.ts'
import { parseCharacter, toBackup } from '../validate.ts'
import { sheetForFixture } from './index.ts'
import { DRUID_2014 } from './production/index.ts'
import {
  applyCompanionHp,
  emptyCompanion,
  moonWildShapeCrAt,
  removeCompanion,
  setActiveForm,
  upsertCompanion,
} from './companions.ts'

describe('creature and form tracking', () => {
  it('adds, heals, and removes a Wild Shape form without simulating combat', () => {
    let sheet = sheetForFixture(DRUID_2014, { level: 4, subclassId: 'druid-moon' })
    const form = { ...emptyCompanion('wild-shape', 'Brown bear'), maxHp: 34, currentHp: 34, ac: 11, cr: '1' }
    sheet = upsertCompanion(sheet, form)
    expect(sheet.companions).toHaveLength(1)
    sheet = setActiveForm(sheet, form.id)
    expect(sheet.activeFormId).toBe(form.id)
    sheet = applyCompanionHp(sheet, form.id, 10)
    expect(sheet.companions?.[0]?.currentHp).toBe(10)
    sheet = applyCompanionHp(sheet, form.id, 99)
    expect(sheet.companions?.[0]?.currentHp).toBe(34)
    sheet = removeCompanion(sheet, form.id)
    expect(sheet.companions).toBeUndefined()
    expect(sheet.activeFormId).toBeNull()
  })

  it('round-trips companions through backup parse', () => {
    const form = { ...emptyCompanion('beast-companion', 'Wolf'), maxHp: 11, currentHp: 7, ac: 13, cr: '1/4' }
    const sheet = upsertCompanion(sheetForFixture(DRUID_2014, { level: 3, subclassId: 'druid-moon' }), form)
    const backup = toBackup(sheet, '2026-12-18T00:00:00.000Z', RULESET_2014_5E)
    expect(backup.version).toBe(DATA_VERSION)
    const errors: string[] = []
    const parsed = parseCharacter(JSON.parse(JSON.stringify(backup.character)) as unknown, errors)
    expect(errors).toEqual([])
    expect(parsed?.companions?.[0]?.name).toBe('Wolf')
    expect(parsed?.companions?.[0]?.currentHp).toBe(7)
  })

  it('uses Moon CR, not Land CR, from 2nd level', () => {
    expect(moonWildShapeCrAt(1)).toBeNull()
    expect(moonWildShapeCrAt(2)).toBe('1')
    expect(moonWildShapeCrAt(9)).toBe('3')
    expect(moonWildShapeCrAt(20)).toBe('6')
  })
})
