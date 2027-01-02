import type { CharacterState } from '../../types.ts'
import { resolveSpell, spellIdListIncludes } from '../../data/spellLibrary.ts'
import {
  INDEPENDENT_SKILL_SOURCE,
  sourcesForSkill,
  sourcesForTool,
  withSkillProficiencySources,
  withToolProficiencySources,
} from '../skillProficiencySources.ts'
import { allFeatures, classLevelNumber, featureById, primaryClassLevel, subclassOf } from './definition.ts'
import { inspectMechanics } from './mechanics.ts'
import type {
  ChoiceDefinition,
  ChoiceOption,
  ChoicePrerequisite,
  ChoiceRequirement,
  ChoiceStatus,
  ClassEngineDefinition,
  FeatureDefinition,
  MechanicInspection,
  MechanicRef,
  ResolvedFeature,
} from './types.ts'
import { SUBCLASS_CHOICE_ID } from './types.ts'

const NO_PREREQUISITE: ChoicePrerequisite = { status: 'none', sourceFeatureIds: [], message: '' }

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

function optionGrantsSkill(option: ChoiceOption): boolean {
  return option.grantsSkillProficiency === true
}

function optionGrantsTool(option: ChoiceOption): boolean {
  return option.grantsToolProficiency === true
}

function skillsGrantedByChoices(state: CharacterState, definition: ClassEngineDefinition): Set<string> {
  const granted = new Set<string>()
  for (const feature of allFeatures(definition)) {
    if (!feature.choice) continue
    const selected = selectedIds(state, feature.id)
    for (const option of feature.choice.options) {
      if (optionGrantsSkill(option) && selected.includes(option.id)) granted.add(option.id)
    }
  }
  return granted
}

function toolProficiencyGranted(
  definition: ClassEngineDefinition,
  grantedIds: Set<string>,
  toolId: string,
): boolean {
  for (const feature of allFeatures(definition)) {
    if (!grantedIds.has(feature.id)) continue
    for (const mechanic of feature.mechanics ?? []) {
      if (mechanic.mechanicId !== 'grant-proficiency') continue
      const list = mechanic.params?.proficiencies
      if (Array.isArray(list) && list.includes(toolId)) return true
    }
  }
  return false
}

function requirementMet(
  requirement: ChoiceRequirement,
  state: CharacterState,
  definition: ClassEngineDefinition,
  grantedIds: Set<string>,
  grantedSkills: Set<string>,
): boolean {
  const level = classLevelNumber(state)
  if (requirement.kind === 'class-level') return level >= requirement.min
  if (requirement.kind === 'feature') return grantedIds.has(requirement.featureId)
  if (requirement.kind === 'skill-proficiency') {
    return Boolean(state.skillProficiency[requirement.skillId]) || grantedSkills.has(requirement.skillId)
  }
  if (requirement.kind === 'tool-proficiency') {
    return toolProficiencyGranted(definition, grantedIds, requirement.toolId)
  }
  if (requirement.kind === 'in-spellbook') {
    return spellIdListIncludes(state.spellbookIds, requirement.spellId)
  }
  if (requirement.kind === 'known-cantrip') {
    if (spellIdListIncludes(state.knownCantripIds, requirement.spellId)) return true
    for (const feature of allFeatures(definition)) {
      if (!grantedIds.has(feature.id)) continue
      if (feature.grantedCantrips?.some((grant) => grant.spellId === requirement.spellId)) return true
      if (!feature.choice) continue
      const pickedForFeature = selectedIds(state, feature.id)
      for (const option of feature.choice.options) {
        if (!pickedForFeature.includes(option.id)) continue
        if (option.grantedCantrips?.some((grant) => grant.spellId === requirement.spellId)) return true
      }
    }
    return false
  }
  const picked = selectedIds(state, requirement.featureId)
  return picked.includes(requirement.optionId)
}

function optionAlreadyGrantedByOrigin(
  option: ChoiceOption,
  state: CharacterState,
  currentFeatureId: string,
): boolean {
  const currentSelection = selectedIds(state, currentFeatureId)
  if (currentSelection.includes(option.id)) return false
  const isOriginSource = (source: string) => source.startsWith('race:') || source.startsWith('background:')
  if (option.grantsSkillProficiency) {
    const sources = sourcesForSkill(state, option.id)
    return sources.length ? sources.some(isOriginSource) : Boolean(state.skillProficiency[option.id])
  }
  if (option.grantsToolProficiency) {
    return sourcesForTool(state, option.id).some(isOriginSource)
  }
  return false
}

