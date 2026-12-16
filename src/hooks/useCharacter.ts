import { useCallback, useMemo, useState } from 'react'
import { createDefaultAdrik } from '../data/defaults.ts'
import {
  calculatedEquipmentAc,
  calculatedSpeed,
  effectiveAbilityMod,
} from '../logic/calculations.ts'
import {
  applyDamageToCharacter,
  applyHealToCharacter,
  applyHitDieHeal,
  applyLongRest,
  applyShortRest,
  beginTurn,
  dropConcentration,
  restoreHitDie,
  restoreSpellSlot,
  restoreUse,
  setTempHp,
  spendHitDie,
  spendSpellSlot,
  spendUse,
  startConcentration,
  toggleAction,
  clampExhaustion,
  applyDeathSave,
} from '../logic/resources.ts'
import { applyLevelUp, type LevelUpApply } from '../logic/progression.ts'
import { toggleCantrip, togglePrepared } from '../logic/spellbook.ts'
import { exportBackup, loadCharacter, saveCharacter } from '../logic/storage.ts'
import { validateBackup } from '../logic/validate.ts'
import type {
  ActionEconomy,
  CharacterState,
  CombatEffect,
  CustomResource,
  ExtraWeapon,
  JournalSession,
  LibrarySpell,
  Spell,
  SpellSlotLevel,
} from '../types.ts'
import { EMPTY_DEATH_SAVES } from '../types.ts'
import type { DeathSaveOutcome } from '../logic/dice.ts'

const UNDO_LIMIT = 20

export type TabId = 'combat' | 'spells' | 'features' | 'journal' | 'character'

export function useCharacter() {
  const initial = useMemo(() => loadCharacter(), [])
  const [state, setState] = useState<CharacterState>(initial.character)
  const [savedAt, setSavedAt] = useState<string | null>(initial.savedAt)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [corrupt, setCorrupt] = useState(initial.corrupt)
  const [undo, setUndo] = useState<CharacterState[]>([])

  const persist = useCallback((next: CharacterState) => {
    try {
      setSavedAt(saveCharacter(next))
      setSaveError(null)
    } catch {
      setSaveError('Could not save to this device.')
    }
  }, [])

  const commit = useCallback((next: CharacterState, recordUndo: boolean) => {
    setCorrupt(false)
    if (recordUndo) {
      setUndo((stack) => [...stack.slice(-(UNDO_LIMIT - 1)), state])
    }
    setState(next)
    persist(next)
  }, [persist, state])

  const patch = useCallback(
    (updater: (current: CharacterState) => CharacterState, recordUndo = false) => {
      commit(updater(state), recordUndo)
    },
    [commit, state],
  )

  const undoLast = useCallback(() => {
    setUndo((stack) => {
      const previous = stack[stack.length - 1]
      if (!previous) return stack
      setState(previous)
      persist(previous)
      return stack.slice(0, -1)
    })
  }, [persist])

  const damage = useCallback(
    (amount: number) => {
      patch((current) => applyDamageToCharacter(current, amount), true)
    },
    [patch],
  )

  const heal = useCallback(
    (amount: number) => {
      patch((current) => applyHealToCharacter(current, amount), true)
    },
    [patch],
  )

  const fullHeal = useCallback(() => {
    patch((current) => applyHealToCharacter(current, current.maxHp), true)
  }, [patch])

  const addTempHp = useCallback(
    (amount: number) => {
      patch((current) => ({ ...current, tempHp: setTempHp(amount) }), true)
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
          next = { ...next, spellSlots: spendSpellSlot(next.spellSlots, level) }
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
    (level: SpellSlotLevel) => {
      patch((current) => ({ ...current, spellSlots: spendSpellSlot(current.spellSlots, level) }), true)
    },
    [patch],
  )

  const restoreSlot = useCallback(
    (level: SpellSlotLevel) => {
      patch((current) => ({ ...current, spellSlots: restoreSpellSlot(current.spellSlots, level) }), true)
    },
    [patch],
  )

  const spendFlare = useCallback(() => {
    patch((current) => ({
      ...current,
      wardingFlare: {
        ...current.wardingFlare,
        used: spendUse(current.wardingFlare.used, current.wardingFlare.max),
      },
    }), true)
  }, [patch])

  const restoreFlare = useCallback(() => {
    patch((current) => ({
      ...current,
      wardingFlare: { ...current.wardingFlare, used: restoreUse(current.wardingFlare.used) },
    }), true)
  }, [patch])

  const spendChannel = useCallback(() => {
    patch((current) => ({
      ...current,
      channelDivinity: {
        ...current.channelDivinity,
        used: spendUse(current.channelDivinity.used, current.channelDivinity.max),
      },
    }), true)
  }, [patch])

  const restoreChannel = useCallback(() => {
    patch((current) => ({
      ...current,
      channelDivinity: {
        ...current.channelDivinity,
        used: restoreUse(current.channelDivinity.used),
      },
    }), true)
  }, [patch])

  const shortRest = useCallback(() => {
    patch((current) => applyShortRest(current), true)
  }, [patch])

  const longRest = useCallback((restoreHpToMax: boolean, endConcentration = false) => {
    patch((current) => applyLongRest(current, restoreHpToMax, endConcentration), true)
  }, [patch])

  const importBackup = useCallback((text: string) => {
    let parsed: unknown
    try {
      parsed = JSON.parse(text)
    } catch {
      return { ok: false as const, errors: ['That file is not valid JSON.'] }
    }
    const result = validateBackup(parsed)
    if (!result.ok) return result
    commit(result.character, true)
    return result
  }, [commit])

  const resetDefault = useCallback(() => {
    commit(createDefaultAdrik(), true)
  }, [commit])

  const dismissCorrupt = useCallback(() => {
    setCorrupt(false)
    persist(state)
  }, [persist, state])

  const keepCorruptDefault = useCallback(() => {
    const fresh = createDefaultAdrik()
    setCorrupt(false)
    setState(fresh)
    persist(fresh)
  }, [persist])

  const acInfo = calculatedEquipmentAc(state.equipment, effectiveAbilityMod(state, 'dex'))
  const speedCalc = calculatedSpeed(state.equipment)

  return {
    state,
    savedAt,
    saveError,
    corrupt,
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
    castSpell,
    restoreSlot,
    spendFlare,
    restoreFlare,
    spendChannel,
    restoreChannel,
    shortRest,
    longRest,
    spendHitDie: () => patch(spendHitDie, true),
    restoreHitDie: () => patch(restoreHitDie, true),
    spendHitDieAndHeal: (roll: number) => patch((current) => applyHitDieHeal(current, roll), true),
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
      patch((current) => {
        const deathSaves = applyDeathSave(current.deathSaves, outcome)
        const revived = outcome.kind === 'critical-success'
        return {
          ...current,
          deathSaves,
          currentHp: revived ? Math.max(1, current.currentHp) : current.currentHp,
        }
      }, true),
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
    confirmLevelUp: (apply: LevelUpApply) => patch((current) => applyLevelUp(current, apply), true),
    togglePrepared: (spellId: string) => {
      const result = togglePrepared(state, spellId)
      if (result.ok) {
        patch((current) => ({ ...current, preparedSpellIds: result.preparedSpellIds }))
      }
      return result
    },
    toggleCantrip: (spellId: string) => {
      const result = toggleCantrip(state, spellId)
      if (result.ok) {
        patch((current) => ({ ...current, knownCantripIds: result.knownCantripIds }))
      }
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
    exportText: () => exportBackup(state, savedAt ?? new Date().toISOString()),
    resetDefault,
    dismissCorrupt,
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
