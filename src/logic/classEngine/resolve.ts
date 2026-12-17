import type { CharacterState } from '../../types.ts'
import { allFeatures, classLevelNumber, featureById, primaryClassLevel, subclassOf } from './definition.ts'
import { inspectMechanics } from './mechanics.ts'
import type {
  ChoiceDefinition,
  ChoiceOption,
  ChoiceRequirement,
  ChoiceStatus,
  ClassEngineDefinition,
  FeatureDefinition,
  MechanicInspection,
  MechanicRef,
  ResolvedFeature,
} from './types.ts'
import { SUBCLASS_CHOICE_ID } from './types.ts'

/** Required option count at a class level. `pickByMinLevel` wins over `pick`. */
export function choicePick(choice: ChoiceDefinition, classLevel: number): number {
  if (!choice.pickByMinLevel) return Math.max(0, choice.pick)
  let pick = choice.pick
  const keys = Object.keys(choice.pickByMinLevel)
    .map(Number)
    .filter((key) => Number.isFinite(key))
    .sort((a, b) => a - b)
  for (const key of keys) {
    if (classLevel >= key) pick = choice.pickByMinLevel[key] ?? pick
  }
  return Math.max(0, pick)
}

function selectedIds(state: CharacterState, featureId: string): string[] {
  return primaryClassLevel(state)?.choices[featureId] ?? []
}

function requirementMet(
  requirement: ChoiceRequirement,
  state: CharacterState,
  grantedIds: Set<string>,
): boolean {
  const level = classLevelNumber(state)
  if (requirement.kind === 'class-level') return level >= requirement.min
  if (requirement.kind === 'feature') return grantedIds.has(requirement.featureId)
  if (requirement.kind === 'skill-proficiency') return Boolean(state.skillProficiency[requirement.skillId])
  const picked = selectedIds(state, requirement.featureId)
  return picked.includes(requirement.optionId)
}

function optionEligible(
  option: ChoiceOption,
  state: CharacterState,
  grantedIds: Set<string>,
): boolean {
  return (option.requires ?? []).every((requirement) => requirementMet(requirement, state, grantedIds))
}

function duplicateOptionIds(optionIds: string[]): string[] {
  const seen = new Set<string>()
  const duplicates: string[] = []
  for (const id of optionIds) {
    if (seen.has(id)) {
      if (!duplicates.includes(id)) duplicates.push(id)
    } else {
      seen.add(id)
    }
  }
  return duplicates
}

function classFeaturesAtOrBelow(definition: ClassEngineDefinition, level: number): FeatureDefinition[] {
  const listed = new Set(
    definition.progression.filter((row) => row.level <= level).flatMap((row) => row.featureIds),
  )
  return definition.features.filter((feature) => {
    if (feature.level > level) return false
    if (listed.has(feature.id)) return true
    return feature.grant === 'choice' && feature.level <= level
  })
}

function subclassFeaturesAtOrBelow(
  definition: ClassEngineDefinition,
  subclassId: string | null,
  level: number,
): FeatureDefinition[] {
  const subclass = subclassOf(definition, subclassId)
  if (!subclass) return []
  return subclass.features.filter((feature) => feature.level <= level)
}

/**
 * Features granted at `level` from class, subclass, and completed choices.
 * Improvement features require the base feature to already be granted.
 */
