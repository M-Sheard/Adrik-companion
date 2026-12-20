import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createBlankCharacter, type NewCharacterDraft } from '../data/defaults.ts'
import { calculatedSpeed, concentrationSaveDc } from '../logic/calculations.ts'
import {
  applyDamageToCharacter,
  applyHealToCharacter,
  applyHitDieHeal,
  applyTempHp,
  beginTurn,
  dropConcentration,
  restoreHitDie,
  restoreSpellSlot,
  spendHitDie,
  startConcentration,
  toggleAction,
  clampExhaustion,
  applyDeathSaveToCharacter,
  type DamageApplyOptions,
  type TempHpChoice,
} from '../logic/resources.ts'
import {
  applyCompanionHp,
  removeCompanion,
  setActiveForm,
  upsertCompanion,
} from '../logic/classEngine/companions.ts'
import { refreshManagedCompanions, type CompanionResult } from '../logic/classEngine/companionRules.ts'
import { resetTabLayoutDefaults, withLayoutCustomisation, withTabLayoutDefault } from '../logic/sheetLayout.ts'
import type { LayoutTabId, TabLayout } from '../types.ts'
import { restorePactSlot, spendPactSlot } from '../logic/classEngine/pactMagic.ts'
import { spendCreatedAwareSlot } from '../logic/classEngine/sorcererFont.ts'
import {
  absorbArcaneWardDamage,
  applyExpertDivination,
  applyOverchannel,
  applyWizardCast,
  recordPortentRolls,
  spendPortentRoll,
  type WizardCastMode,
} from '../logic/classEngine/wizardCasting.ts'
import { chooseFiendishResilience } from '../logic/classEngine/fiendishResilience.ts'
import { engineDefinitionFor } from '../logic/classEngine/index.ts'
import { exportLibraryBackup, inspectBackupText } from '../logic/backup.ts'
import {
  exportFullLibraryBackup,
  mergeLibraryFromBackup,
  pickLibraryBackup,
  replaceLibraryFromBackup,
} from '../logic/libraryBackupOperations.ts'
import { getBackupDocuments } from '../platform/backupDocuments.ts'
import {
  applyCharacterArcaneRecovery,
  applyCharacterConvertSlot,
  applyCharacterCreateSlot,
  applyCharacterDiamondSoulReroll,
  applyCharacterElementalWildShape,
  applyCharacterEldritchMaster,
  applyCharacterMoonFormHeal,
  applyCharacterNaturalRecovery,
  applyCharacterProgression,
  applyCharacterRest,
  applyFeatureChoice,
  applyFoundWizardSpell,
  applyInscribeWizardSpell,
  applySpellbookSpell,
  beginCharacterShortRest,
  cancelCharacterShortRest,
  applyKnownSpell,
  applyMagicalSecret,
  applyPreparedCantrip,
  applyPreparedSpell,
  applySubclassSelection,
  completeCantripSelection,
  completeKnownSpellSelection,
  completeSpellPreparation,
  characterEquipmentAc,
  restoreCharacterResource,
  spendCharacterResource,
} from '../logic/classAutomation.ts'
import type { LevelUpApply } from '../logic/progression.ts'
import {
  addImportedCharacter,
  archiveCharacter,
  createCharacter,
  createCharacterFromState,
  deleteCharacter,
  duplicateCharacter,
  emptyLibrary,
  replaceActiveState,
  restoreCharacter,
  selectCharacter,
} from '../logic/characterLibrary.ts'
import { exportBackup } from '../logic/storage.ts'
import {
  createLibraryPersistSession,
  emptyLoadResult,
  type CharacterLibraryRepository,
  type LibraryLoadResult,
  type PersistStatus,
} from '../logic/characterLibraryRepository.ts'
import { getCharacterLibraryRepository } from '../logic/defaultCharacterLibraryRepository.ts'
import type {
  ActionEconomy,
  CharacterRecord,
  CharacterState,
  CombatEffect,
  CompanionRecord,
  CustomResource,
  ExtraWeapon,
  JournalSession,
  LibrarySpell,
  LocalCharacterLibrary,
  RulesetId,
  SheetLayout,
  Spell,
  SpellSlotLevel,
} from '../types.ts'
import { RULESET_2024_5E } from '../types.ts'
import { classCatalogReady, rulesetLabel, rulesetLimitationNote } from '../logic/ruleset.ts'
import { EMPTY_DEATH_SAVES } from '../types.ts'
import type { DeathSaveOutcome } from '../logic/dice.ts'

