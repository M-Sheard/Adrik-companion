import { describe, expect, it } from 'vitest'
import { RULESET_2014_5E } from '../../types.ts'
import { blockingCreationChoices, canCompleteCreation } from '../choiceCompletion.ts'
import { engineChoices } from '../classAutomation.ts'
import {
  ROGUE_2014,
  asSubject,
  orderChoicesByPrerequisites,
  resolveChoices,
  selectChoice,
  sheetForFixture,
  type ChoiceStatus,
} from './index.ts'

function status(partial: Partial<ChoiceStatus> & Pick<ChoiceStatus, 'featureId' | 'kind'>): ChoiceStatus {
  return {
    choiceId: partial.choiceId ?? partial.featureId,
    prompt: partial.prompt ?? partial.featureId,
    pick: partial.pick ?? 1,
    deferrable: partial.deferrable ?? false,
    selected: partial.selected ?? [],
    eligibleOptionIds: partial.eligibleOptionIds ?? [],
    allOptionIds: partial.allOptionIds ?? [],
    options: partial.options ?? [],
    reasons: partial.reasons ?? [],
    prerequisite: partial.prerequisite ?? { status: 'none', sourceFeatureIds: [], message: '' },
    ...partial,
  }
}

describe('generic prerequisite ordering', () => {
  it('orders a dependent required choice after the legitimate source choice', () => {
    const source = status({
      featureId: 'grant-skills',
      kind: 'required-pending',
      prerequisite: { status: 'ready', sourceFeatureIds: [], message: '' },
      eligibleOptionIds: ['a', 'b', 'c', 'd'],
      pick: 4,
    })
    const dependent = status({
      featureId: 'needs-proficiency',
      kind: 'required-pending',
      prerequisite: {
        status: 'awaiting-choice',
        sourceFeatureIds: ['grant-skills'],
        message: 'Complete grant-skills first.',
      },
      eligibleOptionIds: [],
      pick: 2,
    })
    expect(orderChoicesByPrerequisites([dependent, source]).map((row) => row.featureId)).toEqual([
      'grant-skills',
      'needs-proficiency',
    ])
  })

  it('still blocks required choices that are not yet completable, and does not block optional ones', () => {
    const required = status({
      featureId: 'needs-proficiency',
      kind: 'required-pending',
      eligibleOptionIds: [],
      pick: 2,
      prerequisite: {
        status: 'awaiting-choice',
        sourceFeatureIds: ['grant-skills'],
        message: 'Complete grant-skills first.',
      },
    })
    const optional = status({
      featureId: 'later-style',
      kind: 'available',
      deferrable: true,
      eligibleOptionIds: ['defense'],
      pick: 1,
    })
    expect(blockingCreationChoices([required, optional]).map((row) => row.featureId)).toEqual(['needs-proficiency'])
  })

  it('does not skip mandatory Expertise when its prerequisite is another engine choice', () => {
    const blank = sheetForFixture(ROGUE_2014, { level: 1, subclassId: null })
    const ordered = engineChoices(blank, RULESET_2014_5E)
    expect(ordered.findIndex((row) => row.featureId === 'rogue-class-skills')).toBeLessThan(
      ordered.findIndex((row) => row.featureId === 'rogue-expertise'),
    )
    expect(canCompleteCreation(blank, RULESET_2014_5E).ok).toBe(false)
    const skills = selectChoice(asSubject(blank, ROGUE_2014), ROGUE_2014, 'rogue-class-skills', [
      'stealth',
      'acrobatics',
      'perception',
      'investigation',
    ])
    expect(skills.ok).toBe(true)
    if (!skills.ok) return
    const afterSkills = resolveChoices(asSubject(skills.state, ROGUE_2014), ROGUE_2014)
    expect(afterSkills.ok).toBe(true)
    if (!afterSkills.ok) return
    const expertise = afterSkills.value.find((row) => row.featureId === 'rogue-expertise')
    expect(expertise?.prerequisite.status).toBe('ready')
    expect(expertise?.eligibleOptionIds).toEqual(
      expect.arrayContaining(['stealth', 'acrobatics', 'perception', 'investigation', 'thieves-tools']),
    )
    expect(canCompleteCreation(skills.state, RULESET_2014_5E).ok).toBe(false)
    const picked = selectChoice(asSubject(skills.state, ROGUE_2014), ROGUE_2014, 'rogue-expertise', [
      'stealth',
      'thieves-tools',
    ])
    expect(picked.ok).toBe(true)
    if (!picked.ok) return
    expect(canCompleteCreation(picked.state, RULESET_2014_5E).ok).toBe(true)
  })
})