export function resolveFeaturesUnchecked(
  state: CharacterState,
  definition: ClassEngineDefinition,
  atLevel = classLevelNumber(state),
): ResolvedFeature[] {
  const level = Math.max(1, Math.min(20, atLevel))
  const subclassId = primaryClassLevel(state)?.subclassId ?? null
  const granted: FeatureDefinition[] = []
  const grantedIds = new Set<string>()

  function add(feature: FeatureDefinition) {
    if (grantedIds.has(feature.id)) return
    if (feature.grant === 'improvement' && feature.improvesFeatureId) {
      if (!grantedIds.has(feature.improvesFeatureId)) return
      const base = featureById(definition, feature.improvesFeatureId)
      if (base?.choice && !base.choice.deferrable) {
        const picked = selectedIds(state, base.id)
        if (picked.length < base.choice.pick) return
      }
    }
    granted.push(feature)
    grantedIds.add(feature.id)
    for (const extraId of feature.grantsFeatureIds ?? []) {
      const extra = featureById(definition, extraId)
      if (extra) add(extra)
    }
    if (feature.choice) {
      const picked = selectedIds(state, feature.id)
      for (const option of feature.choice.options) {
        if (!picked.includes(option.id)) continue
        if (!optionEligible(option, state, grantedIds)) continue
        for (const extraId of option.grantsFeatureIds ?? []) {
          const extra = featureById(definition, extraId)
          if (extra) add(extra)
        }
      }
    }
  }

  for (const feature of classFeaturesAtOrBelow(definition, level)) {
    add(feature)
  }
  if (subclassId && level >= definition.subclassLevel) {
    for (const feature of subclassFeaturesAtOrBelow(definition, subclassId, level)) {
      add(feature)
    }
  }

  return granted.map((feature) => {
    const source: ResolvedFeature['source'] =
      feature.source === 'subclass' ? 'subclass' : feature.grant === 'choice' ? 'class' : feature.source
    return {
      id: feature.id,
      name: feature.name,
      level: feature.level,
      source,
      subclassId: feature.subclassId,
      grant: feature.grant,
      improvesFeatureId: feature.improvesFeatureId,
      mechanics: featureMechanics(state, feature, grantedIds),
      alwaysPreparedSpells: grantedAlwaysPrepared(state, feature, grantedIds, level),
      grantedCantrips: grantedBonusCantrips(state, feature, grantedIds),
      description: feature.description ?? '',
    }
  })
}

function pickedEligibleOptions(
  state: CharacterState,
  feature: FeatureDefinition,
  grantedIds: Set<string>,
): ChoiceOption[] {
  if (!feature.choice) return []
  const picked = selectedIds(state, feature.id)
  return feature.choice.options.filter(
    (option) => picked.includes(option.id) && optionEligible(option, state, grantedIds),
  )
}

function grantedAlwaysPrepared(
  state: CharacterState,
  feature: FeatureDefinition,
  grantedIds: Set<string>,
  atLevel: number,
): { spellId: string; minClassLevel: number }[] {
  const grants = [...(feature.alwaysPreparedSpells ?? [])]
  for (const option of pickedEligibleOptions(state, feature, grantedIds)) {
    for (const grant of option.alwaysPreparedSpells ?? []) {
      if (grant.minClassLevel <= atLevel && !grants.some((row) => row.spellId === grant.spellId)) {
        grants.push(grant)
      }
    }
  }
  return grants
}

function grantedBonusCantrips(
  state: CharacterState,
  feature: FeatureDefinition,
  grantedIds: Set<string>,
): { spellId: string; minClassLevel: number }[] {
  const grants = [...(feature.grantedCantrips ?? [])]
  for (const option of pickedEligibleOptions(state, feature, grantedIds)) {
    for (const grant of option.grantedCantrips ?? []) {
      if (!grants.some((row) => row.spellId === grant.spellId)) grants.push(grant)
    }
  }
  return grants
}

function featureMechanics(
  state: CharacterState,
  feature: FeatureDefinition,
  grantedIds: Set<string>,
): MechanicRef[] {
  const refs = [...(feature.mechanics ?? [])]
  if (feature.choice) {
    const picked = selectedIds(state, feature.id)
    for (const option of feature.choice.options) {
      if (!picked.includes(option.id)) continue
      if (!optionEligible(option, state, grantedIds)) continue
      refs.push(...(option.mechanics ?? []))
    }
  }
  return refs
}