const UNDO_LIMIT = 20

export type TabId = 'combat' | 'spells' | 'features' | 'journal' | 'character'

export function useCharacter(repository: CharacterLibraryRepository = getCharacterLibraryRepository()) {
  const initial = useMemo(
    () => (repository.loadSync ? repository.loadSync() : emptyLoadResult()),
    [repository],
  )
  const [library, setLibrary] = useState<LocalCharacterLibrary>(initial.library)
  const [savedAt, setSavedAt] = useState<string | null>(initial.savedAt)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [persistStatus, setPersistStatus] = useState<PersistStatus>(initial.savedAt ? 'saved' : 'idle')
  const [dirty, setDirty] = useState(false)
  const [storageConflict, setStorageConflict] = useState<string | null>(null)
  const [corrupt, setCorrupt] = useState(initial.corrupt)
  const [corruptRaw, setCorruptRaw] = useState<string | null>(initial.corruptRaw)
  const [recoveredFrom, setRecoveredFrom] = useState(initial.recoveredFrom)
  const [loadErrors, setLoadErrors] = useState<string[]>(initial.errors)
  const [undo, setUndo] = useState<CharacterState[]>([])
  const [storageReady, setStorageReady] = useState(() => Boolean(repository.loadSync))
  const [storageUnavailable, setStorageUnavailable] = useState(false)
  const dirtyRef = useRef(false)
  const libraryRef = useRef(library)
  const savedAtRef = useRef(savedAt)
  const storageReadyRef = useRef(storageReady)
  const storageUnavailableRef = useRef(storageUnavailable)
  const backupLockedRef = useRef(false)

  useEffect(() => {
    libraryRef.current = library
  }, [library])

  useEffect(() => {
    dirtyRef.current = dirty
  }, [dirty])

  useEffect(() => {
    savedAtRef.current = savedAt
  }, [savedAt])

  useEffect(() => {
    storageReadyRef.current = storageReady
  }, [storageReady])

  useEffect(() => {
    storageUnavailableRef.current = storageUnavailable
  }, [storageUnavailable])

  const session = useMemo(
    () =>
      createLibraryPersistSession(repository, {
        onSaving() {
          setPersistStatus('saving')
        },
        onSaved(result) {
          setSavedAt(result.savedAt)
          setSaveError(null)
          setDirty(false)
          setPersistStatus('saved')
          setStorageConflict(null)
          setCorrupt(false)
        },
        onError(error) {
          setSaveError(error.message)
          setPersistStatus('error')
          setDirty(true)
          if (error.code === 'stale') {
            setStorageConflict(error.message)
          }
        },
      }),
    [repository],
  )

  useEffect(() => {
    session.applyLoad(initial)
  }, [initial, session])

  const applyLoadedLibrary = useCallback(
    (result: LibraryLoadResult) => {
      session.applyLoad(result)
      setLibrary(result.library)
      setSavedAt(result.savedAt)
      setCorrupt(result.corrupt)
      setCorruptRaw(result.corruptRaw)
      setRecoveredFrom(result.recoveredFrom)
      setLoadErrors(result.errors)
      setPersistStatus(result.savedAt ? 'saved' : 'idle')
      setSaveError(result.unavailable ? result.errors[0] ?? 'Could not open character storage on this device.' : null)
      if (result.unavailable) {
        setStorageUnavailable(true)
        setStorageReady(false)
        return
      }
      setStorageUnavailable(false)
      setStorageReady(true)
    },
    [session],
  )

  useEffect(() => {
    if (repository.loadSync) return
    let cancelled = false
    void repository
      .load()
      .then((result) => {
        if (cancelled) return
        applyLoadedLibrary(result)
      })
      .catch((error: unknown) => {
        if (cancelled) return
        const message = error instanceof Error ? error.message : 'Could not open character storage on this device.'
        setStorageUnavailable(true)
        setStorageReady(false)
        setLoadErrors([message])
        setSaveError(message)
      })
    return () => {
      cancelled = true
    }
  }, [applyLoadedLibrary, repository])

  useEffect(() => {
    if (!repository.subscribeToExternalWrites) return
    return repository.subscribeToExternalWrites(() => {
      if (dirtyRef.current) {
        setStorageConflict(
          'This library was also changed in another tab. Your unsaved edits were not overwritten. Export a backup if you need both versions.',
        )
        return
      }
      void repository.load().then((result) => {
        setUndo([])
        setStorageConflict(null)
        applyLoadedLibrary(result)
      })
    })
  }, [applyLoadedLibrary, repository])

  const activeRecord = library.characters.find((record) => record.id === library.activeCharacterId)
  const hasActive = Boolean(activeRecord)
  const ruleset: RulesetId = activeRecord?.ruleset ?? RULESET_2024_5E
  const state =
    activeRecord?.state ??
    createBlankCharacter({ name: '', race: '', className: '', subclass: '', level: 1, ruleset })

  const persist = useCallback(
    (next: LocalCharacterLibrary, overwriteUnreadable = false) => {
      if (!storageReadyRef.current || storageUnavailableRef.current || backupLockedRef.current) return
      setDirty(true)
      dirtyRef.current = true
      void session.persist(next, overwriteUnreadable ? { overwriteUnreadable: true } : {})
    },
    [session],
  )

  const commitLibrary = useCallback(
    (next: LocalCharacterLibrary) => {
      if (!storageReadyRef.current || storageUnavailableRef.current) return
      setLibrary(next)
      persist(next)
    },
    [persist],
  )

  const commit = useCallback(
    (next: CharacterState, recordUndo: boolean) => {
      if (!storageReadyRef.current || storageUnavailableRef.current) return
      if (!library.activeCharacterId) return
      if (recordUndo) {
        setUndo((stack) => [...stack.slice(-(UNDO_LIMIT - 1)), state])
      }
      const nextLibrary = replaceActiveState(library, next)
      setLibrary(nextLibrary)
      persist(nextLibrary)
    },
    [library, persist, state],
  )

  const patch = useCallback(
    (updater: (current: CharacterState) => CharacterState, recordUndo = false) => {
      if (!library.activeCharacterId) return
      commit(updater(state), recordUndo)
    },
    [commit, library.activeCharacterId, state],
  )

  const applyLibraryOp = useCallback(
    (result: { ok: true; library: LocalCharacterLibrary } | { ok: false; reason: string }) => {
      if (!storageReadyRef.current || storageUnavailableRef.current) {
        return { ok: false as const, reason: 'Character storage is not ready yet.' }
      }
      if (!result.ok) return result
      setUndo([])
      commitLibrary(result.library)
      return result
    },
    [commitLibrary],
  )

  const undoLast = useCallback(() => {
    setUndo((stack) => {
      const previous = stack[stack.length - 1]
      if (!previous) return stack
      const nextLibrary = replaceActiveState(library, previous)
      setLibrary(nextLibrary)
      persist(nextLibrary)
      return stack.slice(0, -1)
    })
  }, [library, persist])

  const damage = useCallback(
    (amount: number, options: DamageApplyOptions = {}) => {
      const concentrating = state.concentration.active && amount > 0
      const wouldStayConscious = applyDamageToCharacter(state, amount, options).currentHp > 0
      patch((current) => applyDamageToCharacter(current, amount, options), true)
      if (concentrating && wouldStayConscious) {
        return { concentrationDc: concentrationSaveDc(amount) }
      }
      return { concentrationDc: null as number | null }
    },
    [patch, state],
  )

  const heal = useCallback(
    (amount: number) => {
      patch((current) => applyHealToCharacter(current, amount, ruleset), true)
    },
    [patch, ruleset],
  )

  const fullHeal = useCallback(() => {
    patch((current) => applyHealToCharacter(current, current.maxHp, ruleset), true)
  }, [patch, ruleset])

  const addTempHp = useCallback(
    (amount: number, choice: TempHpChoice = 'replace') => {
      patch((current) => ({ ...current, tempHp: applyTempHp(current.tempHp, amount, choice) }), true)
    },
    [patch],
  )

  const castSpell = useCallback(
    (
      level: SpellSlotLevel | null,
      concentration: { spellId: string; spellName: string; replace: boolean } | null,
    ) => {
      patch((current) => {
        let next = current
        if (level != null) {
          const spent = spendCreatedAwareSlot(next, level, 'created')
          if (!spent.ok) return current
          next = spent.state
        }
        if (concentration) {
          next = {
            ...next,
            concentration: startConcentration(
              next.concentration,
              { spellId: concentration.spellId, spellName: concentration.spellName },
              concentration.replace,
            ),
          }
        }
        return next
      }, true)
    },
    [patch],
  )

  const spendSlot = useCallback(
    (level: SpellSlotLevel, prefer: 'created' | 'ordinary' = 'ordinary') => {
      patch((current) => {
        const spent = spendCreatedAwareSlot(current, level, prefer)
        return spent.ok ? spent.state : current
      }, true)
    },
    [patch],
  )

  const restoreSlot = useCallback(
    (level: SpellSlotLevel) => {
      patch((current) => ({ ...current, spellSlots: restoreSpellSlot(current.spellSlots, level) }), true)
    },
    [patch],
  )

  const spendPact = useCallback(() => {
    patch((current) => spendPactSlot(current), true)
  }, [patch])

  const restorePact = useCallback(() => {
    patch((current) => restorePactSlot(current), true)
  }, [patch])

  const spendClassResource = useCallback(
    (resourceId: string, amount = 1) => {
      patch((current) => spendCharacterResource(current, ruleset, resourceId, amount), true)
    },
    [patch, ruleset],
  )

  const restoreClassResource = useCallback(
    (resourceId: string, amount = 1) => {
      patch((current) => restoreCharacterResource(current, ruleset, resourceId, amount), true)
    },
    [patch, ruleset],
  )

  const shortRest = useCallback(() => {
    patch((current) => applyCharacterRest(current, 'short', ruleset), true)
  }, [patch, ruleset])

  const longRest = useCallback((restoreHpToMax: boolean, endConcentration = false) => {
    patch(
      (current) =>
        applyCharacterRest(current, 'long', ruleset, { restoreHpToMax, endConcentration }),
      true,
    )
  }, [patch, ruleset])

  const importBackup = useCallback((text: string) => {
    const inspected = inspectBackupText(text)
    if (inspected.kind === 'invalid') return { ok: false as const, errors: inspected.errors }
    if (inspected.kind === 'library') {
      return { ok: false as const, errors: ['That file is a full library backup. Import it from the character list.'] }
    }
    if (!library.activeCharacterId) {
      return { ok: false as const, errors: ['Open a character before replacing its sheet.'] }
    }
    setUndo((stack) => [...stack.slice(-(UNDO_LIMIT - 1)), state])
    const nextLibrary = replaceActiveState(library, inspected.character, { ruleset: inspected.ruleset })
    setLibrary(nextLibrary)
    persist(nextLibrary)
    return { ok: true as const, character: inspected.character, ruleset: inspected.ruleset }
  }, [library, persist, state])

  const importAsNewCharacter = useCallback((text: string) => {
    const inspected = inspectBackupText(text)
    if (inspected.kind === 'invalid') return { ok: false as const, errors: inspected.errors }
    if (inspected.kind === 'library') {
      return { ok: false as const, errors: ['That file is a full library backup. Use Restore library on this screen.'] }
    }
    const next = addImportedCharacter(library, inspected.character, inspected.ruleset)
    setUndo([])
    setLibrary(next)
    persist(next)
    return { ok: true as const, character: inspected.character }
  }, [library, persist])

  const inspectLibraryFile = useCallback((text: string) => inspectBackupText(text), [])

  const exportLibraryToDevice = useCallback(async () => {
    if (!storageReadyRef.current || storageUnavailableRef.current) {
      return { status: 'failed' as const, message: 'Character storage is not ready yet.' }
    }
    return exportFullLibraryBackup(
      getBackupDocuments(),
      libraryRef.current,
      savedAtRef.current ?? new Date().toISOString(),
    )
  }, [])

  const pickLibraryBackupFile = useCallback(async () => pickLibraryBackup(getBackupDocuments()), [])

  const restoreLibraryBackup = useCallback(async (text: string) => {
    if (!storageReadyRef.current || storageUnavailableRef.current) {
      return { ok: false as const, errors: ['Character storage is not ready yet.'], preserved: true as const }
    }
    backupLockedRef.current = true
    try {
      const result = await replaceLibraryFromBackup({
        repository,
        persistCommitted: (next, options) => session.persistCommitted(next, options),
        current: libraryRef.current,
        currentSavedAt: savedAtRef.current ?? new Date().toISOString(),
        currentRevision: session.revision(),
        backupText: text,
      })
      if (!result.ok) {
        setDirty(false)
        dirtyRef.current = false
        return result
      }
      setUndo([])
      setCorruptRaw(null)
      setLoadErrors([])
      setRecoveredFrom('none')
      setLibrary(result.library)
      setDirty(false)
      dirtyRef.current = false
      return result
    } finally {
      backupLockedRef.current = false
    }
  }, [repository, session])

  const mergeLibraryBackup = useCallback(async (text: string) => {
    if (!storageReadyRef.current || storageUnavailableRef.current) {
      return { ok: false as const, errors: ['Character storage is not ready yet.'], preserved: true as const }
    }
    backupLockedRef.current = true
    try {
      const result = await mergeLibraryFromBackup({
        persistCommitted: (next, options) => session.persistCommitted(next, options),
        current: libraryRef.current,
        backupText: text,
      })
      if (!result.ok) {
        setDirty(false)
        dirtyRef.current = false
        return result
      }
      setUndo([])
      setLibrary(result.library)
      setDirty(false)
      dirtyRef.current = false
      return result
    } finally {
      backupLockedRef.current = false
    }
  }, [session])

  const dismissCorrupt = useCallback(() => {
    if (recoveredFrom === 'none' && library.characters.length === 0) {
      setSaveError('Export the unreadable file first, then start empty if you want to discard it.')
      setPersistStatus('error')
      return
    }
    persist(library, true)
  }, [library, persist, recoveredFrom])

  const startEmptyAfterCorrupt = useCallback(() => {
    const next = emptyLibrary()
    setLibrary(next)
    setCorruptRaw(null)
    setLoadErrors([])
    setRecoveredFrom('none')
    setUndo([])
    persist(next, true)
  }, [persist])

  const retrySave = useCallback(() => {
    persist(libraryRef.current, recoveredFrom !== 'primary' && recoveredFrom !== 'none')
  }, [persist, recoveredFrom])

  const reloadStoredLibrary = useCallback(async () => {
    setStorageReady(false)
    setStorageUnavailable(false)
    try {
      const loaded = await repository.load()
      setUndo([])
      setDirty(false)
      dirtyRef.current = false
      setStorageConflict(null)
      applyLoadedLibrary(loaded)
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Could not open character storage on this device.'
      setStorageUnavailable(true)
      setStorageReady(false)
      setLoadErrors([message])
      setSaveError(message)
    }
  }, [applyLoadedLibrary, repository])

  const keepCorruptDefault = useCallback(() => {
    const current = library.characters.find((record) => record.id === library.activeCharacterId)
    if (!current) {
      setCorrupt(false)
      setCorruptRaw(null)
      setLoadErrors([])
      return
    }
    const blank = createBlankCharacter({
      name: current.state.identity.name || 'Unnamed character',
      race: current.state.identity.race,
      className: current.state.identity.className,
      subclass: current.state.identity.subclass,
      level: current.state.identity.level,
      ruleset: current.ruleset,
    })
    const next = replaceActiveState(library, blank, { ruleset: current.ruleset })
    setCorruptRaw(null)
    setLoadErrors([])
    setUndo([])
    setLibrary(next)
    persist(next, true)
  }, [library, persist])

  const exportCorruptRaw = useCallback(() => corruptRaw, [corruptRaw])

  const openCharacter = useCallback(
    (id: string) => applyLibraryOp(selectCharacter(library, id)),
    [applyLibraryOp, library],
  )
  const makeCharacter = useCallback(
    (draft: NewCharacterDraft) => applyLibraryOp(createCharacter(library, draft)),
    [applyLibraryOp, library],
  )
  const makeCharacterFromState = useCallback(
    (next: CharacterState, nextRuleset: RulesetId) =>
      applyLibraryOp(createCharacterFromState(library, next, nextRuleset)),
    [applyLibraryOp, library],
  )
  const copyCharacter = useCallback(
    (id: string) => applyLibraryOp(duplicateCharacter(library, id)),
    [applyLibraryOp, library],
  )
  const shelfCharacter = useCallback(
    (id: string) => applyLibraryOp(archiveCharacter(library, id)),
    [applyLibraryOp, library],
  )
  const unshelfCharacter = useCallback(
    (id: string) => applyLibraryOp(restoreCharacter(library, id)),
    [applyLibraryOp, library],
  )
  const removeCharacter = useCallback(
    (id: string) => applyLibraryOp(deleteCharacter(library, id)),
    [applyLibraryOp, library],
  )

  const exportCharacterText = useCallback(
    (record: CharacterRecord) => exportBackup(record.state, record.updatedAt, record.ruleset),
    [],
  )

  const acInfo = characterEquipmentAc(state, ruleset)
  const speedCalc = calculatedSpeed(state, ruleset)

  return {
    state,
    ruleset,
    rulesetLabel: rulesetLabel(ruleset),
    classCatalogReady: classCatalogReady(ruleset),
    rulesetLimitation: rulesetLimitationNote(ruleset),
    activeRecord: activeRecord ?? null,
    library,
    hasActive,
    storageReady,
    storageUnavailable,
    retryStorage: reloadStoredLibrary,
    activeCharacterId: library.activeCharacterId,
    savedAt,
    saveError,
    persistStatus,
    dirty,
    storageConflict,
    corrupt,
    recoveredFrom,
    loadErrors,
    canUndo: undo.length > 0,
    acInfo,
    speedCalc,
    patch,
    undoLast,
    damage,
    heal,
    fullHeal,
    addTempHp,
    spendSlot,
    spendPact,
    restorePact,
    useEldritchMaster: () => {
      const result = applyCharacterEldritchMaster(state, ruleset)
      if (result.ok) commit(result.state, true)
      return result
    },
    createSpellSlotFromPoints: (slotLevel: 1 | 2 | 3 | 4 | 5) => {
      const result = applyCharacterCreateSlot(state, ruleset, slotLevel)
      if (result.ok) commit(result.state, true)
      return result
    },
    convertSlotToPoints: (slotLevel: SpellSlotLevel) => {
      const result = applyCharacterConvertSlot(state, ruleset, slotLevel)
      if (result.ok) commit(result.state, true)
      return result
    },
    healMoonFormFromSlot: (slotLevel: SpellSlotLevel, hpRolled: number) => {
      const result = applyCharacterMoonFormHeal(state, ruleset, slotLevel, hpRolled)
      if (result.ok) commit(result.state, true)
      return result
    },
    assumeElementalWildShape: (kind: 'air' | 'earth' | 'fire' | 'water') => {
      const result = applyCharacterElementalWildShape(state, ruleset, kind)
      if (result.ok) commit(result.state, true)
      return result
    },
    spendDiamondSoulReroll: () => {
      const result = applyCharacterDiamondSoulReroll(state, ruleset)
      if (result.ok) commit(result.state, true)
      return result
    },
    castSpell,
    restoreSlot,
    spendClassResource,
    restoreClassResource,
    applyNaturalRecovery: (plan: Parameters<typeof applyCharacterNaturalRecovery>[2]) => {
      const result = applyCharacterNaturalRecovery(state, ruleset, plan)
      if (result.ok) commit(result.state, true)
      return result
    },
    applyArcaneRecovery: (plan: Parameters<typeof applyCharacterArcaneRecovery>[2]) => {
      const result = applyCharacterArcaneRecovery(state, ruleset, plan)
      if (result.ok) commit(result.state, true)
      return result
    },
    beginShortRest: () => {
      patch((current) => beginCharacterShortRest(current, ruleset), true)
    },
    cancelShortRest: () => {
      patch((current) => cancelCharacterShortRest(current), true)
    },
    toggleFoundSpell: (spellId: string) => {
      const { result, state: next } = applyFoundWizardSpell(state, ruleset, spellId)
      if (result.ok) commit(next, false)
      return result
    },
    inscribeFoundSpell: (spellId: string) => {
      const { result, state: next } = applyInscribeWizardSpell(state, ruleset, spellId)
      if (result.ok) commit(next, true)
      return result
    },
    toggleSpellbookSpell: (spellId: string) => {
      const { result, state: next } = applySpellbookSpell(state, ruleset, spellId)
      if (result.ok) commit(next, false)
      return result
    },
    castWizardSpell: (spellId: string, mode: WizardCastMode, slotLevel?: SpellSlotLevel) => {
      const definition = engineDefinitionFor(state.classes[0]?.classId ?? '', ruleset)
      if (!definition) return { ok: false as const, errors: ['No class engine is wired for this character.'] }
      const result = applyWizardCast(state, definition, spellId, mode, slotLevel)
      if (result.ok) commit(result.state, true)
      return result
    },
    applyExpertDivination: (recoverSlotLevel: SpellSlotLevel) => {
      const result = applyExpertDivination(state, recoverSlotLevel)
      if (result.ok) commit(result.state, true)
      return result
    },
    recordPortentRolls: (rolls: number[]) => {
      const result = recordPortentRolls(state, rolls)
      if (result.ok) commit(result.state, true)
      return result
    },
    spendPortentRoll: (roll: number) => {
      const result = spendPortentRoll(state, roll)
      if (result.ok) commit(result.state, true)
      return result
    },
    absorbArcaneWardDamage: (damage: number) => {
      const result = absorbArcaneWardDamage(state, damage)
      if (result.ok) commit(result.state, true)
      return result
    },
    applyOverchannel: (slotLevel: SpellSlotLevel, spellId: string) => {
      const result = applyOverchannel(state, slotLevel, spellId)
      if (result.ok) commit(result.state, true)
      return result
    },
    chooseFiendishResilience: (damageType: string) => {
      const result = chooseFiendishResilience(state, damageType)
      if (result.ok) commit(result.state, true)
      return result
    },
    upsertCompanion: (companion: CompanionRecord) => {
      patch((current) => refreshManagedCompanions(upsertCompanion(current, companion)), true)
    },
    removeCompanion: (id: string) => {
      patch((current) => removeCompanion(current, id), true)
    },
    setCompanionHp: (id: string, hp: number) => {
      patch((current) => applyCompanionHp(current, id, hp), true)
    },
    applyCompanionResult: (result: CompanionResult) => {
      if (result.ok) commit(refreshManagedCompanions(result.state), true)
      return result
    },
    setActiveForm: (id: string | null) => {
      patch((current) => setActiveForm(current, id), true)
    },
    shortRest,
    longRest,
    spendHitDie: () => patch(spendHitDie, true),
    restoreHitDie: () => patch(restoreHitDie, true),
    spendHitDieAndHeal: (roll: number) =>
      patch((current) => applyHitDieHeal(current, roll, ruleset), true),
    newTurn: () => patch(beginTurn, true),
    toggleAction: (key: keyof ActionEconomy) =>
      patch((current) => ({ ...current, actionEconomy: toggleAction(current.actionEconomy, key) }), true),
    setExhaustion: (level: number) =>
      patch((current) => ({ ...current, exhaustion: clampExhaustion(level) }), true),
    dropConcentration: () => patch((current) => ({ ...current, concentration: dropConcentration() }), true),
    setConcentration: (spellId: string | null, spellName: string, replace: boolean, notes = '') =>
      patch(
        (current) => ({
          ...current,
          concentration: startConcentration(current.concentration, { spellId, spellName, notes }, replace),
        }),
        true,
      ),
    recordDeathSave: (outcome: DeathSaveOutcome) =>
      patch((current) => applyDeathSaveToCharacter(current, outcome), true),
    resetDeathSaves: () => patch((current) => ({ ...current, deathSaves: { ...EMPTY_DEATH_SAVES } }), true),
    addEffect: (effect: CombatEffect) =>
      patch((current) => ({ ...current, effects: [...current.effects, effect] })),
    updateEffect: (effect: CombatEffect) =>
      patch((current) => ({
        ...current,
        effects: current.effects.map((item) => (item.id === effect.id ? effect : item)),
      })),
    removeEffect: (id: string) =>
      patch((current) => ({ ...current, effects: current.effects.filter((item) => item.id !== id) })),
    addResource: (resource: CustomResource) =>
      patch((current) => ({ ...current, customResources: [...current.customResources, resource] })),
    updateResource: (resource: CustomResource) =>
      patch((current) => ({
        ...current,
        customResources: current.customResources.map((item) => (item.id === resource.id ? resource : item)),
      })),
    removeResource: (id: string) =>
      patch((current) => ({
        ...current,
        customResources: current.customResources.filter((item) => item.id !== id),
      })),
    addSession: (session: JournalSession) =>
      patch((current) => ({
        ...current,
        journal: { ...current.journal, sessions: [...current.journal.sessions, session] },
      })),
    updateSession: (session: JournalSession) =>
      patch((current) => ({
        ...current,
        journal: {
          ...current.journal,
          sessions: current.journal.sessions.map((item) => (item.id === session.id ? session : item)),
        },
      })),
    removeSession: (id: string) =>
      patch((current) => ({
        ...current,
        journal: {
          ...current.journal,
          sessions: current.journal.sessions.filter((item) => item.id !== id),
        },
      })),
    confirmLevelUp: (apply: LevelUpApply) => {
      const result = applyCharacterProgression(state, apply, ruleset)
      if (result.ok) commit(result.state, true)
      return result
    },
    selectSubclass: (subclassId: string | null) => {
      const result = applySubclassSelection(state, ruleset, subclassId)
      if (result.ok) commit(result.state, true)
      return result
    },
    selectFeatureChoice: (featureId: string, optionIds: string[]) => {
      const result = applyFeatureChoice(state, ruleset, featureId, optionIds)
      if (result.ok) commit(result.state, true)
      return result
    },
    togglePrepared: (spellId: string) => {
      const { result, state: next } = applyPreparedSpell(state, ruleset, spellId)
      if (result.ok) commit(next, false)
      return result
    },
    finishSpellPreparation: () => {
      patch((current) => completeSpellPreparation(current, ruleset), true)
    },
    finishCantripSelection: () => {
      patch((current) => completeCantripSelection(current, ruleset), true)
    },
    finishKnownSpellSelection: () => {
      patch((current) => completeKnownSpellSelection(current, ruleset), true)
    },
    toggleKnownSpell: (spellId: string) => {
      const { result, state: next } = applyKnownSpell(state, ruleset, spellId)
      if (result.ok) commit(next, false)
      return result
    },
    toggleMagicalSecret: (spellId: string) => {
      const { result, state: next } = applyMagicalSecret(state, ruleset, spellId)
      if (result.ok) commit(next, false)
      return result
    },
    toggleCantrip: (spellId: string) => {
      const { result, state: next } = applyPreparedCantrip(state, ruleset, spellId)
      if (result.ok) commit(next, false)
      return result
    },
    addCustomLibrarySpell: (spell: LibrarySpell) =>
      patch((current) => ({
        ...current,
        customLibrarySpells: [...current.customLibrarySpells, spell],
      })),
    setSpellNote: (spellId: string, notes: string) =>
      patch((current) => ({
        ...current,
        spellNotes: { ...current.spellNotes, [spellId]: notes },
      })),
    importBackup,
    importAsNewCharacter,
    inspectLibraryFile,
    restoreLibraryBackup,
    mergeLibraryBackup,
    exportLibraryToDevice,
    pickLibraryBackupFile,
    exportText: () => exportBackup(state, savedAt ?? new Date().toISOString(), ruleset),
    exportLibraryText: () => exportLibraryBackup(library, savedAt ?? new Date().toISOString()),
    exportCharacterText,
    exportCorruptRaw,
    openCharacter,
    makeCharacter,
    makeCharacterFromState,
    copyCharacter,
    archiveCharacter: shelfCharacter,
    restoreCharacter: unshelfCharacter,
    deleteCharacter: removeCharacter,
    dismissCorrupt,
    startEmptyAfterCorrupt,
    retrySave,
    reloadStoredLibrary,
    keepCorruptDefault,
    updateSpell: (spell: Spell) =>
      patch((current) => ({
        ...current,
        spells: current.spells.map((s) => (s.id === spell.id ? spell : s)),
      })),
    addSpell: (spell: Spell) =>
      patch((current) => ({ ...current, spells: [...current.spells, spell] })),
    removeSpell: (id: string) =>
      patch((current) => ({
        ...current,
        spells: current.spells.filter((s) => s.id !== id || s.locked),
      })),
    addEquipment: (item: CharacterState['equipment'][number]) =>
      patch((current) => ({ ...current, equipment: [...current.equipment, item] })),
    updateEquipment: (item: CharacterState['equipment'][number]) =>
      patch((current) => ({
        ...current,
        equipment: current.equipment.map((e) => (e.id === item.id ? item : e)),
      })),
    removeEquipment: (id: string) =>
      patch((current) => ({
        ...current,
        equipment: current.equipment.filter((e) => e.id !== id),
      })),
    addWeapon: (weapon: ExtraWeapon) =>
      patch((current) => ({ ...current, extraWeapons: [...current.extraWeapons, weapon] })),
    updateWeapon: (weapon: ExtraWeapon) =>
      patch((current) => ({
        ...current,
        extraWeapons: current.extraWeapons.map((w) => (w.id === weapon.id ? weapon : w)),
      })),
    setGlobalSheetLayout: (layout: SheetLayout | undefined) => {
      applyLibraryOp({ ok: true, library: withTabLayoutDefault(library, 'character', layout) })
    },
    setGlobalTabLayout: (tab: LayoutTabId, layout: TabLayout | undefined) => {
      applyLibraryOp({ ok: true, library: withTabLayoutDefault(library, tab, layout) })
    },
    resetGlobalTabLayouts: (tab?: LayoutTabId) => {
      applyLibraryOp({ ok: true, library: resetTabLayoutDefaults(library, tab) })
    },
    setLayoutCustomisationEnabled: (enabled: boolean) => {
      applyLibraryOp({ ok: true, library: withLayoutCustomisation(library, enabled) })
    },
    removeWeapon: (id: string) =>
      patch((current) => ({
        ...current,
        extraWeapons: current.extraWeapons.filter((w) => w.id !== id),
      })),
    toggleCondition: (name: string) =>
      patch((current) => ({
        ...current,
        conditions: current.conditions.includes(name)
          ? current.conditions.filter((c) => c !== name)
          : [...current.conditions, name],
      })),
  }
}

export type CharacterStore = ReturnType<typeof useCharacter>
