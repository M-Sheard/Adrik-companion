import { RACE_CHOICE_OPTIONS_2014, racialTraitDefinition2014, type RaceChoicePool2014 } from '../data/racialTraits2014.ts'
import { FEATS_2014_ALL, featDefinition2014 } from '../data/feats2014.ts'
import { SRD_WIZARD_SPELLS } from '../data/spellLibrary.ts'
import type { Ability, CharacterState, RulesetId } from '../types.ts'
import { ABILITY_LABELS, RULESET_2014_5E } from '../types.ts'
import {
  applyOriginProficiencyGrants,
  originBenefitSourceId,
  removeOriginProficiencyGrants,
  sourcesForTool,
} from './skillProficiencySources.ts'
import { LANGUAGE_OPTIONS_2014, SKILL_IDS_2014, TOOL_PROFICIENCY_IDS_2014 } from './backgrounds2014.ts'

export type RacialChoiceSelections = Record<string, string[]>
export type RacialReplacementSelections = {
  skills?: Record<string, string>
  tools?: Record<string, string>
  languages?: Record<string, string>
}
export type RacialApplicationInput = {
  raceId: string
  choices?: RacialChoiceSelections
  replacements?: RacialReplacementSelections
}
export type RacialApplicationResult =
  | { ok: true; state: CharacterState; abilityBonuses: Partial<Record<Ability, number>> }
  | { ok: false; errors: string[] }

const ABILITY_IDS: Ability[] = ['str', 'dex', 'con', 'int', 'wis', 'cha']
const HALF_ELF_ABILITY_OPTIONS = ['str', 'dex', 'con', 'int', 'wis']

export const DRAGON_ANCESTRY_2014: Record<string, {
  damageType: string
  shape: 'line' | 'cone'
  lengthFeet: number
  widthFeet?: number
}> = {
  black: { damageType: 'acid', shape: 'line', lengthFeet: 30, widthFeet: 5 },
  blue: { damageType: 'lightning', shape: 'line', lengthFeet: 30, widthFeet: 5 },
  brass: { damageType: 'fire', shape: 'line', lengthFeet: 30, widthFeet: 5 },
  bronze: { damageType: 'lightning', shape: 'line', lengthFeet: 30, widthFeet: 5 },
  copper: { damageType: 'acid', shape: 'line', lengthFeet: 30, widthFeet: 5 },
  gold: { damageType: 'fire', shape: 'cone', lengthFeet: 15 },
  green: { damageType: 'poison', shape: 'cone', lengthFeet: 15 },
  red: { damageType: 'fire', shape: 'cone', lengthFeet: 15 },
  silver: { damageType: 'cold', shape: 'cone', lengthFeet: 15 },
  white: { damageType: 'cold', shape: 'cone', lengthFeet: 15 },
}

function unique(values: string[]): string[] {
  return [...new Set(values)]
}

function choiceOptions(pool: RaceChoicePool2014): readonly string[] {
  if (pool === 'languages') return LANGUAGE_OPTIONS_2014
  if (pool === 'skills') return SKILL_IDS_2014
  if (pool === 'dwarf-tools' || pool === 'dragon-ancestry') return RACE_CHOICE_OPTIONS_2014[pool]
  if (pool === 'wizard-cantrips') return SRD_WIZARD_SPELLS.filter((spell) => spell.level === 0).map((spell) => spell.id)
  if (pool === 'feats') return FEATS_2014_ALL.map((feat) => feat.id)
  if (pool === 'variant-human-abilities') return ABILITY_IDS
  return HALF_ELF_ABILITY_OPTIONS
}