function subclassChoiceStatus(state: CharacterState, definition: ClassEngineDefinition): ChoiceStatus | null {
  const level = classLevelNumber(state)
  if (level < definition.subclassLevel) return null
  const selected = primaryClassLevel(state)?.subclassId
  const allOptionIds = definition.subclasses.map((row) => row.id)
  const selectedList = selected ? [selected] : []
  const valid = !selected || allOptionIds.includes(selected)
  let kind: ChoiceStatus['kind']
  const reasons: string[] = []
  if (!valid) {
    kind = 'invalid'
    reasons.push(`Subclass "${selected}" is not on this class definition.`)
  } else if (selected) {
    kind = 'completed'
  } else {
    kind = 'required-pending'
    reasons.push('A subclass must be selected.')
  }
  return {
    featureId: SUBCLASS_CHOICE_ID,
    choiceId: SUBCLASS_CHOICE_ID,
    prompt: definition.subclassChoicePrompt ?? 'Choose a subclass',
    pick: 1,
    deferrable: false,
    selected: selectedList,
    eligibleOptionIds: allOptionIds,
    allOptionIds,
    options: definition.subclasses.map((row) => ({
      id: row.id,
      name: row.name,
      description: row.implemented === false ? 'Stored only. This subclass has no automated features yet.' : '',
    })),
    kind,
    reasons,
  }
}

export function resolveChoices(
  state: CharacterState,
  definition: ClassEngineDefinition,
  atLevel = classLevelNumber(state),
): ChoiceStatus[] {
  const level = Math.max(1, Math.min(20, atLevel))
  const features = resolveFeaturesUnchecked(state, definition, level)
  const grantedIds = new Set(features.map((feature) => feature.id))
  const statuses: ChoiceStatus[] = []

  const subclassStatus = subclassChoiceStatus({ ...state, classes: bumpClassLevel(state, level) }, definition)
  if (subclassStatus) statuses.push(subclassStatus)

  for (const feature of allFeatures(definition)) {
    if (!feature.choice) continue
    if (feature.level > level) continue
    if (feature.source === 'subclass') {
      const subclassId = primaryClassLevel(state)?.subclassId
      if (!subclassId || feature.subclassId !== subclassId) continue
      if (level < definition.subclassLevel) continue
    }
    if (feature.grant === 'improvement' && feature.improvesFeatureId && !grantedIds.has(feature.improvesFeatureId)) {
      continue
    }
    statuses.push(choiceStatusFor(state, feature, grantedIds, level))
  }

  return statuses
}

function bumpClassLevel(state: CharacterState, level: number): CharacterState['classes'] {
  const primary = primaryClassLevel(state)
  if (!primary) return state.classes
  return state.classes.map((row, index) => (index === 0 ? { ...row, levels: level } : row))
}

function choiceStatusFor(
  state: CharacterState,
  feature: FeatureDefinition,
  grantedIds: Set<string>,
  classLevel: number,
): ChoiceStatus {
  const choice = feature.choice
  if (!choice) {
    return {
      featureId: feature.id,
      choiceId: feature.id,
      prompt: feature.name,
      pick: 0,
      deferrable: true,
      selected: [],
      eligibleOptionIds: [],
      allOptionIds: [],
      options: [],
      kind: 'completed',
      reasons: [],
    }
  }
  const pick = choicePick(choice, classLevel)
  const selected = selectedIds(state, feature.id)
  const allOptionIds = choice.options.map((option) => option.id)
  const eligibleOptionIds = choice.options
    .filter((option) => optionEligible(option, state, grantedIds))
    .map((option) => option.id)
  const reasons: string[] = []
  const unknown = selected.filter((id) => !allOptionIds.includes(id))
  const ineligible = selected.filter((id) => allOptionIds.includes(id) && !eligibleOptionIds.includes(id))
  const duplicates = duplicateOptionIds(selected)
  if (unknown.length) reasons.push(`Unknown option(s): ${unknown.join(', ')}.`)
  if (duplicates.length) reasons.push(`Duplicate option(s): ${duplicates.join(', ')}.`)
  if (ineligible.length) reasons.push(`Option(s) not currently eligible: ${ineligible.join(', ')}.`)
  if (selected.length > pick) reasons.push(`Selected ${selected.length}; at most ${pick} allowed.`)

  let kind: ChoiceStatus['kind']
  if (reasons.length) {
    kind = 'invalid'
  } else if (selected.length === pick) {
    kind = 'completed'
  } else if (choice.deferrable) {
    kind = 'available'
    if (selected.length === 0) reasons.push('Choice is optional until selected.')
  } else {
    kind = 'required-pending'
    reasons.push(`Select ${pick} option(s).`)
  }

  return {
    featureId: feature.id,
    choiceId: choice.id,
    prompt: choice.prompt,
    pick,
    deferrable: choice.deferrable,
    selected,
    eligibleOptionIds,
    allOptionIds,
    options: choice.options.map((option) => ({
      id: option.id,
      name: option.name,
      description: option.description ?? '',
    })),
    kind,
    reasons,
  }
}