function optionEligible(
  option: ChoiceOption,
  state: CharacterState,
  definition: ClassEngineDefinition,
  grantedIds: Set<string>,
  grantedSkills: Set<string>,
): boolean {
  return (option.requires ?? []).every((requirement) =>
    requirementMet(requirement, state, definition, grantedIds, grantedSkills),
  )
}

export function remainingChoicePicks(choice: ChoiceStatus): number {
  return Math.max(0, choice.pick - choice.selected.length)
}

export function choiceIsCompletable(choice: ChoiceStatus): boolean {
  if (choice.kind === 'completed') return false
  if (choice.kind === 'invalid') return choice.eligibleOptionIds.length >= choice.pick
  const remaining = remainingChoicePicks(choice)
  if (remaining <= 0) return false
  return choice.eligibleOptionIds.length >= remaining
}

function featureIdsThatGrantSkill(definition: ClassEngineDefinition, skillId: string, exceptFeatureId: string): string[] {
  const ids: string[] = []
  for (const feature of allFeatures(definition)) {
    if (feature.id === exceptFeatureId || !feature.choice) continue
    if (feature.choice.options.some((option) => optionGrantsSkill(option) && option.id === skillId)) {
      ids.push(feature.id)
    }
  }
  return ids
}

function annotatePrerequisite(
  status: ChoiceStatus,
  definition: ClassEngineDefinition,
): ChoiceStatus {
  if (status.choiceId === SUBCLASS_CHOICE_ID) {
    return { ...status, prerequisite: NO_PREREQUISITE }
  }
  const feature = featureById(definition, status.featureId)
  if (!feature?.choice || status.kind === 'completed' || status.kind === 'available') {
    return { ...status, prerequisite: NO_PREREQUISITE }
  }
  if (choiceIsCompletable(status)) {
    return { ...status, prerequisite: { status: 'ready', sourceFeatureIds: [], message: '' } }
  }
  const sources = new Set<string>()
  for (const option of feature.choice.options) {
    if (status.eligibleOptionIds.includes(option.id)) continue
    for (const requirement of option.requires ?? []) {
      if (requirement.kind !== 'skill-proficiency') continue
      for (const sourceId of featureIdsThatGrantSkill(definition, requirement.skillId, status.featureId)) {
        sources.add(sourceId)
      }
    }
  }
  if (sources.size) {
    const prompts = [...sources].map((id) => {
      const source = featureById(definition, id)
      return source?.choice?.prompt ?? source?.name ?? id
    })
    return {
      ...status,
      prerequisite: {
        status: 'awaiting-choice',
        sourceFeatureIds: [...sources],
        message: `Complete ${prompts.join('; ')} first.`,
      },
    }
  }
  return {
    ...status,
    prerequisite: {
      status: 'unsatisfied',
      sourceFeatureIds: [],
      message: 'Required proficiencies are not available from a legitimate choice yet.',
    },
  }
}

export function orderChoicesByPrerequisites(choices: ChoiceStatus[]): ChoiceStatus[] {
  const byId = new Map(choices.map((choice) => [choice.featureId, choice]))
  const result: ChoiceStatus[] = []
  const visiting = new Set<string>()
  const visited = new Set<string>()
  function visit(id: string) {
    const choice = byId.get(id)
    if (!choice || visited.has(id)) return
    if (visiting.has(id)) {
      visited.add(id)
      result.push(choice)
      return
    }
    visiting.add(id)
    for (const sourceId of choice.prerequisite.sourceFeatureIds) visit(sourceId)
    visiting.delete(id)
    visited.add(id)
    result.push(choice)
  }
  for (const choice of choices) visit(choice.featureId)
  return result
}

