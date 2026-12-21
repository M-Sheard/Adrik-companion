import { BACKGROUND_CHOICE_OPTIONS, backgroundDefinition2014, type BackgroundChoicePool } from '../data/backgroundCatalog2014.ts'
import { EQUIPMENT_CATALOG, type EquipmentCatalogEntry } from '../data/equipmentCatalog.ts'
import { inventoryFromCatalog } from './equipmentCatalog.ts'
import type { Equipment } from '../types.ts'
import { RULESET_2014_5E, type CharacterState } from '../types.ts'
import {
  originBenefitSourceId,
  applyOriginProficiencyGrants,
  replaceOriginProficiencyGrants,
  removeOriginProficiencyGrants,
  sourcesForTool,
} from './skillProficiencySources.ts'

export const SKILL_IDS_2014 = [
  'acrobatics', 'animal-handling', 'arcana', 'athletics', 'deception', 'history',
  'insight', 'intimidation', 'investigation', 'medicine', 'nature', 'perception',
  'performance', 'persuasion', 'religion', 'sleight-of-hand', 'stealth', 'survival',
] as const

export const TOOL_PROFICIENCY_IDS_2014 = [
  'alchemists-supplies', 'brewers-supplies', 'calligraphers-supplies', 'carpenters-tools',
  'cartographers-tools', 'cobblers-tools', 'cooks-utensils', 'glassblowers-tools',
  'jewelers-tools', 'leatherworkers-tools', 'masons-tools', 'painters-supplies',
  'potters-tools', 'smiths-tools', 'tinkers-tools', 'weavers-tools', 'woodcarvers-tools',
  'dice-set', 'dragonchess-set', 'playing-card-set', 'land-vehicles', 'water-vehicles', 'navigator-tools', 'disguise-kit',
  'forgery-kit', 'herbalism-kit', 'poisoners-kit', 'thieves-tools',
  'bagpipes', 'drum', 'dulcimer', 'flute', 'lute', 'lyre', 'horn', 'pan-flute', 'shawm', 'viol',
] as const

export const LANGUAGE_OPTIONS_2014 = [
  'abyssal', 'celestial', 'common', 'deep-speech', 'draconic', 'dwarvish', 'elvish',
  'giant', 'gnomish', 'goblin', 'halfling', 'infernal', 'orc', 'primordial',
  'sylvan', 'undercommon',
] as const

export type BackgroundChoiceSelections = Record<string, string[]>
export type BackgroundReplacementSelections = {
  skills?: Record<string, string>
  tools?: Record<string, string>
  languages?: Record<string, string>
}
export type BackgroundApplicationInput = {
  backgroundId: string
  choices?: BackgroundChoiceSelections
  replacements?: BackgroundReplacementSelections
}
export type BackgroundApplicationResult =
  | { ok: true; state: CharacterState; grantedSkills: string[]; grantedTools: string[]; grantedLanguages: string[] }
  | { ok: false; errors: string[] }

function unique(values: string[]): string[] {
  return [...new Set(values)]
}

function choiceOptions(pool: BackgroundChoicePool): readonly string[] {
  return pool === 'languages' ? LANGUAGE_OPTIONS_2014 : BACKGROUND_CHOICE_OPTIONS[pool]
}