/** Validate choices and duplicate-proficiency replacements before applying any racial data. */
export function validateRacialApplication(
  state: CharacterState,
  ruleset: RulesetId,
  input: RacialApplicationInput,
): string[] {
  if (ruleset !== RULESET_2014_5E) return ['2014 SRD racial traits cannot be applied to a different ruleset.']
  const race = racialTraitDefinition2014(input.raceId)
  if (!race) return [`No 2014 racial automation is available for "${input.raceId}". Use manual tracking for this race.`]
  const previousRaceId = state.originSelections?.raceId
  const cleanState = previousRaceId
    ? removeOriginProficiencyGrants(state, originBenefitSourceId('race', previousRaceId))
    : state
  const errors: string[] = []

  for (const choice of race.choices) {
    const selected = unique((input.choices?.[choice.id] ?? []).map((id) => id.trim().toLowerCase()).filter(Boolean))
    if (selected.length !== choice.count) {
      errors.push(`${race.name}: ${choice.label} requires exactly ${choice.count} selection(s).`)
      continue
    }
    const allowed = choiceOptions(choice.pool)
    if (selected.some((id) => !allowed.includes(id))) {
      errors.push(`${race.name}: ${choice.label} contains an invalid option.`)
    }
  }

  const abilityChoices = input.choices?.['ability-increases'] ?? []
  if (race.id === 'variant-human') {
    const featId = input.choices?.['bonus-feat']?.[0]
    const feat = featId ? featDefinition2014(featId) : null
    if (featId && !feat) errors.push('Variant Human: choose a valid supported 2014 feat.')
    if (feat) {
      if ((state.feats ?? []).some((record) => record.featId === feat.id && record.origin !== 'race')) {
        errors.push(`Variant Human: ${feat.name} is already recorded; choose a different feat.`)
      }
      const abilityId = input.choices?.['bonus-feat-ability']?.[0] as Ability | undefined
      if (feat.abilityIncrease) {
        if (!abilityId || (feat.abilityIncrease.abilities !== 'any' && !feat.abilityIncrease.abilities.includes(abilityId))) {
          errors.push(`Variant Human: choose an eligible ability for ${feat.name}'s +1 increase.`)
        }
      } else if (abilityId) {
        errors.push(`Variant Human: ${feat.name} does not grant an ability score increase.`)
      }
      const base = state.baseAbilityScores ?? Object.fromEntries(ABILITY_IDS.map((ability) => [
        ability, state.abilities[ability] - (state.racialAbilityBonuses?.[ability] ?? 0),
      ])) as Record<Ability, number>
      const projected = { ...base }
      for (const ability of abilityChoices) if (ABILITY_IDS.includes(ability as Ability)) projected[ability as Ability] += 1
      if (abilityId && ABILITY_IDS.includes(abilityId)) projected[abilityId] += 1
      for (const [ability, minimum] of Object.entries(feat.abilityMinimum ?? {}) as [Ability, number][]) {
        if (projected[ability] < minimum) errors.push(`Variant Human: ${feat.name} requires ${ability.toUpperCase()} ${minimum}.`)
      }
      if (feat.abilityAnyMinimum && !feat.abilityAnyMinimum.abilities.some((ability) => projected[ability] >= feat.abilityAnyMinimum!.minimum)) {
        errors.push(`Variant Human: ${feat.name} requires ${feat.abilityAnyMinimum.abilities.map((ability) => ability.toUpperCase()).join(' or ')} ${feat.abilityAnyMinimum.minimum}.`)
      }
      if (feat.manualPrerequisiteConfirmation && input.choices?.['bonus-feat-prerequisite-confirmed']?.[0] !== 'true') {
        errors.push(`Variant Human: confirm that the prerequisite for ${feat.name} is met.`)
      }
      if (feat.manualChoicesRequired && !input.choices?.['bonus-feat-notes']?.[0]?.trim()) {
        errors.push(`Variant Human: ${feat.name} requires additional choices to be recorded: ${feat.manualChoicesRequired}`)
      }
      if (feat.abilityIncrease && abilityId && projected[abilityId] > 20) {
        errors.push(`Variant Human: ${abilityId.toUpperCase()} would exceed the ability-score maximum of 20.`)
      }
    }
  }
  if (race.choices.some((choice) => choice.pool === 'half-elf-abilities')) {
    if (new Set(abilityChoices).size !== abilityChoices.length) {
      errors.push('Half-Elf: ability increases must be assigned to two different abilities.')
    }
  }

  const skillReplacements = input.replacements?.skills ?? {}
  for (const skillId of race.skillProficiencies) {
    if (!cleanState.skillProficiency[skillId]) continue
    const replacement = skillReplacements[skillId]?.trim().toLowerCase()
    if (!replacement) {
      errors.push(`${race.name}: ${skillId} is already proficient; choose a different skill.`)
      continue
    }
    if (!(SKILL_IDS_2014 as readonly string[]).includes(replacement) || cleanState.skillProficiency[replacement]) {
      errors.push(`${race.name}: the replacement for ${skillId} must be a valid skill you are not already proficient in.`)
    }
  }

  const selectedSkills = race.choices
    .filter((choice) => choice.pool === 'skills')
    .flatMap((choice) => input.choices?.[choice.id] ?? [])
  for (const skillId of selectedSkills) {
    if (race.skillProficiencies.includes(skillId) || cleanState.skillProficiency[skillId]) errors.push(`${race.name}: ${skillId} is already proficient; choose a different skill.`)
  }

  const selectedTools = race.toolProficiencies.concat(
    ...race.choices.filter((choice) => choice.pool === 'dwarf-tools')
      .flatMap((choice) => input.choices?.[choice.id] ?? []),
  )
  for (const toolId of selectedTools) {
    if (!sourcesForTool(cleanState, toolId).length) continue
    const replacement = input.replacements?.tools?.[toolId]?.trim().toLowerCase()
    if (!replacement) {
      errors.push(`${race.name}: ${toolId} is already proficient; choose a different tool proficiency.`)
      continue
    }
    if (!(TOOL_PROFICIENCY_IDS_2014 as readonly string[]).includes(replacement) || sourcesForTool(cleanState, replacement).length) {
      errors.push(`${race.name}: the replacement for ${toolId} must be a valid tool proficiency you do not already have.`)
    }
  }

  const seenLanguages = new Set<string>()
  for (const languageId of race.languages) {
    const replacement = (cleanState.languages ?? []).includes(languageId)
      ? input.replacements?.languages?.[languageId]?.trim().toLowerCase()
      : undefined
    const finalLanguage = replacement || languageId
    if ((cleanState.languages ?? []).includes(languageId) && !replacement) {
      errors.push(`${race.name}: ${languageId} is already known; choose a different language.`)
    }
    if (replacement && (!(LANGUAGE_OPTIONS_2014 as readonly string[]).includes(replacement) || (cleanState.languages ?? []).includes(replacement))) {
      errors.push(`${race.name}: the replacement for ${languageId} must be a valid language not already known.`)
    }
    if (seenLanguages.has(finalLanguage)) errors.push(`${race.name}: ${finalLanguage} is listed more than once.`)
    seenLanguages.add(finalLanguage)
  }
  for (const choice of race.choices.filter((item) => item.pool === 'languages')) {
    for (const languageId of input.choices?.[choice.id] ?? []) {
      const replacement = input.replacements?.languages?.[languageId]?.trim().toLowerCase()
      const finalLanguage = replacement || languageId
      if (seenLanguages.has(finalLanguage) || (cleanState.languages ?? []).includes(finalLanguage)) {
        errors.push(`${race.name}: ${finalLanguage} is already known; choose a different language.`)
      }
      seenLanguages.add(finalLanguage)
      if (replacement && (!(LANGUAGE_OPTIONS_2014 as readonly string[]).includes(replacement) || (cleanState.languages ?? []).includes(replacement))) {
        errors.push(`${race.name}: the replacement for ${languageId} must be a valid language not already known.`)
      }
    }
  }

  return errors
}