export function syncGrantedSkillProficiencies(
  state: CharacterState,
  definition: ClassEngineDefinition,
  featureId: string,
  previousIds: string[],
  nextIds: string[],
): CharacterState {
  const feature = featureById(definition, featureId)
  if (!feature?.choice) return state
  const granting = new Set(feature.choice.options.filter(optionGrantsSkill).map((option) => option.id))
  const grantingTools = new Set(feature.choice.options.filter(optionGrantsTool).map((option) => option.id))
  let next = state
  const remainingGrants = skillsGrantedByChoices(state, definition)

  if (granting.size) {
    for (const id of previousIds) {
      if (!granting.has(id) || nextIds.includes(id)) continue
      const remaining = sourcesForSkill(next, id).filter((source) => source !== featureId)
      const keep = remaining.length > 0 || remainingGrants.has(id)
      next = withSkillProficiencySources(next, id, remaining, keep)
    }

    for (const id of nextIds) {
      if (!granting.has(id)) continue
      let sources = sourcesForSkill(next, id)
      const alreadyFromThis = sources.includes(featureId)
      if (next.skillProficiency[id] && !alreadyFromThis && !sources.length) {
        sources = [INDEPENDENT_SKILL_SOURCE]
      }
      if (!sources.includes(featureId)) sources = [...sources, featureId]
      next = withSkillProficiencySources(next, id, sources, true)
    }
  }

  if (grantingTools.size) {
    for (const id of previousIds) {
      if (!grantingTools.has(id) || nextIds.includes(id)) continue
      const remaining = sourcesForTool(next, id).filter((source) => source !== featureId)
      next = withToolProficiencySources(next, id, remaining)
    }
    for (const id of nextIds) {
      if (!grantingTools.has(id)) continue
      let sources = sourcesForTool(next, id)
      if (!sources.includes(featureId)) sources = [...sources, featureId]
      next = withToolProficiencySources(next, id, sources)
    }
  }

  if (feature.choice.replaceableWhen === 'transmuter-stone') {
    next = { ...next, transmuterStoneChangeOpen: false }
  }

  if (featureId === 'warlock-ancient-secrets-rituals') {
    const extras = (next.bookOfAncientSecretsIds ?? []).filter((id) => !previousIds.includes(id))
    const merged = [...new Set([...nextIds, ...extras])]
    if (merged.length) next = { ...next, bookOfAncientSecretsIds: merged }
    else {
      const { bookOfAncientSecretsIds: _removed, ...rest } = next
      next = rest
    }
  }

  return next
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
  const grantedSkills = skillsGrantedByChoices(state, definition)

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
        if (!optionEligible(option, state, definition, grantedIds, grantedSkills)) continue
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
      mechanics: featureMechanics(state, definition, feature, grantedIds, grantedSkills),
      alwaysPreparedSpells: grantedAlwaysPrepared(state, definition, feature, grantedIds, grantedSkills, level),
      grantedCantrips: grantedBonusCantrips(state, definition, feature, grantedIds, grantedSkills),
      extraListSpells: grantedExtraListSpells(state, definition, feature, grantedIds, grantedSkills, level),
      description: feature.description ?? '',
    }
  })
}

function pickedEligibleOptions(
  state: CharacterState,
  definition: ClassEngineDefinition,
  feature: FeatureDefinition,
  grantedIds: Set<string>,
  grantedSkills: Set<string>,
): ChoiceOption[] {
  if (!feature.choice) return []
  const picked = selectedIds(state, feature.id)
  return expandedChoiceOptions(state, feature.choice).filter(
    (option) =>
      picked.includes(option.id) && optionEligible(option, state, definition, grantedIds, grantedSkills),
  )
}