/** Validate every selectable background benefit before changing the character. */
export function validateBackgroundApplication(
  state: CharacterState,
  input: BackgroundApplicationInput,
): string[] {
  const background = backgroundDefinition2014(input.backgroundId)
  if (!background) return [`Unknown 2014 background: ${input.backgroundId}`]
  const errors: string[] = []
  // Remove the previous background's grants before resolving duplicates.
  const previousBackgroundId = state.originSelections?.backgroundId
  const cleanState = previousBackgroundId
    ? removeOriginProficiencyGrants(state, originBenefitSourceId('background', previousBackgroundId))
    : state

  for (const choice of background.choices) {
    const selected = unique((input.choices?.[choice.id] ?? []).map((id) => id.trim().toLowerCase()).filter(Boolean))
    if (selected.length !== choice.count) {
      errors.push(`${background.name}: ${choice.label} requires exactly ${choice.count} selection(s).`)
      continue
    }
    const allowed = choiceOptions(choice.pool)
    if (selected.some((id) => !allowed.includes(id))) {
      errors.push(`${background.name}: ${choice.label} contains an invalid option.`)
    }
  }

  const languageReplacements = input.replacements?.languages ?? {}
  const selectedLanguages = background.choices
    .filter((choice) => choice.kind === 'language')
    .flatMap((choice) => input.choices?.[choice.id] ?? [])
  const usedLanguageReplacements = new Set<string>()
  for (const languageId of selectedLanguages) {
    if (!(cleanState.languages ?? []).includes(languageId)) continue
    const replacement = languageReplacements[languageId]?.trim().toLowerCase()
    if (!replacement) {
      errors.push(`${background.name}: ${languageId} is already known; choose a different language.`)
      continue
    }
    if (!(LANGUAGE_OPTIONS_2014 as readonly string[]).includes(replacement) || (cleanState.languages ?? []).includes(replacement)) {
      errors.push(`${background.name}: the replacement for ${languageId} must be a language you do not already know.`)
    }
    if (selectedLanguages.includes(replacement) || usedLanguageReplacements.has(replacement)) {
      errors.push(`${background.name}: a replacement language can only be used once and cannot duplicate another background language choice.`)
    }
    usedLanguageReplacements.add(replacement)
  }

  const skillReplacements = input.replacements?.skills ?? {}
  const usedSkillReplacements = new Set<string>()
  for (const skillId of background.skillProficiencies) {
    if (!cleanState.skillProficiency[skillId]) continue
    const replacement = skillReplacements[skillId]?.trim().toLowerCase()
    if (!replacement) {
      errors.push(`${background.name}: ${skillId} is already proficient; choose a different skill.`)
      continue
    }
    if (!(SKILL_IDS_2014 as readonly string[]).includes(replacement) || cleanState.skillProficiency[replacement]) {
      errors.push(`${background.name}: the replacement for ${skillId} must be a valid skill you are not already proficient in.`)
    }
    if (background.skillProficiencies.includes(replacement)) {
      errors.push(`${background.name}: ${replacement} is already granted by this background and cannot be used as a replacement.`)
    }
    if (usedSkillReplacements.has(replacement)) {
      errors.push(`${background.name}: a replacement skill can only be used once.`)
    }
    usedSkillReplacements.add(replacement)
  }

  const toolReplacements = input.replacements?.tools ?? {}
  const selectedTools = background.toolProficiencies.concat(
    ...background.choices.filter((choice) => choice.kind === 'tool')
      .flatMap((choice) => input.choices?.[choice.id] ?? []),
  )
  const usedToolReplacements = new Set<string>()
  for (const toolId of selectedTools) {
    if (!sourcesForTool(cleanState, toolId).length) continue
    const replacement = toolReplacements[toolId]?.trim().toLowerCase()
    if (!replacement) {
      errors.push(`${background.name}: ${toolId} is already proficient; choose a different tool proficiency.`)
      continue
    }
    const validTool = (TOOL_PROFICIENCY_IDS_2014 as readonly string[]).includes(replacement)
    if (!validTool || sourcesForTool(cleanState, replacement).length) {
      errors.push(`${background.name}: the replacement for ${toolId} must be a valid tool proficiency you do not already have.`)
    }
    if (selectedTools.includes(replacement)) {
      errors.push(`${background.name}: ${replacement} is already granted by this background and cannot be used as a replacement.`)
    }
    if (usedToolReplacements.has(replacement)) {
      errors.push(`${background.name}: a replacement tool proficiency can only be used once.`)
    }
    usedToolReplacements.add(replacement)
  }
  return errors
}