export function applyRacialSelection(
  state: CharacterState,
  ruleset: RulesetId,
  input: RacialApplicationInput,
): RacialApplicationResult {
  const errors = validateRacialApplication(state, ruleset, input)
  if (errors.length) return { ok: false, errors }
  const race = racialTraitDefinition2014(input.raceId)!
  const previousRaceId = state.originSelections?.raceId
  const clean = previousRaceId
    ? removeOriginProficiencyGrants(state, originBenefitSourceId('race', previousRaceId))
    : state
  const sourceId = originBenefitSourceId('race', race.id)

  const skills = [
    ...race.skillProficiencies.map((skillId) =>
      clean.skillProficiency[skillId] ? input.replacements?.skills?.[skillId]?.trim().toLowerCase() || skillId : skillId,
    ),
    ...race.choices.filter((choice) => choice.pool === 'skills')
      .flatMap((choice) => input.choices?.[choice.id] ?? []),
  ]
  const tools = [
    ...race.toolProficiencies.map((toolId) =>
      sourcesForTool(clean, toolId).length ? input.replacements?.tools?.[toolId]?.trim().toLowerCase() || toolId : toolId,
    ),
    ...race.choices.filter((choice) => choice.pool === 'dwarf-tools')
      .flatMap((choice) => input.choices?.[choice.id] ?? [])
      .map((toolId) => sourcesForTool(clean, toolId).length
        ? input.replacements?.tools?.[toolId]?.trim().toLowerCase() || toolId
        : toolId),
  ]
  const languages = [
    ...race.languages.map((languageId) =>
      (clean.languages ?? []).includes(languageId)
        ? input.replacements?.languages?.[languageId]?.trim().toLowerCase() || languageId
        : languageId,
    ),
    ...race.choices.filter((choice) => choice.pool === 'languages')
      .flatMap((choice) => input.choices?.[choice.id] ?? [])
      .map((languageId) => input.replacements?.languages?.[languageId]?.trim().toLowerCase() || languageId),
  ]
  const granted = applyOriginProficiencyGrants(clean, sourceId, {
    skills: unique(skills),
    tools: unique(tools),
    languages: unique(languages),
  })

  const abilityBonuses: Partial<Record<Ability, number>> = { ...race.abilityBonuses }
  for (const ability of input.choices?.['ability-increases'] ?? []) {
    const key = ability as Ability
    if (ABILITY_IDS.includes(key)) abilityBonuses[key] = (abilityBonuses[key] ?? 0) + 1
  }
  const variantFeat = race.id === 'variant-human' ? featDefinition2014(input.choices?.['bonus-feat']?.[0] ?? '') : null
  const variantFeatAbility = input.choices?.['bonus-feat-ability']?.[0] as Ability | undefined
  if (variantFeat?.abilityIncrease && variantFeatAbility && ABILITY_IDS.includes(variantFeatAbility)) {
    abilityBonuses[variantFeatAbility] = (abilityBonuses[variantFeatAbility] ?? 0) + 1
  }
  const baseAbilityScores = state.baseAbilityScores
    ? { ...state.baseAbilityScores }
    : Object.fromEntries(ABILITY_IDS.map((ability) => [
        ability,
        state.abilities[ability] - (state.racialAbilityBonuses?.[ability] ?? 0),
      ])) as Record<Ability, number>
  const abilities = { ...baseAbilityScores }
  for (const ability of ABILITY_IDS) abilities[ability] += abilityBonuses[ability] ?? 0
  const abilityScoreErrors = ABILITY_IDS.flatMap((ability) => {
    if (baseAbilityScores[ability] > 20 || abilities[ability] > 20) {
      return [`${ABILITY_LABELS[ability]} would exceed the 2014 ability-score maximum of 20 after racial increases.`]
    }
    return []
  })
  if (abilityScoreErrors.length) return { ok: false, errors: abilityScoreErrors }

  const dragonAncestryId = input.choices?.['draconic-ancestry']?.[0]
  const dragonAncestry = race.id === 'dragonborn' && dragonAncestryId
    ? DRAGON_ANCESTRY_2014[dragonAncestryId]
    : undefined
  const racialDamageResistance = dragonAncestry?.damageType
    ?? (race.id === 'tiefling' ? 'fire' : ['hill-dwarf', 'mountain-dwarf', 'stout-halfling'].includes(race.id) ? 'poison' : undefined)
  const racialBreathWeapon = dragonAncestry
    ? {
        damageType: dragonAncestry.damageType,
        shape: dragonAncestry.shape,
        lengthFeet: dragonAncestry.lengthFeet,
        ...(dragonAncestry.widthFeet ? { widthFeet: dragonAncestry.widthFeet } : {}),
      }
    : undefined
  const racialGrantedCantripIds = unique([
    ...(race.id === 'forest-gnome' ? ['minor-illusion'] : []),
    ...(race.id === 'tiefling' ? ['thaumaturgy'] : []),
    ...(race.id === 'dark-elf' ? ['dancing-lights'] : []),
    ...(race.id === 'high-elf' ? input.choices?.['wizard-cantrip'] ?? [] : []),
  ])
  const racialSpellGrants = race.id === 'tiefling'
    ? [
        { spellId: 'hellish-rebuke', spellLevel: 2, minimumLevel: 3, usesPerLongRest: 1 },
        { spellId: 'darkness', spellLevel: 2, minimumLevel: 5, usesPerLongRest: 1 },
      ]
    : race.id === 'dark-elf'
      ? [
          { spellId: 'faerie-fire', spellLevel: 1, minimumLevel: 3, usesPerLongRest: 1 },
          { spellId: 'darkness', spellLevel: 2, minimumLevel: 5, usesPerLongRest: 1 },
        ]
      : []
  const racialSpellcastingAbility: Ability | undefined =
    ['tiefling', 'dark-elf'].includes(race.id) ? 'cha'
      : ['forest-gnome', 'high-elf'].includes(race.id) ? 'int'
        : undefined
  const previousOrigins = state.originSelections ?? { raceId: null, backgroundId: null }
  const variantFeatRecord = variantFeat ? {
    featId: variantFeat.id,
    name: variantFeat.name,
    level: 1,
    origin: 'race' as const,
    ...(variantFeatAbility ? { abilityIncrease: variantFeatAbility } : {}),
    ...(variantFeat.prerequisite ? { prerequisite: variantFeat.prerequisite } : {}),
    ...(variantFeat.source ? { source: variantFeat.source } : {}),
    ...(variantFeat.license ? { license: variantFeat.license } : {}),
    ...(input.choices?.['bonus-feat-notes']?.[0]?.trim() ? { notes: input.choices['bonus-feat-notes'][0]!.trim() } : {}),
  } : null
  const next: CharacterState = {
    ...granted,
    abilities,
    baseAbilityScores,
    feats: [ ...(state.feats ?? []).filter((record) => record.origin !== 'race'), ...(variantFeatRecord ? [variantFeatRecord] : []) ],
    racialAbilityBonuses: abilityBonuses,
    racialFeatureIds: [...race.featureIds],
    racialDarkvisionFeet: race.darkvisionFeet,
    racialSpeedFeet: race.speed,
    racialDamageResistance,
    racialBreathWeapon,
    racialGrantedCantripIds,
    racialSpellGrants,
    racialSpellUses: {},
    racialFeatureUses: {},
    racialSpellcastingAbility,
    originSelections: { ...previousOrigins, raceId: race.id },
    originChoiceSelections: {
      ...(granted.originChoiceSelections ?? {}),
      race: Object.fromEntries([
        ...Object.entries(input.choices ?? {}).map(([key, values]) => [key, unique(values.map((value) => value.trim().toLowerCase()))] as [string, string[]]),
        ...Object.entries(input.replacements?.skills ?? {}).map(([key, value]) => [`replace:skill:${key}`, [value.trim().toLowerCase()]] as [string, string[]]),
        ...Object.entries(input.replacements?.tools ?? {}).map(([key, value]) => [`replace:tool:${key}`, [value.trim().toLowerCase()]] as [string, string[]]),
        ...Object.entries(input.replacements?.languages ?? {}).map(([key, value]) => [`replace:language:${key}`, [value.trim().toLowerCase()]] as [string, string[]]),
      ]),
    },
  }
  return { ok: true, state: next, abilityBonuses }
}