function grantedAlwaysPrepared(
  state: CharacterState,
  definition: ClassEngineDefinition,
  feature: FeatureDefinition,
  grantedIds: Set<string>,
  grantedSkills: Set<string>,
  atLevel: number,
): { spellId: string; minClassLevel: number }[] {
  const grants = [...(feature.alwaysPreparedSpells ?? [])]
  for (const option of pickedEligibleOptions(state, definition, feature, grantedIds, grantedSkills)) {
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
  definition: ClassEngineDefinition,
  feature: FeatureDefinition,
  grantedIds: Set<string>,
  grantedSkills: Set<string>,
): { spellId: string; minClassLevel: number }[] {
  const grants = [...(feature.grantedCantrips ?? [])]
  for (const option of pickedEligibleOptions(state, definition, feature, grantedIds, grantedSkills)) {
    for (const grant of option.grantedCantrips ?? []) {
      if (!grants.some((row) => row.spellId === grant.spellId)) grants.push(grant)
    }
  }
  return grants
}

function grantedExtraListSpells(
  state: CharacterState,
  definition: ClassEngineDefinition,
  feature: FeatureDefinition,
  grantedIds: Set<string>,
  grantedSkills: Set<string>,
  atLevel: number,
): { spellId: string; minClassLevel: number }[] {
  const grants = [...(feature.extraListSpells ?? [])]
  for (const option of pickedEligibleOptions(state, definition, feature, grantedIds, grantedSkills)) {
    for (const grant of option.alwaysPreparedSpells ?? []) {
      if (grant.minClassLevel <= atLevel && !grants.some((row) => row.spellId === grant.spellId)) {
        grants.push(grant)
      }
    }
  }
  return grants.filter((grant) => grant.minClassLevel <= atLevel)
}

function featureMechanics(
  state: CharacterState,
  definition: ClassEngineDefinition,
  feature: FeatureDefinition,
  grantedIds: Set<string>,
  grantedSkills: Set<string>,
): MechanicRef[] {
  const refs = [...(feature.mechanics ?? [])]
  if (feature.choice) {
    const picked = selectedIds(state, feature.id)
    for (const option of feature.choice.options) {
      if (!picked.includes(option.id)) continue
      if (!optionEligible(option, state, definition, grantedIds, grantedSkills)) continue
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
    prerequisite: NO_PREREQUISITE,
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
  const grantedSkills = skillsGrantedByChoices(state, definition)

  const subclassStatus = subclassChoiceStatus({ ...state, classes: bumpClassLevel(state, level) }, definition)
  if (subclassStatus) statuses.push(subclassStatus)

  for (const feature of allFeatures(definition)) {
    if (!feature.choice) continue
    if (feature.level > level) continue
    if (!grantedIds.has(feature.id)) continue
    if (feature.source === 'subclass') {
      const subclassId = primaryClassLevel(state)?.subclassId
      if (!subclassId || feature.subclassId !== subclassId) continue
      if (level < definition.subclassLevel) continue
    }
    if (feature.grant === 'improvement' && feature.improvesFeatureId && !grantedIds.has(feature.improvesFeatureId)) {
      continue
    }
    statuses.push(choiceStatusFor(state, definition, feature, grantedIds, grantedSkills, level))
  }

  return orderChoicesByPrerequisites(statuses.map((status) => annotatePrerequisite(status, definition)))
}

function bumpClassLevel(state: CharacterState, level: number): CharacterState['classes'] {
  const primary = primaryClassLevel(state)
  if (!primary) return state.classes
  return state.classes.map((row, index) => (index === 0 ? { ...row, levels: level } : row))
}

function excludedOptionIds(state: CharacterState, choice: ChoiceDefinition, currentFeatureId: string): Set<string> {
  const excluded = new Set<string>()
  for (const featureId of choice.excludeSelectedFromFeatureIds ?? []) {
    if (featureId === currentFeatureId) continue
    for (const id of selectedIds(state, featureId)) excluded.add(id)
  }
  return excluded
}

function expandedChoiceOptions(
  state: CharacterState,
  choice: ChoiceDefinition,
): ChoiceOption[] {
  const options = [...choice.options]
  const level = choice.includeSpellbookSpellsOfLevel
  if (level == null) return options
  const seen = new Set(options.map((option) => option.id))
  for (const spellId of state.spellbookIds ?? []) {
    if (seen.has(spellId)) continue
    const spell = resolveSpell(state, spellId)
    if (!spell || spell.level !== level) continue
    seen.add(spellId)
    options.push({
      id: spell.id,
      name: `${spell.name}${spell.school ? ` (${spell.school})` : ''}`,
      description: 'Must already be in your spellbook.',
      requires: [{ kind: 'in-spellbook', spellId: spell.id }],
      alwaysPreparedSpells: choice.alwaysPreparedSelectedSpells
        ? [{ spellId: spell.id, minClassLevel: 20 }]
        : undefined,
    })
  }
  return options
}

function existingSheetWithoutClassSkillPick(state: CharacterState): boolean {
  return state.identity.level > 1 || (state.progression.history?.length ?? 0) > 0
}

function choiceStatusFor(
  state: CharacterState,
  definition: ClassEngineDefinition,
  feature: FeatureDefinition,
  grantedIds: Set<string>,
  grantedSkills: Set<string>,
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
      prerequisite: NO_PREREQUISITE,
    }
  }
  const pick = choicePick(choice, classLevel)
  const selected = selectedIds(state, feature.id)
  const options = expandedChoiceOptions(state, choice)
  const excluded = excludedOptionIds(state, choice, feature.id)
  const allOptionIds = options.map((option) => option.id)
  const eligibleOptionIds = options
    .filter((option) => !excluded.has(option.id))
    .filter((option) => !optionAlreadyGrantedByOrigin(option, state, feature.id))
    .filter((option) => optionEligible(option, state, definition, grantedIds, grantedSkills))
    .map((option) => option.id)
  const reasons: string[] = []
  const unknown = selected.filter((id) => !allOptionIds.includes(id))
  const ineligible = selected.filter((id) => allOptionIds.includes(id) && !eligibleOptionIds.includes(id))
  const duplicates = duplicateOptionIds(selected)
  if (unknown.length) reasons.push(`Unknown option(s): ${unknown.join(', ')}.`)
  if (duplicates.length) reasons.push(`Duplicate option(s): ${duplicates.join(', ')}.`)
  if (ineligible.length) reasons.push(`Option(s) not currently eligible: ${ineligible.join(', ')}.`)
  if (selected.length > pick) reasons.push(`Selected ${selected.length}; at most ${pick} allowed.`)

  const grandfatherClassSkills =
    choice.id === 'class-skills' &&
    selected.length === 0 &&
    existingSheetWithoutClassSkillPick(state)

  let kind: ChoiceStatus['kind']
  if (reasons.length) {
    kind = 'invalid'
  } else if (selected.length === pick) {
    kind = 'completed'
  } else if (choice.deferrable || grandfatherClassSkills) {
    kind = 'available'
    if (selected.length === 0) {
      reasons.push(
        grandfatherClassSkills
          ? 'Existing skill ticks were kept. This class-skill pick was not invented for you.'
          : 'Choice is optional until selected.',
      )
    }
  } else {
    kind = 'required-pending'
    reasons.push(`Select ${pick} option(s).`)
  }

  return {
    featureId: feature.id,
    choiceId: choice.id,
    prompt: choice.prompt,
    pick,
    deferrable: choice.deferrable || grandfatherClassSkills,
    selected,
    eligibleOptionIds,
    allOptionIds,
    options: options.map((option) => ({
      id: option.id,
      name: option.name,
      description: option.description ?? '',
    })),
    kind,
    reasons,
    prerequisite: NO_PREREQUISITE,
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
  const level = classLevelNumber(state)
  if (feature.level > level) {
    return [`${feature.name} is not available until class level ${feature.level}.`]
  }
  if (feature.source === 'subclass' && level < definition.subclassLevel) {
    return [`Subclass features are not available before level ${definition.subclassLevel}.`]
  }
  const grantedIds = new Set(resolveFeaturesUnchecked(state, definition).map((row) => row.id))
  if (!grantedIds.has(feature.id)) {
    return [`Choice "${featureId}" is not granted at the current class level.`]
  }
  const grantedSkills = skillsGrantedByChoices(state, definition)
  const options = expandedChoiceOptions(state, feature.choice)
  const excluded = excludedOptionIds(state, feature.choice, featureId)
  const allOptionIds = options.map((option) => option.id)
  const eligibleOptionIds = options
    .filter((option) => !excluded.has(option.id))
    .filter((option) => !optionAlreadyGrantedByOrigin(option, state, featureId))
    .filter((option) => optionEligible(option, state, definition, grantedIds, grantedSkills))
    .map((option) => option.id)
  const pick = choicePick(feature.choice, level)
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
  const current = selectedIds(state, featureId)
  if (
    feature.choice.replaceableWhen === 'transmuter-stone' &&
    current.length === pick &&
    optionIds.join('|') !== current.join('|') &&
    state.transmuterStoneChangeOpen !== true
  ) {
    errors.push(
      'You may change the Transmuter’s Stone after you cast a transmutation spell of 1st level or higher while the stone is on your person.',
    )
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

/**
 * Existing sheets created before class-skill choices existed must not be
 * blocked on level-up. Record a completed pick from already-ticked skills when
 * those ticks already cover the pick. Never invent the first class-list options.
 */
export function seedMissingClassSkillChoices(
  state: CharacterState,
  definition: ClassEngineDefinition,
): CharacterState {
  const primary = primaryClassLevel(state)
  if (!primary) return state
  const existing = existingSheetWithoutClassSkillPick(state)
  if (!existing) return state
  let choices = { ...primary.choices }
  let changed = false
  for (const feature of allFeatures(definition)) {
    const choice = feature.choice
    if (!choice || choice.id !== 'class-skills') continue
    if ((choices[feature.id] ?? []).length) continue
    const pick = choicePick(choice, classLevelNumber(state))
    if (pick <= 0) continue
    const fromTicks = choice.options
      .filter((option) => Boolean(state.skillProficiency[option.id]))
      .map((option) => option.id)
    if (fromTicks.length < pick) continue
    choices = { ...choices, [feature.id]: fromTicks.slice(0, pick) }
    changed = true
  }
  if (!changed) return state
  return {
    ...state,
    classes: state.classes.map((row, index) => (index === 0 ? { ...row, choices } : row)),
  }
}
