import { describe, expect, it } from 'vitest'
import { RULESET_2014_5E } from '../../types.ts'
import { applyCharacterElementalWildShape, applyCharacterMoonFormHeal } from '../classAutomation.ts'
import { DRUID_2014, RANGER_2014, asSubject, listClassResources, sheetForFixture } from './index.ts'
import { emptyCompanion, setActiveForm, upsertCompanion } from './companions.ts'
import { assumeElementalWildShape, healMoonFormFromSlot } from './moonForms.ts'

function moonDruid(level: number) {
  const sheet = sheetForFixture(DRUID_2014, {
    level,
    subclassId: 'druid-moon',
    choices: { 'druid-class-skills': ['nature', 'survival'] },
  })
  return {
    ...sheet,
    spellSlots: {
      ...sheet.spellSlots,
      1: { max: 4, used: 0 },
      2: { max: 3, used: 0 },
    },
  }
}

function withBear(state: ReturnType<typeof moonDruid>, hp = 20) {
  const form = { ...emptyCompanion('wild-shape', 'Brown bear'), maxHp: 34, currentHp: hp, ac: 11, cr: '1' }
  return { state: setActiveForm(upsertCompanion(state, form), form.id), form }
}

describe('Moon Combat Wild Shape slot healing', () => {
  it('spends a slot and heals the active Wild Shape form', () => {
    const { state, form } = withBear(moonDruid(2), 10)
    const healed = healMoonFormFromSlot(state, DRUID_2014, 1, 5)
    expect(healed.ok, healed.ok ? '' : healed.errors.join('; ')).toBe(true)
    if (!healed.ok) return
    expect(healed.state.spellSlots[1]?.used).toBe(1)
    expect(healed.state.companions?.find((row) => row.id === form.id)?.currentHp).toBe(15)
  })

  it('rejects healing without an active Wild Shape form and does not spend the slot', () => {
    const sheet = moonDruid(2)
    const failed = healMoonFormFromSlot(sheet, DRUID_2014, 1, 4)
    expect(failed.ok).toBe(false)
    expect(sheet.spellSlots[1]?.used).toBe(0)
  })

  it('rejects a Land Druid and a roll outside 1d8 per slot level', () => {
    const land = sheetForFixture(DRUID_2014, {
      level: 2,
      subclassId: 'druid-land',
      choices: {
        'druid-class-skills': ['nature', 'survival'],
        'druid-land-bonus-cantrip': ['produce-flame'],
        'druid-land-circle-spells': ['forest'],
      },
    })
    const form = { ...emptyCompanion('wild-shape', 'Wolf'), maxHp: 11, currentHp: 4, ac: 13, cr: '1/4' }
    const shaped = setActiveForm(upsertCompanion(land, form), form.id)
    expect(healMoonFormFromSlot({ ...shaped, spellSlots: { ...shaped.spellSlots, 1: { max: 3, used: 0 } } }, DRUID_2014, 1, 4).ok).toBe(
      false,
    )
    const { state } = withBear(moonDruid(5), 10)
    expect(healMoonFormFromSlot(state, DRUID_2014, 2, 1).ok).toBe(false)
    expect(healMoonFormFromSlot(state, DRUID_2014, 2, 17).ok).toBe(false)
    const valid = healMoonFormFromSlot(state, DRUID_2014, 2, 16)
    expect(valid.ok).toBe(true)
    if (!valid.ok) return
    expect(valid.state.companions?.[0]?.currentHp).toBe(26)
  })

  it('caps healing at the form’s maximum HP', () => {
    const { state } = withBear(moonDruid(2), 32)
    const healed = healMoonFormFromSlot(state, DRUID_2014, 1, 8)
    expect(healed.ok).toBe(true)
    if (!healed.ok) return
    expect(healed.state.companions?.[0]?.currentHp).toBe(34)
  })
})

describe('Moon Elemental Wild Shape', () => {
  it('spends two Wild Shape uses and records the elemental as the current form', () => {
    const sheet = moonDruid(10)
    const before = listClassResources(asSubject(sheet, DRUID_2014), DRUID_2014)
    expect(before.ok && before.value.find((row) => row.id === 'druid-wild-shape')?.remaining).toBe(2)
    const assumed = assumeElementalWildShape(sheet, DRUID_2014, 'fire')
    expect(assumed.ok, assumed.ok ? '' : assumed.errors.join('; ')).toBe(true)
    if (!assumed.ok) return
    const after = listClassResources(asSubject(assumed.state, DRUID_2014), DRUID_2014)
    expect(after.ok && after.value.find((row) => row.id === 'druid-wild-shape')?.remaining).toBe(0)
    const form = assumed.state.companions?.[0]
    expect(form?.name).toBe('Fire Elemental')
    expect(form?.creatureType).toBe('elemental')
    expect(form?.size).toBe('Large')
    expect(form?.cr).toBe('5')
    expect(assumed.state.activeFormId).toBe(form?.id)
  })

  it('fails when only one Wild Shape use remains', () => {
    const sheet = moonDruid(10)
    const spentOnce = listClassResources(asSubject(sheet, DRUID_2014), DRUID_2014)
    expect(spentOnce.ok).toBe(true)
    const oneUse = {
      ...sheet,
      classResourceUsage: { 'druid-wild-shape': { used: 1 } },
    }
    const failed = assumeElementalWildShape(oneUse, DRUID_2014, 'air')
    expect(failed.ok).toBe(false)
    expect(oneUse.classResourceUsage?.['druid-wild-shape']?.used).toBe(1)
  })

  it('does not consume uses at 20th and is gated before 10th', () => {
    expect(assumeElementalWildShape(moonDruid(9), DRUID_2014, 'water').ok).toBe(false)
    const archdruid = moonDruid(20)
    const assumed = assumeElementalWildShape(archdruid, DRUID_2014, 'earth')
    expect(assumed.ok).toBe(true)
    if (!assumed.ok) return
    const after = listClassResources(asSubject(assumed.state, DRUID_2014), DRUID_2014)
    expect(after.ok && after.value.find((row) => row.id === 'druid-wild-shape')?.unlimited).toBe(true)
  })
})

describe('Moon form automation wrappers', () => {
  it('heals through class automation and rejects a Ranger', () => {
    const { state } = withBear(moonDruid(3), 8)
    const healed = applyCharacterMoonFormHeal(state, RULESET_2014_5E, 1, 6)
    expect(healed.ok).toBe(true)
    if (!healed.ok) return
    expect(healed.state.companions?.[0]?.currentHp).toBe(14)
    const ranger = sheetForFixture(RANGER_2014, {
      level: 3,
      subclassId: 'ranger-beast-master',
      choices: {
        'ranger-class-skills': ['stealth', 'perception', 'survival'],
        'ranger-favored-enemy': ['beasts'],
        'ranger-natural-explorer': ['forest'],
        'ranger-fighting-style': ['archery'],
      },
    })
    expect(applyCharacterMoonFormHeal(ranger, RULESET_2014_5E, 1, 4).ok).toBe(false)
    const elemental = applyCharacterElementalWildShape(moonDruid(10), RULESET_2014_5E, 'air')
    expect(elemental.ok).toBe(true)
  })
})