export function applyBackgroundSelection(
  state: CharacterState,
  ruleset: string,
  input: BackgroundApplicationInput,
): BackgroundApplicationResult {
  if (ruleset !== RULESET_2014_5E) return { ok: false, errors: ['2014 SRD backgrounds cannot be applied to a different ruleset.'] }
  const errors = validateBackgroundApplication(state, input)
  if (errors.length) return { ok: false, errors }
  const background = backgroundDefinition2014(input.backgroundId)!
  const sourceId = originBenefitSourceId('background', background.id)
  const previousBackgroundId = state.originSelections?.backgroundId
  const clean = previousBackgroundId
    ? removeOriginProficiencyGrants(state, originBenefitSourceId('background', previousBackgroundId))
    : state

  const skills = background.skillProficiencies.map((skillId) => {
    const replacement = clean.skillProficiency[skillId]
      ? input.replacements?.skills?.[skillId]?.trim().toLowerCase()
      : undefined
    return replacement || skillId
  })
  const fixedTools = background.toolProficiencies.map((toolId) => {
    const replacement = sourcesForTool(clean, toolId).length
      ? input.replacements?.tools?.[toolId]?.trim().toLowerCase()
      : undefined
    return replacement || toolId
  })
  const choiceTools = background.choices
    .filter((choice) => choice.kind === 'tool')
    .flatMap((choice) => input.choices?.[choice.id] ?? [])
    .map((toolId) => {
      const replacement = sourcesForTool(clean, toolId).length
        ? input.replacements?.tools?.[toolId]?.trim().toLowerCase()
        : undefined
      return replacement || toolId
    })
  const languages = background.choices
    .filter((choice) => choice.kind === 'language')
    .flatMap((choice) => input.choices?.[choice.id] ?? [])
    .map((languageId) => {
      const replacement = (clean.languages ?? []).includes(languageId)
        ? input.replacements?.languages?.[languageId]?.trim().toLowerCase()
        : undefined
      return replacement || languageId
    })
  const grantedSkills = unique(skills)
  const grantedTools = unique([...fixedTools, ...choiceTools])
  const grantedLanguages = unique(languages)
  const granted = replaceOriginProficiencyGrants(clean, sourceId, {
    skills: grantedSkills,
    tools: grantedTools,
    languages: grantedLanguages,
  })
  const previousOrigins = state.originSelections ?? { raceId: null, backgroundId: null }
  const next: CharacterState = {
    ...granted,
    originSelections: { ...previousOrigins, backgroundId: background.id },
    originChoiceSelections: {
      ...(granted.originChoiceSelections ?? {}),
      background: Object.fromEntries([
        ...Object.entries(input.choices ?? {}).map(([key, values]) => [key, unique(values.map((value) => value.trim().toLowerCase()))] as [string, string[]]),
        ...Object.entries(input.replacements?.skills ?? {}).map(([key, value]) => [`replace:skill:${key}`, [value.trim().toLowerCase()]] as [string, string[]]),
        ...Object.entries(input.replacements?.tools ?? {}).map(([key, value]) => [`replace:tool:${key}`, [value.trim().toLowerCase()]] as [string, string[]]),
        ...Object.entries(input.replacements?.languages ?? {}).map(([key, value]) => [`replace:language:${key}`, [value.trim().toLowerCase()]] as [string, string[]]),
      ]),
    },
  }
  return { ok: true, state: next, grantedSkills, grantedTools, grantedLanguages }
}


export const CUSTOM_BACKGROUND_TOOL_OPTIONS_2014 = TOOL_PROFICIENCY_IDS_2014.filter((id) => id !== 'poisoners-kit')

export type CustomBackgroundApplicationInput = {
  skills: string[]
  toolAndLanguageProficiencies: string[]
}

