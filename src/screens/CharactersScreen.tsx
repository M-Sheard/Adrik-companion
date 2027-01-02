import { useRef, useState } from 'react'
import { ChoiceList } from '../components/ChoiceList.tsx'
import { CreationSpellChoices } from '../components/CreationSpellChoices.tsx'
import { CreationOriginChoices } from '../components/CreationOriginChoices.tsx'
import { CreationAbilityImprovements } from '../components/CreationAbilityImprovements.tsx'
import { CreationStartingEquipment, type StartingEquipmentDraft } from '../components/CreationStartingEquipment.tsx'
import { BigButton, Field, Modal, Panel, Select, TextInput } from '../components/ui.tsx'
import { createBlankCharacter, parseAbilityScore } from '../data/defaults.ts'
import type { CharacterStore } from '../hooks/useCharacter.ts'
import {
  applyCreationFeatureChoice,
  applyCreationSubclass,
  canCompleteCreation,
  creationChoicesFor,
  creationGateReasons,
  finalizeCreationSheet,
  shouldPresentCreationChoices,
} from '../logic/choiceCompletion.ts'
import { characterFileName } from '../logic/characterLibrary.ts'
import { revalidateAppliedBackground } from '../logic/backgrounds2014.ts'
import { applyStartingAbilityImprovements } from '../logic/abilityImprovements2014.ts'
import { revalidateAppliedRace } from '../logic/racialTraits2014.ts'
import { recalculateCreationHitPoints } from '../logic/hitPoints.ts'
import { STANDARD_ARRAY_2014, pointBuyTotal2014, reassignStandardArrayScore2014, updatePointBuyScore2014, validateAbilityScores2014, type AbilityScoreMethod2014 } from '../logic/abilityScores2014.ts'
import { abilityModifier2014, recommendedAbilities2014, rollAbilityScores2014 } from '../logic/abilityScoreGuidance2014.ts'
import { migrateCharacter } from '../logic/validate.ts'
import type { Ability, CharacterRecord, CharacterState, RulesetId } from '../types.ts'
import { ABILITIES, ABILITY_LABELS, RULESET_2014_5E, RULESET_2024_5E } from '../types.ts'
import type { LibraryBackupSummary } from '../logic/backup.ts'
import {
  CUSTOM_CLASS_ID,
  CUSTOM_RACE_ID,
  buildNewCharacterDraft,
  creationClassOptions,
  creationRaceOptions,
  subclassRequiredFor,
} from '../logic/characterCreation.ts'
import { DEFAULT_NEW_CHARACTER_RULESET, rulesetLabel } from '../logic/ruleset.ts'

function portraitLetter(name: string): string {
  const trimmed = name.trim()
  return trimmed ? trimmed[0]!.toUpperCase() : '?'
}

function summary(record: CharacterRecord): string {
  const { race, className, subclass, level } = record.state.identity
  const bits = [
    rulesetLabel(record.ruleset),
    race,
    className ? `Level ${level} ${className}` : `Level ${level}`,
    subclass,
  ].filter((part) => part && String(part).trim())
  return bits.join(' · ') || 'No class details yet'
}