/** Remove structured benefits from a previously applied race before switching to a manual/custom race. */
export function clearAppliedRaceBenefits(state: CharacterState): CharacterState {
  const previousRaceId = state.originSelections?.raceId
  if (!previousRaceId) return state
  const clean = removeOriginProficiencyGrants(state, originBenefitSourceId('race', previousRaceId))
  const baseAbilityScores = state.baseAbilityScores
    ? { ...state.baseAbilityScores }
    : Object.fromEntries(ABILITY_IDS.map((ability) => [
        ability,
        state.abilities[ability] - (state.racialAbilityBonuses?.[ability] ?? 0),
      ])) as Record<Ability, number>
  const originChoiceSelections = { ...(clean.originChoiceSelections ?? {}) }
  delete originChoiceSelections.race
  return {
    ...clean,
    abilities: { ...baseAbilityScores },
    baseAbilityScores,
    racialAbilityBonuses: {},
    racialFeatureIds: [],
    racialDarkvisionFeet: undefined,
    racialSpeedFeet: undefined,
    racialDamageResistance: undefined,
    racialBreathWeapon: undefined,
    racialGrantedCantripIds: [],
    racialSpellGrants: [],
    racialSpellUses: {},
    racialFeatureUses: {},
    racialSpellcastingAbility: undefined,
    feats: (clean.feats ?? []).filter((feat) => feat.origin !== 'race'),
    originSelections: { ...(clean.originSelections ?? { raceId: null, backgroundId: null }), raceId: null },
    originChoiceSelections: Object.keys(originChoiceSelections).length ? originChoiceSelections : undefined,
  }
}

/** Re-check race benefits after class choices may have introduced duplicate proficiencies. */
export function revalidateAppliedRace(
  state: CharacterState,
  ruleset: RulesetId,
): RacialApplicationResult {
  const raceId = state.originSelections?.raceId
  if (!raceId) return { ok: true, state, abilityBonuses: state.racialAbilityBonuses ?? {} }
  const backgroundId = state.originSelections?.backgroundId
  const clean = backgroundId
    ? removeOriginProficiencyGrants(state, originBenefitSourceId('background', backgroundId))
    : state
  const saved = state.originChoiceSelections?.race ?? {}
  const choices: Record<string, string[]> = {}
  const replacements: RacialReplacementSelections = { skills: {}, tools: {}, languages: {} }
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
  return applyRacialSelection(clean, ruleset, { raceId, choices, replacements })
}