/** Apply the 2014 custom-background option: two skills and two tools/languages in any combination. */
export function applyCustomBackgroundSelection(
  state: CharacterState,
  ruleset: string,
  input: CustomBackgroundApplicationInput,
): BackgroundApplicationResult {
  if (ruleset !== RULESET_2014_5E) return { ok: false, errors: ['2014 custom backgrounds cannot be applied to a different ruleset.'] }
  const skills = unique((input.skills ?? []).map((id) => id.trim().toLowerCase()).filter(Boolean))
  const grants = unique((input.toolAndLanguageProficiencies ?? []).map((id) => id.trim().toLowerCase()).filter(Boolean))
  const errors: string[] = []
  if (skills.length !== 2) errors.push('Custom background: choose exactly two different skills.')
  if (grants.length !== 2) errors.push('Custom background: choose exactly two different tool proficiencies and/or languages.')
  for (const skill of skills) {
    if (!(SKILL_IDS_2014 as readonly string[]).includes(skill)) errors.push(`Custom background: ${skill} is not a valid skill.`)
  }
  const tools = grants.filter((id) => id.startsWith('tool:')).map((id) => id.slice(5))
  const languages = grants.filter((id) => id.startsWith('language:')).map((id) => id.slice(9))
  if (tools.length + languages.length !== grants.length) errors.push('Custom background: each proficiency choice must be a tool or language.')
  for (const tool of tools) {
    if (!(CUSTOM_BACKGROUND_TOOL_OPTIONS_2014 as readonly string[]).includes(tool)) errors.push(`Custom background: ${tool} is not an available background tool proficiency.`)
  }
  for (const language of languages) {
    if (!(LANGUAGE_OPTIONS_2014 as readonly string[]).includes(language)) errors.push(`Custom background: ${language} is not a valid language.`)
  }
  const previousBackgroundId = state.originSelections?.backgroundId
  const clean = previousBackgroundId
    ? removeOriginProficiencyGrants(state, originBenefitSourceId('background', previousBackgroundId))
    : state
  for (const skill of skills) {
    if (clean.skillProficiency[skill]) errors.push(`Custom background: ${skill} is already proficient; choose a different skill.`)
  }
  for (const tool of tools) {
    if (sourcesForTool(clean, tool).length) errors.push(`Custom background: ${tool} is already proficient; choose a different tool.`)
  }
  for (const language of languages) {
    if ((clean.languages ?? []).includes(language)) errors.push(`Custom background: ${language} is already known; choose a different language.`)
  }
  if (errors.length) return { ok: false, errors }
  const sourceId = originBenefitSourceId('background', 'custom')
  const grantedSkills = skills
  const grantedTools = tools
  const grantedLanguages = languages
  const granted = applyOriginProficiencyGrants(clean, sourceId, {
    skills: grantedSkills,
    tools: grantedTools,
    languages: grantedLanguages,
  })
  const previousOrigins = state.originSelections ?? { raceId: null, backgroundId: null }
  return {
    ok: true,
    state: {
      ...granted,
      originSelections: { ...previousOrigins, backgroundId: 'custom' },
      originChoiceSelections: {
        ...(granted.originChoiceSelections ?? {}),
        background: {
          'custom-skills': skills,
          'custom-tools-languages': grants,
        },
      },
    },
    grantedSkills,
    grantedTools,
    grantedLanguages,
  }
}

export function backgroundFeatureSummary(id: string): string | null {
  return backgroundDefinition2014(id)?.featureSummary ?? null
}

export type BackgroundStartingEquipmentResult =
  | { ok: true; items: { entry: EquipmentCatalogEntry; quantity: number }[]; startingGold: number; notes: string[] }
  | { ok: false; errors: string[] }

