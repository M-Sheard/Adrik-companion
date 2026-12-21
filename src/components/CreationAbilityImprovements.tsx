import { FEATS_2014_ALL, featDefinition2014 } from '../data/feats2014.ts'
import { abilityImprovementLevels2014 } from '../logic/abilityImprovements2014.ts'
import type { AbilityImprovementSelection, CharacterState, RulesetId } from '../types.ts'
import { ABILITIES, ABILITY_LABELS, RULESET_2014_5E } from '../types.ts'
import { Field, Panel, TextArea } from './ui.tsx'

type Props = {
  state: CharacterState
  ruleset: RulesetId
  onChange: (next: CharacterState) => void
}

const selectClass = 'w-full rounded-lg border border-[var(--line)] bg-[var(--panel)] px-3 py-2 text-[var(--panel-ink)]'

export function CreationAbilityImprovements({ state, ruleset, onChange }: Props) {
  const classId = state.classes[0]?.classId ?? ''
  const levels = ruleset === RULESET_2014_5E
    ? abilityImprovementLevels2014(classId, state.identity.level)
    : []
  if (!levels.length) return null

  const selections = state.startingImprovementSelections ?? {}
  const update = (level: number, selection: AbilityImprovementSelection) => {
    onChange({
      ...state,
      startingImprovementSelections: { ...selections, [String(level)]: selection },
    })
  }
  const projectedScoresForLevel = (targetLevel: number) => {
    const scores = { ...state.abilities }
    for (const priorLevel of levels) {
      if (priorLevel >= targetLevel) break
      const prior = selections[String(priorLevel)]
      if (prior?.kind === 'increase') {
        for (const ability of ABILITIES) scores[ability] += prior.increases[ability] ?? 0
      } else if (prior?.kind === 'feat') {
        const priorFeat = featDefinition2014(prior.featId)
        if (priorFeat?.abilityIncrease && prior.abilityIncrease) scores[prior.abilityIncrease] += priorFeat.abilityIncrease.amount
      }
    }
    return scores
  }
  const abilityOptions = (amount: number, exclude?: string, scores: Record<(typeof ABILITIES)[number], number> = state.abilities) =>
    ABILITIES.filter((ability) => ability !== exclude && scores[ability] + amount <= 20)

  return (
    <div className="space-y-3">
      <div>
        <h2 className="text-xl font-semibold">Starting ability improvements and feats</h2>
        <p className="text-sm panel-muted">
          A character created above 1st level must account for every Ability Score Improvement gained at earlier levels.
          Choose an ability increase or a feat at each level shown.
        </p>
      </div>
      {levels.map((level) => {
        const selection = selections[String(level)]
        const projectedScores = projectedScoresForLevel(level)
        const feat = selection?.kind === 'feat' ? featDefinition2014(selection.featId) : null
        const increaseKeys = selection?.kind === 'increase'
          ? Object.entries(selection.increases).filter(([, amount]) => amount > 0).map(([ability]) => ability as (typeof ABILITIES)[number])
          : []
        const mode = increaseKeys.length === 2 ? 'split' : 'single'
        const firstAbility = increaseKeys[0] ?? (mode === 'single' ? abilityOptions(2, undefined, projectedScores)[0] : abilityOptions(1, undefined, projectedScores)[0]) ?? 'str'
        const secondAbility = increaseKeys[1] ?? abilityOptions(1, firstAbility, projectedScores)[0] ?? (firstAbility === 'str' ? 'dex' : 'str')
        return (
          <Panel key={level}>
            <h3 className="font-semibold">Level {level} improvement</h3>
            <Field label="Choose an improvement">
              <select
                className={selectClass}
                value={selection?.kind ?? ''}
                onChange={(event) => {
                  if (event.currentTarget.value === 'increase') {
                    const first = abilityOptions(2, undefined, projectedScores)[0]
                    const splitFirst = abilityOptions(1, undefined, projectedScores)[0]
                    const splitSecond = abilityOptions(1, splitFirst, projectedScores)[0]
                    update(level, first
                      ? { kind: 'increase', increases: { [first]: 2 } }
                      : splitFirst && splitSecond
                        ? { kind: 'increase', increases: { [splitFirst]: 1, [splitSecond]: 1 } }
                        : { kind: 'increase', increases: { str: 2 } })
                  } else if (event.currentTarget.value === 'feat') {
                    update(level, { kind: 'feat', featId: '' })
                  }
                }}
              >
                <option value="">Choose…</option>
                <option value="increase">Ability Score Improvement</option>
                <option value="feat">Feat</option>
              </select>
            </Field>
            {selection?.kind === 'increase' ? (
              <div className="mt-3 space-y-2">
                <Field label="Increase method">
                  <select
                    className={selectClass}
                    value={mode}
                    onChange={(event) => update(level, event.currentTarget.value === 'split'
                      ? { kind: 'increase', increases: { [firstAbility]: 1, [secondAbility]: 1 } }
                      : { kind: 'increase', increases: { [firstAbility]: 2 } })}
                  >
                    <option value="single">Increase one ability by +2</option>
                    <option value="split">Increase two different abilities by +1</option>
                  </select>
                </Field>
                <Field label={mode === 'single' ? 'Ability to increase by +2' : 'First ability to increase by +1'}>
                  <select
                    className={selectClass}
                    value={firstAbility}
                    onChange={(event) => {
                      const nextFirst = event.currentTarget.value as (typeof ABILITIES)[number]
                      if (mode === 'single') update(level, { kind: 'increase', increases: { [nextFirst]: 2 } })
                      else {
                        const nextSecond = nextFirst === secondAbility
                          ? abilityOptions(1, nextFirst, projectedScores)[0] ?? 'dex'
                          : secondAbility
                        update(level, { kind: 'increase', increases: { [nextFirst]: 1, [nextSecond]: 1 } })
                      }
                    }}
                  >
                    {abilityOptions(mode === 'single' ? 2 : 1, undefined, projectedScores).map((ability) => (
                      <option key={ability} value={ability}>{ABILITY_LABELS[ability]} ({projectedScores[ability]})</option>
                    ))}
                  </select>
                </Field>
                {mode === 'split' ? (
                  <Field label="Second ability to increase by +1">
                    <select
                      className={selectClass}
                      value={secondAbility}
                      onChange={(event) => update(level, {
                        kind: 'increase',
                        increases: { [firstAbility]: 1, [event.currentTarget.value]: 1 },
                      })}
                    >
                      {abilityOptions(1, firstAbility, projectedScores).map((ability) => (
                        <option key={ability} value={ability}>{ABILITY_LABELS[ability]} ({projectedScores[ability]})</option>
                      ))}
                    </select>
                  </Field>
                ) : null}
              </div>
            ) : null}
            {selection?.kind === 'feat' ? (
              <div className="mt-3 space-y-2">
                <Field label="Feat">
                  <select
                    className={selectClass}
                    value={selection.featId}
                    onChange={(event) => update(level, { kind: 'feat', featId: event.currentTarget.value })}
                  >
                    <option value="">Choose a feat…</option>
                    {FEATS_2014_ALL.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                  </select>
                </Field>
                {feat?.prerequisite ? <p className="text-xs panel-muted">Prerequisite: {feat.prerequisite}</p> : null}
                {feat?.abilityIncrease ? (
                  <Field label="Ability score to increase by +1">
                    <select
                      className={selectClass}
                      value={selection.abilityIncrease ?? ''}
                      onChange={(event) => update(level, { ...selection, abilityIncrease: event.currentTarget.value as (typeof ABILITIES)[number] })}
                    >
                      <option value="">Choose an ability…</option>
                      {(feat.abilityIncrease.abilities === 'any' ? ABILITIES : feat.abilityIncrease.abilities).filter((ability) => projectedScores[ability] < 20).map((ability) => (
                        <option key={ability} value={ability}>{ABILITY_LABELS[ability]} ({projectedScores[ability]})</option>
                      ))}
                    </select>
                  </Field>
                ) : null}
                {feat?.manualPrerequisiteConfirmation ? (
                  <label className="flex items-start gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={selection.prerequisitesConfirmed === true}
                      onChange={(event) => update(level, { ...selection, prerequisitesConfirmed: event.currentTarget.checked })}
                    />
                    I confirm that this character meets the feat prerequisite.
                  </label>
                ) : null}
                {feat?.manualChoicesRequired ? (
                  <Field label="Required feat choices">
                    <TextArea
                      rows={3}
                      value={selection.notes ?? ''}
                      onChange={(notes) => update(level, { ...selection, notes })}
                      placeholder={feat.manualChoicesRequired}
                    />
                  </Field>
                ) : null}
              </div>
            ) : null}
          </Panel>
        )
      })}
    </div>
  )
}
