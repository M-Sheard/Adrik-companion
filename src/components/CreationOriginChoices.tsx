import { useEffect, useRef, useState } from 'react'
import { BACKGROUND_CHOICE_OPTIONS, backgroundCatalog2014, backgroundDefinition2014 } from '../data/backgroundCatalog2014.ts'
import { racialTraitDefinition2014, RACE_CHOICE_OPTIONS_2014 } from '../data/racialTraits2014.ts'
import { FEATS_2014_ALL, featDefinition2014 } from '../data/feats2014.ts'
import { SRD_WIZARD_SPELLS } from '../data/spellLibrary.ts'
import { applyBackgroundSelection, applyCustomBackgroundSelection, CUSTOM_BACKGROUND_TOOL_OPTIONS_2014 } from '../logic/backgrounds2014.ts'
import { hasProficiencyOutsideSource, originBenefitSourceId, removeOriginProficiencyGrants, sourcesForLanguage, sourcesForSkill, sourcesForTool } from '../logic/skillProficiencySources.ts'
import { LANGUAGE_OPTIONS_2014, SKILL_IDS_2014, TOOL_PROFICIENCY_IDS_2014 } from '../logic/backgrounds2014.ts'
import { applyRacialSelection, clearAppliedRaceBenefits } from '../logic/racialTraits2014.ts'
import type { CharacterState, RulesetId } from '../types.ts'
import { RULESET_2014_5E } from '../types.ts'
import { BigButton, Field, Panel, TextArea, TextInput } from './ui.tsx'

type Props = {
  state: CharacterState
  raceId: string
  ruleset: RulesetId
  onApply: (next: CharacterState) => void
  onDirty: () => void
  reviewRequired: boolean
}

function labelForId(value: string): string {
  if (value.startsWith('tool:')) return `Tool — ${labelForId(value.slice(5))}`
  if (value.startsWith('language:')) return `Language — ${labelForId(value.slice(9))}`
  return featDefinition2014(value)?.name ?? value.split('-').map((part) => part ? part[0]!.toUpperCase() + part.slice(1) : part).join(' ')
}

function optionsForRacePool(pool: string): string[] {
  if (pool === 'languages') return [...LANGUAGE_OPTIONS_2014]
  if (pool === 'skills') return [...SKILL_IDS_2014]
  if (pool === 'wizard-cantrips') return SRD_WIZARD_SPELLS.filter((spell) => spell.level === 0).map((spell) => spell.id)
  if (pool === 'feats') return FEATS_2014_ALL.map((feat) => feat.id)
  if (pool === 'half-elf-abilities') return ['str', 'dex', 'con', 'int', 'wis']
  if (pool === 'variant-human-abilities') return ['str', 'dex', 'con', 'int', 'wis', 'cha']
  return [...(RACE_CHOICE_OPTIONS_2014[pool as keyof typeof RACE_CHOICE_OPTIONS_2014] ?? [])]
}

function optionsForBackgroundPool(pool: string): string[] {
  if (pool === 'languages') return [...LANGUAGE_OPTIONS_2014]
  return [...(BACKGROUND_CHOICE_OPTIONS[pool as keyof typeof BACKGROUND_CHOICE_OPTIONS] ?? [])]
}

function ChoiceField({
  label,
  count,
  options,
  values,
  onChange,
}: {
  label: string
  count: number
  options: string[]
  values: string[]
  onChange: (next: string[]) => void
}) {
  return (
    <Field label={label} hint={`Choose exactly ${count}.`}>
      <select
        multiple={count > 1}
        size={count > 1 ? Math.min(5, Math.max(3, options.length > 8 ? 5 : options.length)) : 1}
        value={count === 1 ? values[0] ?? '' : values}
        onChange={(event) => {
          const selected = Array.from(event.currentTarget.selectedOptions).map((option) => option.value)
          onChange(count === 1 ? selected.slice(0, 1) : selected)
        }}
        className="w-full rounded-lg border border-[var(--line)] bg-[var(--panel)] px-3 py-2 text-[var(--ink)]"
      >
        {count === 1 ? <option value="">Choose…</option> : null}
        {options.map((option) => <option key={option} value={option}>{labelForId(option)}</option>)}
      </select>
    </Field>
  )
}

