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

/** Stable source ids used by the shared race/background origin-benefit layer. */
export function originBenefitSourceId(kind: 'race' | 'background', id: string): string {
  return `${kind}:${id.trim()}`
}

export const INDEPENDENT_LANGUAGE_SOURCE = 'independent' as const

export type OriginProficiencyGrants = {
  skills?: string[]
  tools?: string[]
  languages?: string[]
}

function uniqueValues(values: string[] = []): string[] {
  return [...new Set(values.map((value) => value.trim()).filter(Boolean))]
}

export function sourcesForLanguage(state: CharacterState, languageId: string): string[] {
  return uniqueSourceIds(state.languageProficiencySources?.[languageId] ?? [])
}

export type ProficiencyCategory = 'skill' | 'tool' | 'language'

/**
 * Shared duplicate check for character creation. An optional source prefix
 * excludes the origin currently being replaced while retaining every other
 * source, including class features and independent/manual entries.
 */
export function hasProficiencyOutsideSource(
  state: CharacterState,
  category: ProficiencyCategory,
  proficiencyId: string,
  excludedSourcePrefix?: string,
): boolean {
  const sources = category === 'skill'
    ? sourcesForSkill(state, proficiencyId)
    : category === 'tool'
      ? sourcesForTool(state, proficiencyId)
      : sourcesForLanguage(state, proficiencyId)
  const recorded = category === 'skill'
    ? Boolean(state.skillProficiency[proficiencyId])
    : category === 'language'
      ? (state.languages ?? []).includes(proficiencyId)
      : sources.length > 0
  if (!sources.length) return recorded
  return sources.some((source) => !excludedSourcePrefix || !source.startsWith(excludedSourcePrefix))
}

/** Add or remove a manually recorded language without disturbing origin grants. */
export function applyIndependentLanguageTick(
  state: CharacterState,
  languageId: string,
  proficient: boolean,
): CharacterState {
  const current = sourcesForLanguage(state, languageId)
  const next = proficient
    ? current.includes(INDEPENDENT_LANGUAGE_SOURCE) ? current : [...current, INDEPENDENT_LANGUAGE_SOURCE]
    : current.filter((id) => id !== INDEPENDENT_LANGUAGE_SOURCE)
  return withLanguageSources(state, languageId, next)
}

/** Add or remove a manually recorded tool proficiency without disturbing origin grants. */
export function applyIndependentToolTick(
  state: CharacterState,
  toolId: string,
  proficient: boolean,
): CharacterState {
  const current = sourcesForTool(state, toolId)
  const next = proficient
    ? current.includes(INDEPENDENT_SKILL_SOURCE) ? current : [...current, INDEPENDENT_SKILL_SOURCE]
    : current.filter((id) => id !== INDEPENDENT_SKILL_SOURCE)
  return withToolProficiencySources(state, toolId, next)
}


function withLanguageSources(state: CharacterState, languageId: string, nextSources: string[]): CharacterState {
  const sources = { ...(state.languageProficiencySources ?? {}) }
  const cleaned = uniqueSourceIds(nextSources)
  if (cleaned.length) sources[languageId] = cleaned
  else delete sources[languageId]
  const languages = uniqueValues(state.languages ?? [])
  if (cleaned.length && !languages.includes(languageId)) languages.push(languageId)
  if (!cleaned.length && !sources[languageId]) {
    // A language with no tracked origin source remains if it was manually recorded.
    const wasOriginTracked = Boolean(state.languageProficiencySources?.[languageId]?.length)
    if (wasOriginTracked) {
      const nextLanguages = languages.filter((id) => id !== languageId)
      const { languageProficiencySources: _removed, ...rest } = state
      return Object.keys(sources).length
        ? { ...rest, languages: nextLanguages, languageProficiencySources: sources }
        : { ...rest, languages: nextLanguages }
    }
  }
  return Object.keys(sources).length
    ? { ...state, languages, languageProficiencySources: sources }
    : { ...state, languages }
}

/**
 * Apply or remove only one race/background's grants. Other origins, class
 * choices and manually recorded proficiencies are retained.
 */
export function applyOriginProficiencyGrants(
  state: CharacterState,
  sourceId: string,
  grants: OriginProficiencyGrants,
): CharacterState {
  let next = state
  for (const skillId of uniqueValues(grants.skills)) {
    let sources = sourcesForSkill(next, skillId)
    if (next.skillProficiency[skillId] && sources.length === 0) sources = [INDEPENDENT_SKILL_SOURCE]
    if (!sources.includes(sourceId)) sources = [...sources, sourceId]
    next = withSkillProficiencySources(next, skillId, sources, true)
  }
  for (const toolId of uniqueValues(grants.tools)) {
    const sources = sourcesForTool(next, toolId)
    next = withToolProficiencySources(next, toolId, sources.includes(sourceId) ? sources : [...sources, sourceId])
  }
  for (const languageId of uniqueValues(grants.languages)) {
    let sources = sourcesForLanguage(next, languageId)
    if ((next.languages ?? []).includes(languageId) && sources.length === 0) {
      sources = [INDEPENDENT_LANGUAGE_SOURCE]
    }
    next = withLanguageSources(next, languageId, sources.includes(sourceId) ? sources : [...sources, sourceId])
  }
  return next
}

export function removeOriginProficiencyGrants(state: CharacterState, sourceId: string): CharacterState {
  let next = state
  for (const [skillId, current] of Object.entries(next.skillProficiencySources ?? {})) {
    if (!current.includes(sourceId)) continue
    const sources = current.filter((id) => id !== sourceId)
    next = withSkillProficiencySources(next, skillId, sources, sources.length > 0)
  }
  for (const [toolId, current] of Object.entries(next.toolProficiencySources ?? {})) {
    if (current.includes(sourceId)) next = withToolProficiencySources(next, toolId, current.filter((id) => id !== sourceId))
  }
  for (const [languageId, current] of Object.entries(next.languageProficiencySources ?? {})) {
    if (current.includes(sourceId)) next = withLanguageSources(next, languageId, current.filter((id) => id !== sourceId))
  }
  return next
}

/** Replace all proficiency grants owned by one origin after a race/background change. */
export function replaceOriginProficiencyGrants(
  state: CharacterState,
  sourceId: string,
  grants: OriginProficiencyGrants,
): CharacterState {
  return applyOriginProficiencyGrants(removeOriginProficiencyGrants(state, sourceId), sourceId, grants)
}