/** Resolve a background's fixed package and its equipment choices without mutating inventory. */
export function resolveBackgroundStartingEquipment(
  backgroundId: string,
  selections: Record<string, string[]>,
): BackgroundStartingEquipmentResult {
  const background = backgroundDefinition2014(backgroundId)
  if (!background) return { ok: false, errors: [`Unknown 2014 SRD background: ${backgroundId}`] }
  const errors: string[] = []
  const resolved: { entry: EquipmentCatalogEntry; quantity: number }[] = []
  const byName = (name: string) => EQUIPMENT_CATALOG.find((entry) =>
    entry.name.toLowerCase().replace(/[^a-z0-9]/g, '') === name.toLowerCase().replace(/[^a-z0-9]/g, ''),
  )
  const add = (name: string, quantity: number) => {
    const item = byName(name)
    if (!item) {
      errors.push(`${background.name}: equipment item "${name}" is missing from the catalogue.`)
      return
    }
    resolved.push({ entry: item, quantity })
  }

  for (const item of background.equipment) add(item.itemName, item.quantity)
  for (const choice of background.equipmentChoices) {
    const selected = unique((selections[choice.id] ?? []).map((id) => id.trim().toLowerCase()).filter(Boolean))
    if (selected.length !== 1) {
      errors.push(`${background.name}: ${choice.label} requires exactly one selection.`)
      continue
    }
    const option = choice.options.find((candidate) => candidate.id === selected[0])
    if (!option) {
      errors.push(`${background.name}: invalid selection for ${choice.label}.`)
      continue
    }
    const catalogId = option.itemName === option.id ? `srd51-2014-${option.id}` : null
    const item = catalogId
      ? EQUIPMENT_CATALOG.find((entry) => entry.id === catalogId)
      : byName(option.itemName)
    if (!item) {
      errors.push(`${background.name}: selected equipment "${option.itemName}" is missing from the catalogue.`)
      continue
    }
    resolved.push({ entry: item, quantity: 1 })
  }
  return errors.length
    ? { ok: false, errors }
    : { ok: true, items: resolved, startingGold: background.startingGold, notes: background.equipmentNotes ? [background.equipmentNotes] : [] }
}

export type MaterializedBackgroundEquipment = {
  equipment: Equipment[]
  startingGold: number
  notes: string[]
}

export function materializeBackgroundStartingEquipment(
  backgroundId: string,
  selections: Record<string, string[]>,
  idPrefix = `background-${backgroundId}`,
): MaterializedBackgroundEquipment | { errors: string[] } {
  const resolved = resolveBackgroundStartingEquipment(backgroundId, selections)
  if (!resolved.ok) return { errors: resolved.errors }
  return {
    equipment: resolved.items.map(({ entry, quantity }, index) =>
      inventoryFromCatalog(entry, { id: `${idPrefix}-${index + 1}`, quantity }),
    ),
    startingGold: resolved.startingGold,
    notes: resolved.notes,
  }
}

/** Re-check an applied background after later class choices may have introduced duplicates. */
export function revalidateAppliedBackground(
  state: CharacterState,
  ruleset: string,
): BackgroundApplicationResult {
  const backgroundId = state.originSelections?.backgroundId
  if (!backgroundId) {
    return { ok: true, state, grantedSkills: [], grantedTools: [], grantedLanguages: [] }
  }
  const saved = state.originChoiceSelections?.background ?? {}
  if (backgroundId === 'custom') {
    return applyCustomBackgroundSelection(state, ruleset, {
      skills: saved['custom-skills'] ?? [],
      toolAndLanguageProficiencies: saved['custom-tools-languages'] ?? [],
    })
  }
  const choices: Record<string, string[]> = {}
  const replacements: BackgroundReplacementSelections = { skills: {}, tools: {}, languages: {} }
  for (const [key, values] of Object.entries(saved)) {
    if (key.startsWith('replace:')) {
      const [, kind, original] = key.split(':')
      const value = values[0]
      if (value && (kind === 'skill' || kind === 'tool' || kind === 'language')) {
        replacements[kind === 'skill' ? 'skills' : kind === 'tool' ? 'tools' : 'languages']![original!] = value
      }
    } else {
      choices[key] = values
    }
  }
  return applyBackgroundSelection(state, ruleset, { backgroundId, choices, replacements })
}