type ProficiencyReplacementState = {
  skills: Record<string, string>
  tools: Record<string, string>
  languages: Record<string, string>
}

function savedOriginChoices(saved?: Record<string, string[]>): Record<string, string[]> {
  return Object.fromEntries(Object.entries(saved ?? {}).filter(([key]) => !key.startsWith('replace:')))
}

function savedOriginReplacements(saved?: Record<string, string[]>): ProficiencyReplacementState {
  const replacements: ProficiencyReplacementState = { skills: {}, tools: {}, languages: {} }
  for (const [key, values] of Object.entries(saved ?? {})) {
    if (!key.startsWith('replace:') || !values[0]) continue
    const [, kind, original] = key.split(':')
    if (!original) continue
    if (kind === 'skill') replacements.skills[original] = values[0]
    if (kind === 'tool') replacements.tools[original] = values[0]
    if (kind === 'language') replacements.languages[original] = values[0]
  }
  return replacements
}

export function CreationOriginChoices({ state, raceId, ruleset, onApply, onDirty, reviewRequired }: Props) {
  const [backgroundId, setBackgroundId] = useState(state.originSelections?.backgroundId ?? '')
  const [customBackground, setCustomBackground] = useState(
    state.originSelections?.backgroundId === 'custom' ? state.identity.background ?? '' : '',
  )
  const [customBackgroundSkills, setCustomBackgroundSkills] = useState(state.originChoiceSelections?.background?.['custom-skills'] ?? [])
  const [customBackgroundToolLanguages, setCustomBackgroundToolLanguages] = useState(state.originChoiceSelections?.background?.['custom-tools-languages'] ?? [])
  const [backgroundFeatureNotes, setBackgroundFeatureNotes] = useState(state.backgroundFeatureNotes ?? '')
  const [customRaceProfile, setCustomRaceProfile] = useState(() => ({
    description: state.customRaceProfile?.description ?? '',
    abilityBonuses: state.customRaceProfile?.abilityBonuses ?? '',
    movement: state.customRaceProfile?.movement ?? '',
    senses: state.customRaceProfile?.senses ?? '',
    resistances: state.customRaceProfile?.resistances ?? '',
    proficiencies: state.customRaceProfile?.proficiencies ?? '',
    languages: state.customRaceProfile?.languages ?? '',
    traits: state.customRaceProfile?.traits ?? '',
  }))
  const savedRaceSelections = state.originSelections?.raceId === raceId
    ? state.originChoiceSelections?.race
    : undefined
  const savedBackgroundSelections = state.originSelections?.backgroundId
    ? state.originChoiceSelections?.background
    : undefined
  const [raceChoices, setRaceChoices] = useState<Record<string, string[]>>(() => savedOriginChoices(savedRaceSelections))
  const [backgroundChoices, setBackgroundChoices] = useState<Record<string, string[]>>(() => savedOriginChoices(savedBackgroundSelections))
  const [raceReplacements, setRaceReplacements] = useState<ProficiencyReplacementState>(() => savedOriginReplacements(savedRaceSelections))
  const [backgroundReplacements, setBackgroundReplacements] = useState<ProficiencyReplacementState>(() => savedOriginReplacements(savedBackgroundSelections))
  const [error, setError] = useState<string | null>(null)
  const [applied, setApplied] = useState(() => state.originSelections?.raceId === raceId && Boolean(state.originSelections?.backgroundId))
  const previousRaceId = useRef(raceId)
  useEffect(() => {
    if (previousRaceId.current === raceId) return
    previousRaceId.current = raceId
    setRaceChoices({})
    setRaceReplacements({ skills: {}, tools: {}, languages: {} })
    setApplied(false)
    setError(null)
  }, [raceId])

  useEffect(() => {
    if (reviewRequired) setApplied(false)
  }, [reviewRequired])
  const race = racialTraitDefinition2014(raceId)
  const background = backgroundDefinition2014(backgroundId)
  const variantHumanFeat = race?.id === 'variant-human' ? featDefinition2014(raceChoices['bonus-feat']?.[0] ?? '') : null
  const customRace = !race
  const backgrounds = backgroundCatalog2014()
  const otherSkillSource = (skill: string) => {
    const sources = sourcesForSkill(state, skill)
    return sources.some((source) => !source.startsWith('race:') && !source.startsWith('background:'))
      || (state.skillProficiency[skill] && sources.length === 0)
  }
  const otherToolSource = (tool: string) => sourcesForTool(state, tool)
    .some((source) => !source.startsWith('race:') && !source.startsWith('background:'))
  const otherLanguageSource = (language: string) => {
    const sources = sourcesForLanguage(state, language)
    return sources.some((source) => !source.startsWith('race:') && !source.startsWith('background:'))
      || ((state.languages ?? []).includes(language) && sources.length === 0)
  }
  const skillGrantedOutsideOrigin = (skill: string, origin: 'race' | 'background') =>
    hasProficiencyOutsideSource(state, 'skill', skill, `${origin}:`)
  const toolGrantedOutsideOrigin = (tool: string, origin: 'race' | 'background') =>
    hasProficiencyOutsideSource(state, 'tool', tool, `${origin}:`)
  const languageGrantedOutsideOrigin = (language: string, origin: 'race' | 'background') =>
    hasProficiencyOutsideSource(state, 'language', language, `${origin}:`)
  const racialSkills = [...(race?.skillProficiencies ?? []), ...(raceChoices['skill-versatility'] ?? [])]
  const racialTools = [...(race?.toolProficiencies ?? []), ...(raceChoices['dwarf-tool'] ?? [])]
  const racialLanguages = [...(race?.languages ?? []), ...(race?.choices
    .filter((choice) => choice.pool === 'languages')
    .flatMap((choice) => raceChoices[choice.id] ?? []) ?? [])]
  const duplicateRaceSkills = (race?.skillProficiencies ?? []).filter((skill) => skillGrantedOutsideOrigin(skill, 'race'))
  const duplicateRaceTools = racialTools.filter((tool) => toolGrantedOutsideOrigin(tool, 'race'))
  const duplicateRaceLanguages = racialLanguages.filter((language) => languageGrantedOutsideOrigin(language, 'race'))
  const duplicateBackgroundSkills = (background?.skillProficiencies ?? []).filter((skill) => {
    const otherSources = sourcesForSkill(state, skill).filter((source) => !source.startsWith('background:'))
    const manuallyRecorded = state.skillProficiency[skill] && sourcesForSkill(state, skill).length === 0
    return racialSkills.includes(skill) || otherSources.length > 0 || manuallyRecorded
  })
  const duplicateBackgroundTools = [
    ...(background?.toolProficiencies ?? []),
    ...(background?.choices.filter((choice) => choice.kind === 'tool').flatMap((choice) => backgroundChoices[choice.id] ?? []) ?? []),
  ].filter((tool) => {
    const otherSources = sourcesForTool(state, tool).filter((source) => !source.startsWith('background:'))
    return racialTools.includes(tool) || otherSources.length > 0
  })
  const customSkillOptions = SKILL_IDS_2014.filter((skill) => !racialSkills.includes(skill) && !otherSkillSource(skill))
  const customToolLanguageOptions = [
    ...CUSTOM_BACKGROUND_TOOL_OPTIONS_2014.filter((tool) => !racialTools.includes(tool) && !otherToolSource(tool)).map((tool) => `tool:${tool}`),
    ...LANGUAGE_OPTIONS_2014.filter((language) => !racialLanguages.includes(language) && !otherLanguageSource(language)).map((language) => `language:${language}`),
  ]
  const duplicateBackgroundLanguages = (background?.choices.filter((choice) => choice.kind === 'language')
    .flatMap((choice) => backgroundChoices[choice.id] ?? []) ?? [])
    .filter((language) => {
      const otherSources = sourcesForLanguage(state, language).filter((source) => !source.startsWith('background:'))
      const manuallyRecorded = (state.languages ?? []).includes(language) && sourcesForLanguage(state, language).length === 0
      return racialLanguages.includes(language) || otherSources.length > 0 || manuallyRecorded
    })
  const selectedBackgroundLanguages = background?.choices
    .filter((choice) => choice.kind === 'language')
    .flatMap((choice) => backgroundChoices[choice.id] ?? []) ?? []
  const selectedBackgroundTools = background?.choices
    .filter((choice) => choice.kind === 'tool')
    .flatMap((choice) => backgroundChoices[choice.id] ?? []) ?? []

  if (ruleset !== RULESET_2014_5E) return null

  function updateRaceChoice(id: string, values: string[]) {
    setRaceChoices((current) => ({ ...current, [id]: values }))
    setApplied(false)
    onDirty()
  }
  function updateBackgroundChoice(id: string, values: string[]) {
    setBackgroundChoices((current) => ({ ...current, [id]: values }))
    setApplied(false)
    onDirty()
  }

  function apply() {
    const previousBackgroundId = state.originSelections?.backgroundId
    let next = previousBackgroundId
      ? removeOriginProficiencyGrants(state, originBenefitSourceId('background', previousBackgroundId))
      : state
    if (previousBackgroundId) {
      next = {
        ...next,
        originSelections: { ...(next.originSelections ?? { raceId: null, backgroundId: null }), backgroundId: null },
      }
    }
    if (race) {
      const result = applyRacialSelection(next, ruleset, { raceId: race.id, choices: raceChoices, replacements: raceReplacements })
      if (!result.ok) {
        setError(result.errors.join(' '))
        return
      }
      next = { ...result.state, customRaceProfile: undefined }
    } else {
      next = {
        ...clearAppliedRaceBenefits(next),
        customRaceProfile: raceId.trim() ? { ...customRaceProfile } : undefined,
      }
    }

    if (background) {
      const result = applyBackgroundSelection(next, ruleset, { backgroundId: background.id, choices: backgroundChoices, replacements: backgroundReplacements })
      if (!result.ok) {
        setError(result.errors.join(' '))
        return
      }
      next = {
        ...result.state,
        identity: { ...result.state.identity, background: background.name },
        backgroundFeatureNotes: backgroundFeatureNotes.trim(),
      }
    } else if (backgroundId === 'custom') {
      if (!customBackground.trim()) {
        setError('Enter the custom background name.')
        return
      }
      const result = applyCustomBackgroundSelection(next, ruleset, {
        skills: customBackgroundSkills,
        toolAndLanguageProficiencies: customBackgroundToolLanguages,
      })
      if (!result.ok) {
        setError(result.errors.join(' '))
        return
      }
      next = {
        ...result.state,
        identity: { ...result.state.identity, background: customBackground.trim() },
        backgroundFeatureNotes: backgroundFeatureNotes.trim(),
      }
    } else {
      setError('Choose a background or select Custom / Homebrew.')
      return
    }

    setError(null)
    setApplied(true)
    onApply(next)
  }

  return (
    <Panel>
      <h3 className="text-lg font-semibold">Race and background</h3>
      <p className="mb-3 text-sm panel-muted">
        These selections are applied to the unsaved character draft. Supported 2014 racial and background proficiencies are applied; some table-side effects remain manual. Custom background skills and tool/language choices are applied, while its feature and equipment are recorded in notes.
      </p>
      <div className="space-y-3">
        <div>
          <p className="mb-1 text-sm font-medium">Race benefits</p>
          {race ? (
            <>
              <p className="mb-2 text-xs panel-muted">Recorded racial traits: {race.featureIds.map(labelForId).join(', ')}.</p>
              {duplicateRaceSkills.map((skill) => (
                <Field key={skill} label={`Alternative for duplicate racial ${labelForId(skill)} proficiency`}>
                  <select
                    value={raceReplacements.skills[skill] ?? ''}
                    onChange={(event) => {
                      const selectedValue = event.currentTarget.value
                      setRaceReplacements((current) => ({ ...current, skills: { ...current.skills, [skill]: selectedValue } }))
                      setApplied(false)
                      onDirty()
                    }}
                    className="w-full rounded-lg border border-[var(--line)] bg-[var(--panel)] px-3 py-2 text-[var(--ink)]"
                  >
                    <option value="">Choose a different skill…</option>
                    {SKILL_IDS_2014.filter((candidate) => !otherSkillSource(candidate) && !racialSkills.includes(candidate)).map((candidate) => (
                      <option key={candidate} value={candidate}>{labelForId(candidate)}</option>
                    ))}
                  </select>
                </Field>
              ))}
              {duplicateRaceTools.map((tool) => (
                <Field key={tool} label={`Alternative for duplicate racial ${labelForId(tool)} tool proficiency`}>
                  <select
                    value={raceReplacements.tools[tool] ?? ''}
                    onChange={(event) => {
                      const selectedValue = event.currentTarget.value
                      setRaceReplacements((current) => ({ ...current, tools: { ...current.tools, [tool]: selectedValue } }))
                      setApplied(false)
                      onDirty()
                    }}
                    className="w-full rounded-lg border border-[var(--line)] bg-[var(--panel)] px-3 py-2 text-[var(--ink)]"
                  >
                    <option value="">Choose a different tool…</option>
                    {TOOL_PROFICIENCY_IDS_2014.filter((candidate) => !otherToolSource(candidate) && !racialTools.includes(candidate)).map((candidate) => (
                      <option key={candidate} value={candidate}>{labelForId(candidate)}</option>
                    ))}
                  </select>
                </Field>
              ))}
              {duplicateRaceLanguages.map((language) => (
                <Field key={language} label={`Alternative for duplicate racial ${labelForId(language)} language`}>
                  <select
                    value={raceReplacements.languages[language] ?? ''}
                    onChange={(event) => {
                      const selectedValue = event.currentTarget.value
                      setRaceReplacements((current) => ({ ...current, languages: { ...current.languages, [language]: selectedValue } }))
                      setApplied(false)
                      onDirty()
                    }}
                    className="w-full rounded-lg border border-[var(--line)] bg-[var(--panel)] px-3 py-2 text-[var(--ink)]"
                  >
                    <option value="">Choose a different language…</option>
                    {LANGUAGE_OPTIONS_2014.filter((candidate) => !otherLanguageSource(candidate) && !racialLanguages.includes(candidate)).map((candidate) => (
                      <option key={candidate} value={candidate}>{labelForId(candidate)}</option>
                    ))}
                  </select>
                </Field>
              ))}
              {race.choices.map((choice) => (
                <ChoiceField
                  key={choice.id}
                  label={choice.label}
                  count={choice.count}
                  options={optionsForRacePool(choice.pool).filter((candidate) => {
                    if (raceChoices[choice.id]?.includes(candidate)) return true
                    const selectedElsewhere = Object.entries(raceChoices)
                      .some(([choiceId, values]) => choiceId !== choice.id && values.includes(candidate))
                    if (selectedElsewhere) return false
                    if (choice.pool === 'skills') {
                      return !skillGrantedOutsideOrigin(candidate, 'race')
                        && !(race?.skillProficiencies.includes(candidate))
                    }
                    if (choice.pool === 'languages') {
                      return !languageGrantedOutsideOrigin(candidate, 'race')
                        && !(race?.languages.includes(candidate))
                    }
                    if (choice.pool === 'dwarf-tools') {
                      return !toolGrantedOutsideOrigin(candidate, 'race')
                        && !(race?.toolProficiencies.includes(candidate))
                    }
                    return true
                  })}
                  values={raceChoices[choice.id] ?? []}
                  onChange={(values) => updateRaceChoice(choice.id, values)}
                />
              ))}
              {variantHumanFeat?.abilityIncrease ? (
                <ChoiceField
                  label={`${variantHumanFeat.name}: choose the ability to increase by +1`}
                  count={1}
                  options={(variantHumanFeat.abilityIncrease.abilities === 'any'
                    ? ['str', 'dex', 'con', 'int', 'wis', 'cha'] as const
                    : variantHumanFeat.abilityIncrease.abilities).filter((ability) => {
                    const base = state.baseAbilityScores?.[ability]
                      ?? state.abilities[ability] - (state.racialAbilityBonuses?.[ability] ?? 0)
                    const priorIncreases = (raceChoices['ability-increases'] ?? []).includes(ability) ? 1 : 0
                    return base + priorIncreases < 20
                  })}
                  values={raceChoices['bonus-feat-ability'] ?? []}
                  onChange={(values) => updateRaceChoice('bonus-feat-ability', values)}
                />
              ) : null}
              {variantHumanFeat?.manualPrerequisiteConfirmation ? (
                <label className="flex items-start gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={raceChoices['bonus-feat-prerequisite-confirmed']?.[0] === 'true'}
                    onChange={(event) => updateRaceChoice('bonus-feat-prerequisite-confirmed', event.currentTarget.checked ? ['true'] : [])}
                  />
                  I confirm that this character meets the feat prerequisite.
                </label>
              ) : null}
              {variantHumanFeat?.manualChoicesRequired ? (
                <Field label={`${variantHumanFeat.name}: record its required choices`}>
                  <TextArea
                    rows={3}
                    value={raceChoices['bonus-feat-notes']?.[0] ?? ''}
                    onChange={(value) => updateRaceChoice('bonus-feat-notes', value.trim() ? [value] : [])}
                    placeholder={variantHumanFeat.manualChoicesRequired}
                  />
                </Field>
              ) : null}
            </>
          ) : (
            <div className="space-y-2 rounded-lg border border-[var(--line)] p-3">
              <p className="text-sm panel-muted">
                {customRace ? 'Custom / homebrew race profile. These details are saved as descriptive notes only: the app will not apply ability bonuses, movement, senses, resistances or proficiencies automatically. Enter only benefits approved by your DM, then apply any mechanical effects manually.' : ''}
              </p>
              <Field label="Race description">
                <TextArea rows={2} value={customRaceProfile.description} onChange={(value) => { setCustomRaceProfile((current) => ({ ...current, description: value })); setApplied(false); onDirty() }} placeholder="Short description of this race" />
              </Field>
              <Field label="Ability score bonuses (notes only)">
                <TextInput value={customRaceProfile.abilityBonuses} onChange={(value) => { setCustomRaceProfile((current) => ({ ...current, abilityBonuses: value })); setApplied(false); onDirty() }} placeholder="e.g. DM-approved +2 Strength, +1 Constitution" />
              </Field>
              <Field label="Movement">
                <TextInput value={customRaceProfile.movement} onChange={(value) => { setCustomRaceProfile((current) => ({ ...current, movement: value })); setApplied(false); onDirty() }} placeholder="e.g. walking 30 ft.; climbing 20 ft." />
              </Field>
              <Field label="Senses">
                <TextInput value={customRaceProfile.senses} onChange={(value) => { setCustomRaceProfile((current) => ({ ...current, senses: value })); setApplied(false); onDirty() }} placeholder="e.g. darkvision 60 ft." />
              </Field>
              <Field label="Damage resistances and immunities">
                <TextInput value={customRaceProfile.resistances} onChange={(value) => { setCustomRaceProfile((current) => ({ ...current, resistances: value })); setApplied(false); onDirty() }} placeholder="DM-approved resistances or immunities" />
              </Field>
              <Field label="Skill, tool and armour/weapon proficiencies">
                <TextArea rows={2} value={customRaceProfile.proficiencies} onChange={(value) => { setCustomRaceProfile((current) => ({ ...current, proficiencies: value })); setApplied(false); onDirty() }} placeholder="Record approved proficiencies" />
              </Field>
              <Field label="Languages">
                <TextInput value={customRaceProfile.languages} onChange={(value) => { setCustomRaceProfile((current) => ({ ...current, languages: value })); setApplied(false); onDirty() }} placeholder="Languages granted by the race" />
              </Field>
              <Field label="Racial traits and features">
                <TextArea rows={4} value={customRaceProfile.traits} onChange={(value) => { setCustomRaceProfile((current) => ({ ...current, traits: value })); setApplied(false); onDirty() }} placeholder="List each trait and a short rules summary" />
              </Field>
            </div>
          )}
        </div>
        <Field label="Background">
          <select
            value={backgroundId}
            onChange={(event) => {
              setBackgroundId(event.currentTarget.value)
              setBackgroundChoices({})
              setBackgroundReplacements({ skills: {}, tools: {}, languages: {} })
              setBackgroundFeatureNotes('')
              setApplied(false)
              onDirty()
            }}
            className="w-full rounded-lg border border-[var(--line)] bg-[var(--panel)] px-3 py-2 text-[var(--ink)]"
          >
            <option value="">Choose…</option>
            {backgrounds.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
            <option value="custom">Custom / Homebrew</option>
          </select>
        </Field>
        {background ? (
          <>
            <div className="rounded-lg border border-[var(--line)] p-3 text-sm">
              <p className="font-semibold">{background.featureName}</p>
              <p className="panel-muted">{background.featureSummary}</p>
              <p className="mt-1 text-xs panel-muted">
                Skills: {background.skillProficiencies.map(labelForId).join(', ') || 'None'}.
                {background.toolProficiencies.length ? ` Tools: ${background.toolProficiencies.map(labelForId).join(', ')}.` : ''} Starting currency: {background.startingGold} gp.
              </p>
            </div>
            {background.choices.map((choice) => (
              <ChoiceField
                key={choice.id}
                label={choice.label}
                count={choice.count}
                options={optionsForBackgroundPool(choice.pool).filter((candidate) => {
                  if ((backgroundChoices[choice.id] ?? []).includes(candidate)) return true
                  const selectedElsewhere = Object.entries(backgroundChoices)
                    .some(([choiceId, values]) => choiceId !== choice.id && values.includes(candidate))
                  if (selectedElsewhere) return false
                  if (choice.kind === 'tool') {
                    return !toolGrantedOutsideOrigin(candidate, 'background')
                      && !(background?.toolProficiencies.includes(candidate))
                      && !racialTools.includes(candidate)
                  }
                  if (choice.kind === 'language') {
                    return !languageGrantedOutsideOrigin(candidate, 'background')
                      && !racialLanguages.includes(candidate)
                  }
                  return true
                })}
                values={backgroundChoices[choice.id] ?? []}
                onChange={(values) => updateBackgroundChoice(choice.id, values)}
              />
            ))}
            {duplicateBackgroundSkills.map((skill) => (
              <Field key={skill} label={`Alternative for duplicate ${labelForId(skill)} proficiency`}>
                <select
                  value={backgroundReplacements.skills[skill] ?? ''}
                  onChange={(event) => {
                    const selectedValue = event.currentTarget.value
                    setBackgroundReplacements((current) => ({
                      ...current, skills: { ...current.skills, [skill]: selectedValue },
                    }))
                    setApplied(false)
                    onDirty()
                  }}
                  className="w-full rounded-lg border border-[var(--line)] bg-[var(--panel)] px-3 py-2 text-[var(--ink)]"
                >
                  <option value="">Choose a different skill…</option>
                  {SKILL_IDS_2014.filter((candidate) => !state.skillProficiency[candidate] && !racialSkills.includes(candidate)).map((candidate) => (
                    <option key={candidate} value={candidate}>{labelForId(candidate)}</option>
                  ))}
                </select>
              </Field>
            ))}
            {duplicateBackgroundTools.map((tool) => (
              <Field key={tool} label={`Alternative for duplicate ${labelForId(tool)} tool proficiency`}>
                <select
                  value={backgroundReplacements.tools[tool] ?? ''}
                  onChange={(event) => {
                    const selectedValue = event.currentTarget.value
                    setBackgroundReplacements((current) => ({
                      ...current, tools: { ...current.tools, [tool]: selectedValue },
                    }))
                    setApplied(false)
                    onDirty()
                  }}
                  className="w-full rounded-lg border border-[var(--line)] bg-[var(--panel)] px-3 py-2 text-[var(--ink)]"
                >
                  <option value="">Choose a different tool…</option>
                  {TOOL_PROFICIENCY_IDS_2014.filter((candidate) =>
                    !racialTools.includes(candidate)
                    && !selectedBackgroundTools.includes(candidate)
                    && !Object.entries(backgroundReplacements.tools).some(([original, replacement]) => original !== tool && replacement === candidate)
                  ).map((candidate) => (
                    <option key={candidate} value={candidate}>{labelForId(candidate)}</option>
                  ))}
                </select>
              </Field>
            ))}
            {duplicateBackgroundLanguages.map((language) => (
              <Field key={language} label={`Alternative for duplicate ${labelForId(language)} language`}>
                <select
                  value={backgroundReplacements.languages[language] ?? ''}
                  onChange={(event) => {
                    const selectedValue = event.currentTarget.value
                    setBackgroundReplacements((current) => ({
                      ...current, languages: { ...current.languages, [language]: selectedValue },
                    }))
                    setApplied(false)
                    onDirty()
                  }}
                  className="w-full rounded-lg border border-[var(--line)] bg-[var(--panel)] px-3 py-2 text-[var(--ink)]"
                >
                  <option value="">Choose a different language…</option>
                  {LANGUAGE_OPTIONS_2014.filter((candidate) =>
                    !racialLanguages.includes(candidate)
                    && !(state.languages ?? []).includes(candidate)
                    && !selectedBackgroundLanguages.includes(candidate)
                    && !Object.entries(backgroundReplacements.languages).some(([original, replacement]) => original !== language && replacement === candidate)
                  ).map((candidate) => (
                    <option key={candidate} value={candidate}>{labelForId(candidate)}</option>
                  ))}
                </select>
              </Field>
            ))}
            {background.equipmentChoices.filter((choice) => !background.choices.some((existing) => existing.id === choice.id)).map((choice) => (
              <ChoiceField
                key={choice.id}
                label={choice.label}
                count={1}
                options={choice.options.map((option) => option.id)}
                values={backgroundChoices[choice.id] ?? []}
                onChange={(values) => updateBackgroundChoice(choice.id, values)}
              />
            ))}
            <Field label={background.featureName + ' — notes or character-specific details'}>
              <TextArea
                value={backgroundFeatureNotes}
                onChange={(value) => { setBackgroundFeatureNotes(value); setApplied(false); onDirty() }}
                rows={3}
                placeholder={background.featureSummary}
              />
            </Field>
          </>
        ) : null}
        {backgroundId === 'custom' ? (
          <>
            <Field label="Custom background name">
              <TextInput value={customBackground} onChange={(value) => { setCustomBackground(value); setApplied(false); onDirty() }} placeholder="Background name" />
            </Field>
            <ChoiceField
              label="Choose two skill proficiencies"
              count={2}
              options={[...new Set([...customSkillOptions, ...customBackgroundSkills])]}
              values={customBackgroundSkills}
              onChange={(values) => { setCustomBackgroundSkills(values); setApplied(false); onDirty() }}
            />
            <ChoiceField
              label="Choose two tool proficiencies and/or languages"
              count={2}
              options={[...new Set([...customToolLanguageOptions, ...customBackgroundToolLanguages])]}
              values={customBackgroundToolLanguages}
              onChange={(values) => { setCustomBackgroundToolLanguages(values); setApplied(false); onDirty() }}
            />
            <Field label="Custom background feature, equipment and other notes">
              <TextArea value={backgroundFeatureNotes} onChange={(value) => { setBackgroundFeatureNotes(value); setApplied(false); onDirty() }} rows={4} placeholder="Record the background feature, starting equipment and any other custom details. Proficiencies selected above are applied automatically." />
            </Field>
          </>
        ) : null}
        {error ? <p role="alert" className="rounded-lg border border-[#c44532] p-2 text-sm">{error}</p> : null}
        {applied ? <p className="text-sm text-[#6caa78]">Race and background benefits applied to this draft.</p> : null}
        <BigButton onClick={apply}>Apply race and background</BigButton>
      </div>
    </Panel>
  )
}
