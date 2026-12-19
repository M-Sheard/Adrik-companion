import { describe, expect, it } from 'vitest'
import { rechargeLabel } from './rechargeLabel.ts'
import { asSubject, listClassResources, sheetForFixture, SORCERER_2014 } from './classEngine/index.ts'
import { SORCERER_SORCERY_POINTS_ID } from './classEngine/sorcererFont.ts'

describe('rechargeLabel', () => {
  it('keeps existing wording for non-numeric recharge policies', () => {
    expect(rechargeLabel({ short: 'all', long: 'all' })).toBe('Restores on a short or long rest')
    expect(rechargeLabel({ short: 'none', long: 'all' })).toBe('Restores on a long rest')
    expect(rechargeLabel({ short: 'all', long: 'none' })).toBe('Restores on a short rest')
    expect(rechargeLabel({ short: 'one', long: 'none' })).toBe('Regains one use on a short rest')
    expect(rechargeLabel({ short: 'none', long: 'none' })).toBe('Does not restore automatically')
  })

  it('does not hide a partial short-rest recharge behind long-rest wording', () => {
    expect(rechargeLabel({ short: 'one', long: 'all' })).toBe(
      'Regains one use on a short rest; restores all on a long rest',
    )
  })

  it('describes numeric short-rest recharge generically', () => {
    expect(rechargeLabel({ short: 4, long: 'all' }, 'Sorcery Points')).toBe(
      'Short rest: regain up to 4 expended Sorcery Points. Long rest: regain all expended Sorcery Points',
    )
    expect(rechargeLabel({ short: 2, long: 'all' })).toBe(
      'Short rest: regain up to 2 expended uses. Long rest: regain all expended uses',
    )
    expect(rechargeLabel({ short: 3, long: 'none' }, 'charges')).toBe('Short rest: regain up to 3 expended charges')
    expect(rechargeLabel({ short: 'none', long: 2 }, 'charges')).toBe('Long rest: regain up to 2 expended charges')
    expect(rechargeLabel({ short: 0, long: 'none' })).toBe('Does not restore automatically')
  })

  it('labels Sorcerous Restoration at Sorcerer 20 and long-rest-only Sorcery Points below 20', () => {
    const choices = { 'sorcerer-class-skills': ['arcana', 'persuasion'], 'sorcerer-metamagic': ['quickened', 'subtle'] }
    const labelAt = (level: number) => {
      const sheet = sheetForFixture(SORCERER_2014, { level, subclassId: 'sorcerer-wild', choices })
      const resources = listClassResources(asSubject(sheet, SORCERER_2014), SORCERER_2014)
      const points = resources.ok ? resources.value.find((row) => row.id === SORCERER_SORCERY_POINTS_ID) : undefined
      expect(points).toBeDefined()
      return rechargeLabel(points!.recharge, points!.name)
    }
    expect(labelAt(20)).toBe(
      'Short rest: regain up to 4 expended Sorcery Points. Long rest: regain all expended Sorcery Points',
    )
    expect(labelAt(19)).toBe('Restores on a long rest')
  })
})
