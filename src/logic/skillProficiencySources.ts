import type { CharacterState } from '../types.ts'

/** Sheet tick already present on the character, independent of class choices. */
export const INDEPENDENT_SKILL_SOURCE = 'independent' as const

function uniqueSourceIds(list: string[]): string[] {
  const seen = new Set<string>()
  const out: string[] = []
  for (const id of list) {
    if (!id || seen.has(id)) continue
    seen.add(id)
    out.push(id)
  }
  return out
}

export function sourcesForSkill(state: CharacterState, skillId: string): string[] {
  return uniqueSourceIds(state.skillProficiencySources?.[skillId] ?? [])
}

export function withSkillProficiencySources(
  state: CharacterState,
  skillId: string,
  nextSources: string[],
  proficient: boolean,
): CharacterState {
  const skillProficiency = { ...state.skillProficiency, [skillId]: proficient }
  const sources = { ...(state.skillProficiencySources ?? {}) }
  const cleaned = uniqueSourceIds(nextSources)
  if (cleaned.length) sources[skillId] = cleaned
  else delete sources[skillId]
  if (Object.keys(sources).length) {
    return { ...state, skillProficiency, skillProficiencySources: sources }
  }
  const { skillProficiencySources: _removed, ...rest } = state
  return { ...rest, skillProficiency }
}

export function sourcesForTool(state: CharacterState, toolId: string): string[] {
  return uniqueSourceIds(state.toolProficiencySources?.[toolId] ?? [])
}

export function withToolProficiencySources(
  state: CharacterState,
  toolId: string,
  nextSources: string[],
): CharacterState {
  const sources = { ...(state.toolProficiencySources ?? {}) }
  const cleaned = uniqueSourceIds(nextSources)
  if (cleaned.length) sources[toolId] = cleaned
  else delete sources[toolId]
  if (Object.keys(sources).length) {
    return { ...state, toolProficiencySources: sources }
  }
  const { toolProficiencySources: _removed, ...rest } = state
  return rest
}

/** Character-tab tick: add or remove only the independent source. */
export function applyIndependentSkillTick(
  state: CharacterState,
  skillId: string,
  proficient: boolean,
): CharacterState {
  const current = sourcesForSkill(state, skillId)
  if (proficient) {
    const next = current.includes(INDEPENDENT_SKILL_SOURCE)
      ? current
      : [...current, INDEPENDENT_SKILL_SOURCE]
    return withSkillProficiencySources(state, skillId, next, true)
  }
  const next = current.filter((id) => id !== INDEPENDENT_SKILL_SOURCE)
  return withSkillProficiencySources(state, skillId, next, next.length > 0)
}