function download(record: CharacterRecord, text: string) {
  const blob = new Blob([text], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = characterFileName(record.state)
  a.click()
  URL.revokeObjectURL(url)
}

export function CharactersScreen({
  store,
  onOpen,
}: {
  store: CharacterStore
  onOpen: () => void
}) {
  const fileRef = useRef<HTMLInputElement>(null)
  const [name, setName] = useState('')
  const [raceId, setRaceId] = useState('')
  const [customRace, setCustomRace] = useState('')
  const [classId, setClassId] = useState('')
  const [customClass, setCustomClass] = useState('')
  const [subclassId, setSubclassId] = useState('')
  const [customSubclass, setCustomSubclass] = useState('')
  const [level, setLevel] = useState('1')
  const [abilities, setAbilities] = useState<Record<Ability, string>>({
    str: '',
    dex: '',
    con: '',
    int: '',
    wis: '',
    cha: '',
  })
  const [abilityScoreMethod, setAbilityScoreMethod] = useState<AbilityScoreMethod2014>('manual')
  const [abilityScoreExperience, setAbilityScoreExperience] = useState<'guided' | 'rules-first'>('guided')
  const [rolledScorePool, setRolledScorePool] = useState<number[]>([])
  const [rolledAssignments, setRolledAssignments] = useState([0, 1, 2, 3, 4, 5])
  const [abilityScoreError, setAbilityScoreError] = useState<string | null>(null)
  const [ruleset, setRuleset] = useState<RulesetId>(DEFAULT_NEW_CHARACTER_RULESET)
  const [createError, setCreateError] = useState<string | null>(null)
  const [creationSheet, setCreationSheet] = useState<CharacterState | null>(null)
  const [creationRuleset, setCreationRuleset] = useState<RulesetId | null>(null)
  const [creationMessage, setCreationMessage] = useState<string | null>(null)
  const [creationGateError, setCreationGateError] = useState<string | null>(null)
  const [creationOriginsApplied, setCreationOriginsApplied] = useState(false)
  const [creationEquipmentApplied, setCreationEquipmentApplied] = useState(false)
  const [creationStartingEquipment, setCreationStartingEquipment] = useState<StartingEquipmentDraft | null>(null)
  const classOptions = creationClassOptions(ruleset)
  const raceOptions = creationRaceOptions(ruleset)
  const selectedClass = classOptions.find((row) => row.id === classId)
  const abilityGuidance = recommendedAbilities2014(selectedClass?.name ?? '')
  const parsedLevel = Math.max(1, Math.min(20, Math.floor(Number(level) || 1)))
  const subclassNeeded = subclassRequiredFor(classId, parsedLevel, ruleset)
  const catalogClasses = classOptions.filter((row) => row.id !== CUSTOM_CLASS_ID)
  const automatedClasses = catalogClasses.filter((row) => row.implemented)
  const sheetOnlyClasses = catalogClasses.filter((row) => !row.implemented)
  const customClassOption = classOptions.find((row) => row.id === CUSTOM_CLASS_ID)
  const automatedSubclasses = (selectedClass?.subclasses ?? []).filter((row) => row.implemented)
  const sheetOnlySubclasses = (selectedClass?.subclasses ?? []).filter((row) => !row.implemented)

  function resetCreationChoices() {
    setRaceId('')
    setCustomRace('')
    setClassId('')
    setCustomClass('')
    setSubclassId('')
    setCustomSubclass('')
    setCreateError(null)
  }
  const [message, setMessage] = useState<string | null>(null)
  const [messageOk, setMessageOk] = useState(false)
  const [pendingDelete, setPendingDelete] = useState<string | null>(null)
  const [libraryPreview, setLibraryPreview] = useState<{ text: string; summary: LibraryBackupSummary } | null>(null)
  const [confirmReplace, setConfirmReplace] = useState(false)
  const [confirmMerge, setConfirmMerge] = useState(false)
  const [backupBusy, setBackupBusy] = useState(false)
  const active = store.library.characters.filter((record) => !record.archived)
  const archived = store.library.characters.filter((record) => record.archived)

  function fail(reason: string) {
    setMessageOk(false)
    setMessage(reason)
  }

  function succeed(reason: string) {
    setMessageOk(true)
    setMessage(reason)
  }

  function open(id: string) {
    const result = store.openCharacter(id)
    if (result && !result.ok) {
      fail(result.reason)
      return
    }
    onOpen()
  }

  return (
    <div className="space-y-4 pb-16">
      <header>
        <h1 className="text-3xl">Characters</h1>
        <p className="text-[var(--muted)]">
          Each character has its own sheet. Changing one never overwrites another.
        </p>
      </header>

      {message ? (
        <p
          className={`rounded-xl border p-3 text-sm ${
            messageOk ? 'border-[#3f6d4e] bg-[#162016]' : 'border-[#c44532] bg-[#2a1614]'
          }`}
        >
          {message}
        </p>
      ) : null}

      {active.length === 0 && archived.length === 0 ? (
        <Panel>
          <h2 className="text-2xl">No characters yet</h2>
          <p className="text-sm panel-muted">
            This device is empty. Create a character below or restore a library backup. No character is created automatically.
          </p>
        </Panel>
      ) : null}

      <div className="space-y-3">
        {active.map((record) => (
          <CharacterCard
            key={record.id}
            record={record}
            selected={record.id === store.activeCharacterId}
            pendingDelete={pendingDelete === record.id}
            onOpen={() => open(record.id)}
            onDuplicate={() => {
              const result = store.copyCharacter(record.id)
              if (result && !result.ok) fail(result.reason)
              else onOpen()
            }}
            onArchive={() => {
              const result = store.archiveCharacter(record.id)
              if (result && !result.ok) fail(result.reason)
            }}
            onExport={() => download(record, store.exportCharacterText(record))}
            onAskDelete={() => setPendingDelete(record.id)}
            onCancelDelete={() => setPendingDelete(null)}
            onConfirmDelete={() => {
              const result = store.deleteCharacter(record.id)
              setPendingDelete(null)
              if (result && !result.ok) fail(result.reason)
            }}
          />
        ))}
      </div>

      <Panel>
        <h2 className="text-2xl">New character</h2>
        <p className="text-sm panel-muted">
          New characters default to the 2014 Player’s Handbook. You can explicitly choose 2024. Every new character starts
          with its own blank sheet and does not inherit another character’s spells, gear, or story.
        </p>
        <div className="mt-3 grid gap-2">
          <Field label="Name">
            <TextInput value={name} onChange={setName} placeholder="Character name" />
          </Field>
          <Field label="Rules" hint="Each character keeps the ruleset you pick. Existing characters are not changed.">
            <div className="grid grid-cols-2 gap-2">
              <BigButton
                tone={ruleset === RULESET_2024_5E ? 'gold' : 'ink'}
                onClick={() => {
                  setRuleset(RULESET_2024_5E)
                  resetCreationChoices()
                }}
              >
                D&D 5e 2024
              </BigButton>
              <BigButton
                tone={ruleset === RULESET_2014_5E ? 'gold' : 'ink'}
                onClick={() => {
                  setRuleset(RULESET_2014_5E)
                  resetCreationChoices()
                }}
              >
                D&D 5e 2014
              </BigButton>
            </div>
          </Field>
          {ruleset === RULESET_2024_5E ? (
            <p className="text-sm panel-muted">
              2024 classes are not in the catalogue yet. Use Custom / Homebrew for class. 2024 class features are not
              automated. The sheet still stores 2024 so it will not be treated as 2014.
            </p>
          ) : null}
          <div className="grid grid-cols-2 gap-2">
            <Field
              label={ruleset === RULESET_2024_5E ? 'Species' : 'Race'}
              hint={ruleset === RULESET_2024_5E
                ? 'Names only. Unsupported species benefits are recorded manually.'
                : 'Supported 2014 racial benefits and choices are applied during creation; some traits remain manual.'
              }
            >
              <Select value={raceId} onChange={setRaceId}>
                <option value="">Choose…</option>
                {raceOptions.map((row) => (
                  <option key={row.id} value={row.id}>
                    {row.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field
              label="Class"
              hint={
                selectedClass && selectedClass.id !== CUSTOM_CLASS_ID
                  ? selectedClass.implemented
                    ? `Hit die d${selectedClass.hitDie}. Class features are automated.`
                    : `Hit die d${selectedClass.hitDie}. Features for this class are not automated.`
                  : selectedClass?.id === CUSTOM_CLASS_ID
                    ? 'Hit die defaults to d8. Homebrew classes are not automated.'
                    : undefined
              }
            >
              <Select
                value={classId}
                onChange={(value) => {
                  setClassId(value)
                  setSubclassId('')
                  setCustomSubclass('')
                }}
              >
                <option value="">Choose a class</option>
                {automatedClasses.length ? (
                  <optgroup label="Automated">
                    {automatedClasses.map((row) => (
                      <option key={row.id} value={row.id}>
                        {row.name}
                      </option>
                    ))}
                  </optgroup>
                ) : null}
                {sheetOnlyClasses.length ? (
                  <optgroup label="Not automated">
                    {sheetOnlyClasses.map((row) => (
                      <option key={row.id} value={row.id}>
                        {row.name}
                      </option>
                    ))}
                  </optgroup>
                ) : null}
                {customClassOption ? (
                  <option value={customClassOption.id}>{customClassOption.name}</option>
                ) : null}
              </Select>
            </Field>
            {raceId === CUSTOM_RACE_ID ? (
              <div className="col-span-2">
                <Field label="Custom race / species">
                  <TextInput
                    value={customRace}
                    onChange={setCustomRace}
                    placeholder="Your race or species name"
                  />
                </Field>
              </div>
            ) : null}
            {classId === CUSTOM_CLASS_ID ? (
              <div className="col-span-2">
                <Field label="Custom class">
                  <TextInput value={customClass} onChange={setCustomClass} placeholder="Your class name" />
                </Field>
              </div>
            ) : null}
            {classId === CUSTOM_CLASS_ID ? (
              <Field label="Subclass" hint="Optional homebrew subclass name.">
                <TextInput value={customSubclass} onChange={setCustomSubclass} placeholder="Optional" />
              </Field>
            ) : subclassNeeded ? (
              <Field
                label="Subclass"
                hint={
                  selectedClass
                    ? `${selectedClass.name} chooses a subclass at level ${selectedClass.subclassLevel}.`
                    : undefined
                }
              >
                <Select value={subclassId} onChange={setSubclassId}>
                  <option value="">Choose…</option>
                  {automatedSubclasses.length ? (
                    <optgroup label="Automated">
                      {automatedSubclasses.map((row) => (
                        <option key={row.id} value={row.id}>
                          {row.name}
                        </option>
                      ))}
                    </optgroup>
                  ) : null}
                  {sheetOnlySubclasses.length ? (
                    <optgroup label="Not automated">
                      {sheetOnlySubclasses.map((row) => (
                        <option key={row.id} value={row.id}>
                          {row.name}
                        </option>
                      ))}
                    </optgroup>
                  ) : null}
                </Select>
              </Field>
            ) : (
              <Field
                label="Subclass"
                hint={
                  selectedClass
                    ? `Choose this at level ${selectedClass.subclassLevel}.`
                    : 'Pick a class first.'
                }
              >
                <Select value="" onChange={() => undefined} disabled>
                  <option value="">
                    {selectedClass ? `At level ${selectedClass.subclassLevel}` : 'Pick a class first'}
                  </option>
                </Select>
              </Field>
            )}
            <Field label="Level">
              <TextInput
                type="number"
                value={level}
                onChange={(value) => {
                  setLevel(value)
                  const nextLevel = Math.max(1, Math.min(20, Math.floor(Number(value) || 1)))
                  if (selectedClass && nextLevel < selectedClass.subclassLevel) setSubclassId('')
                }}
              />
            </Field>
            <Field label="Ability score experience" hint="Choose how much help you want. Both modes use the same rules and character data.">
              <div className="grid grid-cols-2 gap-2">
                <BigButton tone={abilityScoreExperience === 'guided' ? 'gold' : 'ink'} onClick={() => setAbilityScoreExperience('guided')}>Guided</BigButton>
                <BigButton tone={abilityScoreExperience === 'rules-first' ? 'gold' : 'ink'} onClick={() => setAbilityScoreExperience('rules-first')}>Rules-first</BigButton>
              </div>
            </Field>
            {abilityScoreExperience === 'guided' ? (
              <div className="rounded-xl border border-[var(--line)] p-3 text-sm">
                <p className="font-semibold">Class guidance</p>
                {abilityGuidance ? (
                  <>
                    <p className="mt-1 panel-muted">For a {selectedClass?.name}, consider prioritising {abilityGuidance.primary.map((ability) => ABILITY_LABELS[ability]).join(' → ')}.</p>
                    <p className="mt-1 panel-muted">{abilityGuidance.explanation}</p>
                  </>
                ) : (
                  <p className="mt-1 panel-muted">Choose a class to see suggested ability priorities. These are optional suggestions, not rules or automatic assignments.</p>
                )}
              </div>
            ) : null}
            <Field label="Ability score method">
              <select
                value={abilityScoreMethod}
                onChange={(event) => {
                  const method = event.currentTarget.value as AbilityScoreMethod2014
                  setAbilityScoreMethod(method)
                  setAbilityScoreError(null)
                  setRolledScorePool([])
                  setRolledAssignments([0, 1, 2, 3, 4, 5])
                  if (method === 'standard-array') {
                    setAbilities(Object.fromEntries(ABILITIES.map((ability, index) => [ability, String(STANDARD_ARRAY_2014[index])])) as Record<Ability, string>)
                  } else if (method === 'point-buy') {
                    setAbilities(Object.fromEntries(ABILITIES.map((ability) => [ability, '8'])) as Record<Ability, string>)
                  } else if (method === 'rolled') {
                    setAbilities({ str: '', dex: '', con: '', int: '', wis: '', cha: '' })
                  }
                }}
                className="w-full rounded-lg border border-[var(--line)] bg-[var(--panel)] px-3 py-2 text-[var(--ink)]"
              >
                <option value="standard-array">Standard array (15, 14, 13, 12, 10, 8)</option>
                <option value="point-buy">Point buy (27 points)</option>
                <option value="rolled">Rolled scores (enter your 4d6-drop-lowest results)</option>
                <option value="manual">Manual / DM-approved scores</option>
              </select>
            </Field>
            {abilityScoreMethod === 'point-buy' ? (
              <p className="text-sm panel-muted">Point buy spent: {pointBuyTotal2014(Object.fromEntries(ABILITIES.map((ability) => [ability, Number(abilities[ability])])) as Record<Ability, number>)} / 27 points. You have {27 - pointBuyTotal2014(Object.fromEntries(ABILITIES.map((ability) => [ability, Number(abilities[ability])])) as Record<Ability, number>)} points remaining. Scores range from 8 to 15.</p>
            ) : null}
            {abilityScoreMethod === 'rolled' ? (
              <div className="rounded-xl border border-[var(--line)] p-3">
                <p className="text-sm panel-muted">Roll six scores using 4d6, dropping the lowest die each time. You can roll here or enter results from physical dice.</p>
                <BigButton className="mt-2" tone="ink" onClick={() => {
                  const results = rollAbilityScores2014()
                  setRolledScorePool(results)
                  setRolledAssignments([0, 1, 2, 3, 4, 5])
                  setAbilities(Object.fromEntries(ABILITIES.map((ability, index) => [ability, String(results[index])])) as Record<Ability, string>)
                  setAbilityScoreError(null)
                }}>Roll six scores</BigButton>
                {rolledScorePool.length === 6 ? <p className="mt-2 text-sm panel-muted">Your results: {rolledScorePool.join(', ')}. Choose which rolled result belongs to each ability below; choosing an already assigned result swaps the two abilities.</p> : null}
              </div>
            ) : null}
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {ABILITIES.map((ability, abilityIndex) => (
                <Field key={ability} label={ABILITY_LABELS[ability]}>
                  {abilityScoreMethod === 'standard-array' ? (
                    <select
                      value={abilities[ability]}
                      onChange={(event) => {
                        // Capture the value before the state updater runs; React may clear currentTarget afterwards.
                        const selectedScore = event.currentTarget.value
                        setAbilities((current) => reassignStandardArrayScore2014(current, ability, selectedScore))
                        setAbilityScoreError(null)
                      }}
                      className="w-full rounded-lg border border-[var(--line)] bg-[var(--panel)] px-3 py-2 text-[var(--ink)]"
                    >
                      <option value="">Choose score</option>
                      {STANDARD_ARRAY_2014.map((score) => (
                        <option key={score} value={score}>{score}</option>
                      ))}
                    </select>
                  ) : abilityScoreMethod === 'point-buy' ? (
                    <select
                      value={abilities[ability]}
                      onChange={(event) => {
                        // Capture the selection before React can clear currentTarget.
                        const selectedScore = event.currentTarget.value
                        const result = updatePointBuyScore2014(abilities, ability, selectedScore)
                        if (!result.ok) setAbilityScoreError(result.error)
                        else {
                          setAbilities(result.scores)
                          setAbilityScoreError(null)
                        }
                      }}
                      className="w-full rounded-lg border border-[var(--line)] bg-[var(--panel)] px-3 py-2 text-[var(--ink)]"
                    >
                      {Array.from({ length: 8 }, (_, index) => index + 8).map((score) => <option key={score} value={score}>{score}</option>)}
                    </select>
                  ) : abilityScoreMethod === 'rolled' && rolledScorePool.length === 6 ? (
                    <select
                      value={String(rolledAssignments[abilityIndex])}
                      onChange={(event) => {
                        const selectedIndex = Number(event.currentTarget.value)
                        const previousIndex = rolledAssignments[abilityIndex]!
                        const otherAbilityIndex = rolledAssignments.indexOf(selectedIndex)
                        const nextAssignments = [...rolledAssignments]
                        nextAssignments[abilityIndex] = selectedIndex
                        if (otherAbilityIndex >= 0 && otherAbilityIndex !== abilityIndex) nextAssignments[otherAbilityIndex] = previousIndex
                        setRolledAssignments(nextAssignments)
                        setAbilities(Object.fromEntries(ABILITIES.map((key, index) => [key, String(rolledScorePool[nextAssignments[index]])])) as Record<Ability, string>)
                        setAbilityScoreError(null)
                      }}
                      className="w-full rounded-lg border border-[var(--line)] bg-[var(--panel)] px-3 py-2 text-[var(--ink)]"
                    >
                      {rolledScorePool.map((score, index) => <option key={index} value={index}>Roll {index + 1}: {score}</option>)}
                    </select>
                  ) : (
                    <TextInput
                      type="number"
                      value={abilities[ability]}
                      onChange={(value) => { setAbilities((current) => ({ ...current, [ability]: value })); setAbilityScoreError(null) }}
                    />
                  )}
                </Field>
              ))}
            </div>
            {abilityScoreError ? <p role="alert" className="text-sm text-[#c44532]">{abilityScoreError}</p> : null}
            <div className="grid grid-cols-3 gap-2">
              {ABILITIES.map((ability) => {
                const score = Number(abilities[ability])
                return <div key={ability} className="rounded-lg bg-[var(--panel)] p-2 text-center"><p className="text-xs panel-muted">{ABILITY_LABELS[ability]}</p><p className="text-lg font-semibold">{Number.isFinite(score) && abilities[ability] !== '' ? `${score >= 10 ? '+' : ''}${abilityModifier2014(score)}` : '—'}</p><p className="text-[10px] panel-muted">modifier</p></div>
              })}
            </div>
            <p className="text-sm panel-muted">
              These are base scores. 2014 racial increases and later Ability Score Improvements are applied separately, so they are not counted here. Class guidance is optional and never changes your scores.
            </p>
          </div>
          {createError ? (
            <p role="alert" className="rounded-xl border border-[#c44532] bg-[#2a1614] p-3 text-sm text-[#f7efdc]">
              {createError}
            </p>
          ) : null}
          <BigButton
            onClick={() => {
              const built = buildNewCharacterDraft({
                name,
                ruleset,
                raceId,
                customRace,
                classId,
                customClass,
                subclassId,
                customSubclass,
                level: parsedLevel,
              })
              if (!built.ok) {
                setCreateError(built.reason)
                return
              }
              const scores = {} as Record<Ability, number>
              for (const ability of ABILITIES) {
                const score = parseAbilityScore(abilities[ability])
                if (score == null) {
                  setCreateError('Enter all six ability scores as whole numbers from 1 to 30.')
                  return
                }
                scores[ability] = score
              }
              const scoreErrors = validateAbilityScores2014(scores, abilityScoreMethod)
              if (scoreErrors.length) {
                setCreateError(scoreErrors.join(' '))
                return
              }
              const draft = { ...built.draft, abilities: scores }
              const sheet = migrateCharacter(createBlankCharacter(draft), draft.ruleset)
              if (built.draft.ruleset === RULESET_2014_5E || shouldPresentCreationChoices(sheet, built.draft.ruleset)) {
                setCreationSheet(sheet)
                setCreationRuleset(draft.ruleset)
                setCreationMessage(null)
                setCreationGateError(null)
                setCreationOriginsApplied(false)
                setCreationEquipmentApplied(false)
                setCreationStartingEquipment(null)
                setCreateError(null)
                return
              }
              const result = store.makeCharacter(draft)
              if (result && !result.ok) setCreateError(result.reason)
              else {
                setName('')
                setRaceId('')
                setCustomRace('')
                setClassId('')
                setCustomClass('')
                setSubclassId('')
                setCustomSubclass('')
                setLevel('1')
                setAbilities({ str: '', dex: '', con: '', int: '', wis: '', cha: '' })
                setRuleset(DEFAULT_NEW_CHARACTER_RULESET)
                setCreateError(null)
                onOpen()
              }
            }}
          >
            Create character
          </BigButton>
        </div>
      </Panel>

      <Panel>
        <h2 className="text-2xl">Backup and Restore</h2>
        <p className="text-sm panel-muted">
          Export every character, including archived sheets, to a JSON file you choose. Import a backup to preview it,
          then replace this device’s library or merge characters in. Duplicate ids keep the current sheet and import the
          backup copy under a new id.
        </p>
        <div className="mt-3 grid gap-2">
          <BigButton
            disabled={backupBusy || !store.storageReady}
            onClick={() => {
              void (async () => {
                setBackupBusy(true)
                try {
                  const result = await store.exportLibraryToDevice()
                  if (result.status === 'cancelled') return
                  if (result.status === 'failed') fail(result.message)
                  else succeed('Library backup exported.')
                } finally {
                  setBackupBusy(false)
                }
              })()
            }}
          >
            {backupBusy ? 'Working…' : 'Export library'}
          </BigButton>
          <BigButton
            tone="ink"
            disabled={backupBusy || !store.storageReady}
            onClick={() => {
              void (async () => {
                setBackupBusy(true)
                try {
                  const picked = await store.pickLibraryBackupFile()
                  if (picked.status === 'cancelled') return
                  if (picked.status === 'invalid') {
                    fail(picked.errors.join(' '))
                    return
                  }
                  setConfirmReplace(false)
                  setConfirmMerge(false)
                  setLibraryPreview({ text: picked.text, summary: picked.summary })
                } finally {
                  setBackupBusy(false)
                }
              })()
            }}
          >
            Import backup
          </BigButton>
        </div>
      </Panel>

      {creationSheet && creationRuleset ? (
        <Modal
          title="Character creation choices"
          onClose={() => {
            setCreationSheet(null)
            setCreationRuleset(null)
            setCreationMessage(null)
            setCreationGateError(null)
            setCreationOriginsApplied(false)
            setCreationEquipmentApplied(false)
            setCreationStartingEquipment(null)
          }}
        >
          <div className="flex max-h-[70vh] flex-col gap-3 text-sm">
            <div className="min-h-0 flex-1 space-y-3 overflow-y-auto">
            <p>
              {creationSheet.identity.name} still has required choices at level {creationSheet.identity.level}.
              Creation is not complete until mandatory choices available at this level are chosen, in order.
              Optional choices can wait.
            </p>
            {creationRuleset === RULESET_2014_5E ? (
              <CreationOriginChoices
                state={creationSheet}
                raceId={raceId}
                ruleset={creationRuleset}
                reviewRequired={!creationOriginsApplied}
                onApply={(next) => {
                  setCreationSheet(next)
                  setCreationOriginsApplied(true)
                  setCreationGateError(null)
                }}
                onDirty={() => {
                  setCreationOriginsApplied(false)
                  setCreationEquipmentApplied(false)
                  setCreationStartingEquipment(null)
                }}
              />
            ) : null}
            {creationRuleset === RULESET_2014_5E ? (
              <CreationAbilityImprovements
                state={creationSheet}
                ruleset={creationRuleset}
                onChange={(next) => {
                  setCreationSheet(next)
                  setCreationGateError(null)
                }}
              />
            ) : null}
            {creationRuleset === RULESET_2014_5E ? (
              <CreationStartingEquipment
                state={creationSheet}
                reviewRequired={!creationEquipmentApplied}
                onApply={(draft) => {
                  setCreationStartingEquipment(draft)
                  setCreationEquipmentApplied(true)
                  setCreationGateError(null)
                }}
                onDirty={() => {
                  setCreationEquipmentApplied(false)
                  setCreationStartingEquipment(null)
                }}
              />
            ) : null}
            <CreationSpellChoices
              state={creationSheet}
              ruleset={creationRuleset}
              onChange={(next) => {
                setCreationSheet(next)
                setCreationGateError(null)
              }}
              onMessage={setCreationMessage}
            />
            <ChoiceList
              choices={creationChoicesFor(creationSheet, creationRuleset)}
              message={creationMessage}
              onSelect={(featureId, optionIds) => {
                const result = applyCreationFeatureChoice(creationSheet, creationRuleset, featureId, optionIds)
                if (result.ok) {
                  setCreationSheet(result.state)
                  if (creationRuleset === RULESET_2014_5E) {
                    setCreationOriginsApplied(false)
                    setCreationEquipmentApplied(false)
                    setCreationStartingEquipment(null)
                  }
                  setCreationGateError(null)
                }
                return result
              }}
              onSelectSubclass={(subclassId) => {
                const result = applyCreationSubclass(creationSheet, creationRuleset, subclassId)
                if (result.ok) {
                  setCreationSheet(result.state)
                  if (creationRuleset === RULESET_2014_5E) {
                    setCreationOriginsApplied(false)
                    setCreationEquipmentApplied(false)
                    setCreationStartingEquipment(null)
                  }
                  setCreationGateError(null)
                }
                return result
              }}
              onMessage={setCreationMessage}
            />
            </div>
            {creationGateError ? (
              <p role="alert" className="rounded-lg border border-[#c44532] p-2 text-sm">
                {creationGateError}
              </p>
            ) : null}
            <BigButton
              onClick={() => {
                if (creationRuleset === RULESET_2014_5E && !creationEquipmentApplied) {
                  setCreationGateError('Apply the starting equipment and currency choices before finishing character creation.')
                  return
                }
                if (creationRuleset === RULESET_2014_5E && !creationOriginsApplied) {
                  setCreationGateError('Apply the race and background choices before finishing character creation.')
                  return
                }
                const gate = canCompleteCreation(creationSheet, creationRuleset)
                if (!gate.ok) {
                  setCreationGateError(`Still required: ${creationGateReasons(gate).join('; ')}.`)
                  return
                }
                let creationBase = creationSheet
                if (creationRuleset === RULESET_2014_5E) {
                  const raceCheck = revalidateAppliedRace(creationSheet, creationRuleset)
                  if (!raceCheck.ok) {
                    setCreationGateError(raceCheck.errors.join(' '))
                    return
                  }
                  const backgroundCheck = revalidateAppliedBackground(raceCheck.state, creationRuleset)
                  if (!backgroundCheck.ok) {
                    setCreationGateError(backgroundCheck.errors.join(' '))
                    return
                  }
                  creationBase = backgroundCheck.state
                }
                if (creationRuleset === RULESET_2014_5E) {
                  const improvements = applyStartingAbilityImprovements(creationBase)
                  if (!improvements.ok) {
                    setCreationGateError(improvements.errors.join(' '))
                    return
                  }
                  creationBase = improvements.state
                }
                if (creationRuleset === RULESET_2014_5E) {
                  creationBase = recalculateCreationHitPoints(creationBase, creationRuleset)
                }
                const finalized = finalizeCreationSheet(creationBase, creationRuleset)
                const completed = creationRuleset === RULESET_2014_5E && creationStartingEquipment
                  ? {
                      ...finalized,
                      equipment: [...finalized.equipment, ...creationStartingEquipment.equipment],
                      currency: {
                        ...finalized.currency,
                        gp: finalized.currency.gp + creationStartingEquipment.startingGold,
                      },
                      identity: {
                        ...finalized.identity,
                        notes: [
                          finalized.identity.notes,
                          ...creationStartingEquipment.notes,
                        ].filter(Boolean).join('\\n'),
                      },
                    }
                  : finalized
                const result = store.makeCharacterFromState(completed, creationRuleset)
                if (result && !result.ok) {
                  setCreationGateError(result.reason)
                  return
                }
                setCreationSheet(null)
                setCreationRuleset(null)
                setCreationMessage(null)
                setCreationGateError(null)
                setCreationOriginsApplied(false)
                setCreationEquipmentApplied(false)
                setCreationStartingEquipment(null)
                setName('')
                setRaceId('')
                setCustomRace('')
                setClassId('')
                setCustomClass('')
                setSubclassId('')
                setCustomSubclass('')
                setLevel('1')
                setAbilities({ str: '', dex: '', con: '', int: '', wis: '', cha: '' })
                setRuleset(DEFAULT_NEW_CHARACTER_RULESET)
                setCreateError(null)
                onOpen()
              }}
            >
              Finish character
            </BigButton>
          </div>
        </Modal>
      ) : null}

      {libraryPreview ? (
        <Modal
          title="Library backup"
          onClose={() => {
            if (backupBusy) return
            setLibraryPreview(null)
            setConfirmReplace(false)
            setConfirmMerge(false)
          }}
        >
          <p className="text-sm">
            {libraryPreview.summary.characterCount} characters
            {libraryPreview.summary.archivedCount
              ? ` (${libraryPreview.summary.archivedCount} archived)`
              : ''}
            . Active: {libraryPreview.summary.activeName}.
          </p>
          {libraryPreview.summary.savedAt ? (
            <p className="mt-1 text-sm panel-muted">
              Backup date: {new Date(libraryPreview.summary.savedAt).toLocaleString()}
            </p>
          ) : null}
          {libraryPreview.summary.appVersion ? (
            <p className="text-sm panel-muted">App version in file: {libraryPreview.summary.appVersion}</p>
          ) : null}
          <ul className="mt-2 list-disc pl-5 text-sm">
            {libraryPreview.summary.entries.map((item) => (
              <li key={item.id}>
                {item.name} · {rulesetLabel(item.ruleset)}
                {item.archived ? ' · archived' : ''}
              </li>
            ))}
          </ul>
          {libraryPreview.summary.warnings.length ? (
            <ul className="mt-2 list-disc pl-5 text-sm text-[#c44532]">
              {libraryPreview.summary.warnings.map((warning) => (
                <li key={warning}>{warning}</li>
              ))}
            </ul>
          ) : null}
          <p className="mt-3 text-sm">Nothing is changed until you confirm Replace or Merge.</p>
          {confirmReplace ? (
            <div className="mt-3 rounded-lg border border-[#c44532] p-3 text-sm">
              <p>
                Replace every character on this device with this backup? The current library will be replaced. A safety
                copy is stored in the app first. If that copy cannot be verified, nothing is replaced.
              </p>
              <div className="mt-3 grid gap-2">
                <BigButton
                  tone="danger"
                  disabled={backupBusy}
                  onClick={() => {
                    void (async () => {
                      setBackupBusy(true)
                      try {
                        const result = await store.restoreLibraryBackup(libraryPreview.text)
                        if (!result.ok) {
                          fail(result.errors.join(' '))
                          return
                        }
                        setLibraryPreview(null)
                        setConfirmReplace(false)
                        succeed('Library restored from backup.')
                        onOpen()
                      } finally {
                        setBackupBusy(false)
                      }
                    })()
                  }}
                >
                  Confirm replace
                </BigButton>
                <BigButton tone="ink" disabled={backupBusy} onClick={() => setConfirmReplace(false)}>
                  Back
                </BigButton>
              </div>
            </div>
          ) : confirmMerge ? (
            <div className="mt-3 rounded-lg border border-[var(--line)] p-3 text-sm">
              <p>
                Keep the characters already on this device and add the backup’s characters. Duplicate ids are not
                overwritten; those imported sheets receive new ids.
              </p>
              <div className="mt-3 grid gap-2">
                <BigButton
                  disabled={backupBusy}
                  onClick={() => {
                    void (async () => {
                      setBackupBusy(true)
                      try {
                        const result = await store.mergeLibraryBackup(libraryPreview.text)
                        if (!result.ok) {
                          fail(result.errors.join(' '))
                          return
                        }
                        setLibraryPreview(null)
                        setConfirmMerge(false)
                        const reassigned = result.report.reassigned.length
                        succeed(
                          reassigned
                            ? `Merged ${result.report.imported} character(s). ${reassigned} already existed and were imported with new ids.`
                            : `Merged ${result.report.imported} character(s). Existing sheets were not overwritten.`,
                        )
                      } finally {
                        setBackupBusy(false)
                      }
                    })()
                  }}
                >
                  Confirm merge
                </BigButton>
                <BigButton tone="ink" disabled={backupBusy} onClick={() => setConfirmMerge(false)}>
                  Back
                </BigButton>
              </div>
            </div>
          ) : (
            <div className="mt-3 grid gap-2">
              <BigButton tone="danger" disabled={backupBusy} onClick={() => setConfirmReplace(true)}>
                Replace current library
              </BigButton>
              <BigButton disabled={backupBusy} onClick={() => setConfirmMerge(true)}>
                Merge into current library
              </BigButton>
              <BigButton
                tone="ink"
                disabled={backupBusy}
                onClick={() => {
                  setLibraryPreview(null)
                  setConfirmReplace(false)
                  setConfirmMerge(false)
                }}
              >
                Cancel
              </BigButton>
            </div>
          )}
        </Modal>
      ) : null}

      <Panel>
        <h2 className="text-2xl">Import as a new character</h2>
        <p className="text-sm panel-muted">
          Adds a sheet from a JSON backup. Existing characters on this device are left alone.
        </p>
        <div className="mt-3">
          <BigButton tone="ink" onClick={() => fileRef.current?.click()}>
            Import JSON
          </BigButton>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={async (e) => {
              const file = e.target.files?.[0]
              e.target.value = ''
              if (!file) return
              const text = await file.text()
              const result = store.importAsNewCharacter(text)
              if (!result.ok) fail(result.errors.join(' '))
              else onOpen()
            }}
          />
        </div>
      </Panel>

      {archived.length ? (
        <section className="space-y-3">
          <h2 className="text-xl text-[var(--gold)]">Archived</h2>
          <p className="text-sm text-[var(--muted)]">Restore an archived character before using it in play.</p>
          {archived.map((record) => (
            <Panel key={record.id}>
              <div className="flex gap-3">
                <Portrait name={record.state.identity.name} />
                <div className="min-w-0 flex-1">
                  <p className="font-[Palatino,Georgia,serif] text-xl">{record.state.identity.name}</p>
                  <p className="text-sm panel-muted">{summary(record)}</p>
                </div>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2">
                <BigButton
                  onClick={() => {
                    const result = store.restoreCharacter(record.id)
                    if (result && !result.ok) fail(result.reason)
                  }}
                >
                  Restore
                </BigButton>
                <BigButton
                  tone="danger"
                  onClick={() => {
                    const result = store.deleteCharacter(record.id)
                    if (result && !result.ok) fail(result.reason)
                  }}
                >
                  Delete
                </BigButton>
              </div>
            </Panel>
          ))}
        </section>
      ) : null}
    </div>
  )
}

function Portrait({ name }: { name: string }) {
  return (
    <div
      aria-hidden
      className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-[#2a231c] font-[Palatino,Georgia,serif] text-2xl text-[#d4b45a]"
    >
      {portraitLetter(name)}
    </div>
  )
}

function CharacterCard({
  record,
  selected,
  pendingDelete,
  onOpen,
  onDuplicate,
  onArchive,
  onExport,
  onAskDelete,
  onCancelDelete,
  onConfirmDelete,
}: {
  record: CharacterRecord
  selected: boolean
  pendingDelete: boolean
  onOpen: () => void
  onDuplicate: () => void
  onArchive: () => void
  onExport: () => void
  onAskDelete: () => void
  onCancelDelete: () => void
  onConfirmDelete: () => void
}) {
  const campaign = record.state.identity.campaign.trim()
  return (
    <Panel className={selected ? 'ring-2 ring-[#8a3b12]' : ''}>
      <div className="flex gap-3">
        <Portrait name={record.state.identity.name} />
        <div className="min-w-0 flex-1">
          <p className="font-[Palatino,Georgia,serif] text-xl">{record.state.identity.name}</p>
          <p className="text-sm">{summary(record)}</p>
          {campaign ? <p className="text-sm panel-muted">{campaign}</p> : null}
          {selected ? <p className="mt-1 text-xs font-semibold uppercase tracking-wide">Open now</p> : null}
        </div>
      </div>
      {pendingDelete ? (
        <div className="mt-3 rounded-lg border border-[#c44532] p-3 text-sm">
          <p>Delete {record.state.identity.name}? This cannot be undone from this screen.</p>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <BigButton tone="danger" onClick={onConfirmDelete}>
              Delete
            </BigButton>
            <BigButton tone="ink" onClick={onCancelDelete}>
              Cancel
            </BigButton>
          </div>
        </div>
      ) : (
        <div className="mt-3 grid grid-cols-2 gap-2">
          <BigButton onClick={onOpen}>{selected ? 'Back to sheet' : 'Open'}</BigButton>
          <BigButton tone="ink" onClick={onDuplicate}>
            Duplicate
          </BigButton>
          <BigButton tone="ink" onClick={onArchive}>
            Archive
          </BigButton>
          <BigButton tone="ink" onClick={onExport}>
            Export
          </BigButton>
          <BigButton tone="danger" className="col-span-2" onClick={onAskDelete}>
            Delete
          </BigButton>
        </div>
      )}
    </Panel>
  )
}
