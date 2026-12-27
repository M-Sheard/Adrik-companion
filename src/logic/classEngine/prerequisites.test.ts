import { describe, expect, it } from 'vitest'
import { RULESET_2014_5E } from '../../types.ts'
import { applyOriginProficiencyGrants, originBenefitSourceId } from '../skillProficiencySources.ts'
import { blockingCreationChoices, canCompleteCreation } from '../choiceCompletion.ts'
import { engineChoices } from '../classAutomation.ts'
import {
  ROGUE_2014,
  asSubject,
  completeProgression,
  orderChoicesByPrerequisites,
  resolveChoices,
  selectChoice,
  sheetForFixture,
  type ChoiceStatus,
  type ClassEngineDefinition,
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

describe('source-aware skill proficiency grants', () => {
  const MULTI_GRANT: ClassEngineDefinition = {
    id: 'multi-grant',
    name: 'Multi Grant',
    ruleset: RULESET_2014_5E,
    hitDie: 8,
    savingThrows: ['dex', 'int'],
    subclassLevel: 3,
    implemented: true,
    origin: 'architecture-fixture',
    spellcasting: null,
    resources: [],
    subclasses: [],
    features: [
      {
        id: 'grant-a',
        name: 'Grant A',
        level: 1,
        source: 'class',
        grant: 'choice',
        choice: {
          id: 'a',
          prompt: 'Choose A',
          pick: 1,
          deferrable: true,
          options: [{ id: 'stealth', name: 'Stealth', grantsSkillProficiency: true }],
        },
      },
      {
        id: 'grant-b',
        name: 'Grant B',
        level: 1,
        source: 'class',
        grant: 'choice',
        choice: {
          id: 'b',
          prompt: 'Choose B',
          pick: 1,
          deferrable: true,
          options: [{ id: 'stealth', name: 'Stealth', grantsSkillProficiency: true }],
        },
      },
    ],
    progression: completeProgression([
      { level: 1, featureIds: ['grant-a', 'grant-b'] },
    ]),
  }

  it('keeps a proficiency until every granting class choice is removed', () => {
    let sheet = sheetForFixture(MULTI_GRANT, { level: 1, subclassId: null })
    const first = selectChoice(asSubject(sheet, MULTI_GRANT), MULTI_GRANT, 'grant-a', ['stealth'])
    expect(first.ok).toBe(true)
    if (!first.ok) return
    sheet = first.state
    expect(sheet.skillProficiency.stealth).toBe(true)
    const second = selectChoice(asSubject(sheet, MULTI_GRANT), MULTI_GRANT, 'grant-b', ['stealth'])
    expect(second.ok).toBe(true)
    if (!second.ok) return
    sheet = second.state
    expect(sheet.skillProficiencySources?.stealth).toEqual(['grant-a', 'grant-b'])
    const dropA = selectChoice(asSubject(sheet, MULTI_GRANT), MULTI_GRANT, 'grant-a', [])
    expect(dropA.ok).toBe(true)
    if (!dropA.ok) return
    expect(dropA.state.skillProficiency.stealth).toBe(true)
    expect(dropA.state.skillProficiencySources?.stealth).toEqual(['grant-b'])
    const dropB = selectChoice(asSubject(dropA.state, MULTI_GRANT), MULTI_GRANT, 'grant-b', [])
    expect(dropB.ok).toBe(true)
    if (!dropB.ok) return
    expect(dropB.state.skillProficiency.stealth).toBe(false)
  })

  it('blocks a class skill already granted by a background but allows an independent manual tick', () => {
    const blank = sheetForFixture(ROGUE_2014, { level: 1, subclassId: null })
    const withBackground = applyOriginProficiencyGrants(
      blank,
      originBenefitSourceId('background', 'criminal'),
      { skills: ['stealth'] },
    )
    const duplicate = selectChoice(
      asSubject(withBackground, ROGUE_2014),
      ROGUE_2014,
      'rogue-class-skills',
      ['stealth', 'acrobatics', 'perception', 'investigation'],
    )
    expect(duplicate.ok).toBe(false)
    expect(duplicate.ok ? [] : duplicate.errors.join(' ')).toContain('stealth')

    const manuallyRecorded = {
      ...blank,
      skillProficiency: { ...blank.skillProficiency, stealth: true },
    }
    const selected = selectChoice(
      asSubject(manuallyRecorded, ROGUE_2014),
      ROGUE_2014,
      'rogue-class-skills',
      ['stealth', 'acrobatics', 'perception', 'investigation'],
    )
    expect(selected.ok).toBe(true)
    if (!selected.ok) return
    expect(selected.state.skillProficiency.stealth).toBe(true)
    expect(selected.state.skillProficiencySources?.stealth).toEqual(
      expect.arrayContaining(['independent', 'rogue-class-skills']),
    )
  })
})