export function requiredPendingChoices(
  state: CharacterState,
  definition: ClassEngineDefinition,
  atLevel = classLevelNumber(state),
): ChoiceStatus[] {
  return resolveChoices(state, definition, atLevel).filter((row) => row.kind === 'required-pending')
}

export function invalidChoices(
  state: CharacterState,
  definition: ClassEngineDefinition,
  atLevel = classLevelNumber(state),
): ChoiceStatus[] {
  return resolveChoices(state, definition, atLevel).filter((row) => row.kind === 'invalid')
}

export function choiceSelectionErrors(
  state: CharacterState,
  definition: ClassEngineDefinition,
  featureId: string,
  optionIds: string[],
): string[] {
  const feature = featureById(definition, featureId)
  if (!feature?.choice) return [`Unknown choice "${featureId}".`]
  if (feature.source === 'subclass') {
    const subclassId = primaryClassLevel(state)?.subclassId
    if (!subclassId || feature.subclassId !== subclassId) {
      return [`Choice "${featureId}" is not available without subclass ${feature.subclassId}.`]
    }
  }
  const grantedIds = new Set(resolveFeaturesUnchecked(state, definition).map((row) => row.id))
  const allOptionIds = feature.choice.options.map((option) => option.id)
  const eligibleOptionIds = feature.choice.options
    .filter((option) => optionEligible(option, state, grantedIds))
    .map((option) => option.id)
  const pick = choicePick(feature.choice, classLevelNumber(state))
  const errors: string[] = []
  const unknown = optionIds.filter((id) => !allOptionIds.includes(id))
  if (unknown.length) errors.push(`Unknown option(s): ${unknown.join(', ')}.`)
  const duplicates = duplicateOptionIds(optionIds)
  if (duplicates.length) errors.push(`Duplicate option(s): ${duplicates.join(', ')}.`)
  const ineligible = optionIds.filter((id) => allOptionIds.includes(id) && !eligibleOptionIds.includes(id))
  if (ineligible.length) errors.push(`Option(s) not currently eligible: ${ineligible.join(', ')}.`)
  if (optionIds.length > pick) {
    errors.push(`Selected ${optionIds.length}; at most ${pick} allowed.`)
  }
  return errors
}

export function selectChoiceUnchecked(
  state: CharacterState,
  featureId: string,
  optionIds: string[],
): CharacterState {
  const primary = primaryClassLevel(state)
  if (!primary) return state
  const classes = state.classes.map((row, index) =>
    index === 0 ? { ...row, choices: { ...row.choices, [featureId]: [...optionIds] } } : row,
  )
  return { ...state, classes }
}

export function selectSubclassUnchecked(
  state: CharacterState,
  subclassId: string | null,
): CharacterState {
  const primary = primaryClassLevel(state)
  if (!primary) return state
  const classes = state.classes.map((row, index) => (index === 0 ? { ...row, subclassId } : row))
  const identity = {
    ...state.identity,
    subclass: subclassId ?? '',
  }
  return { ...state, classes, identity }
}

export function inspectFeatureMechanicsUnchecked(
  state: CharacterState,
  definition: ClassEngineDefinition,
): MechanicInspection[] {
  const features = resolveFeaturesUnchecked(state, definition)
  return inspectMechanics(features.flatMap((feature) => feature.mechanics))
}
