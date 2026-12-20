import { describe, expect, it } from 'vitest'
import { createBlankCharacter } from '../data/defaults.ts'
import { createDefaultAdrik } from '../data/adrikFixture.ts'
import { RULESET_2014_5E } from '../types.ts'
import { applyLevelUp, previewLevelUp, xpToNextLevel } from './progression.ts'
import { levelConflict, setCharacterLevel } from './classAutomation.ts'

describe('level-up', () => {
  it('does not mutate until applyLevelUp', () => {
    const adrik = createDefaultAdrik()
    const preview = previewLevelUp(adrik, RULESET_2014_5E)
    expect(preview?.to).toBe(6)
    expect(preview?.spellSlots[3].max).toBe(3)
    expect(preview?.hitDiceMax).toBe(6)
    expect(preview?.preparedLimit).toBe(10)
    expect(adrik.identity.level).toBe(5)
    expect(adrik.spellSlots[3].max).toBe(2)
  })

  it('applies HP, slots, hit dice, and a history record after confirmation values', () => {
    const adrik = createDefaultAdrik()
    const next = applyLevelUp(adrik, {
      hpGained: 8,
      asiNotes: '',
      notes: 'Confirmed',
      date: '2026-12-16',
    }, RULESET_2014_5E)
    expect(next.identity.level).toBe(6)
    expect(next.maxHp).toBe(46)
    expect(next.spellSlots[3].max).toBe(3)
    expect(next.hitDice.max).toBe(6)
    expect(next.channelDivinity.max).toBe(2)
    expect(next.progression.history).toHaveLength(1)
    expect(next.progression.history[0].hpGained).toBe(8)
  })

  it('keeps a single-class sheet level and class progression level synchronized', () => {
    const fighter = createBlankCharacter({
      name: 'Bram',
      race: 'Human',
      className: 'Fighter',
      subclass: '',
      level: 1,
      ruleset: RULESET_2014_5E,
      classId: 'fighter',
    })
    expect(levelConflict(fighter)).toBeNull()

    const changed = setCharacterLevel(fighter, RULESET_2014_5E, 4)
    expect(changed.identity.level).toBe(4)
    expect(changed.classes[0]?.levels).toBe(4)
    expect(levelConflict(changed)).toBeNull()
  })

  it('detects a saved level conflict and allows a single-class correction', () => {
    const fighter = createBlankCharacter({
      name: 'Bram',
      race: 'Human',
      className: 'Fighter',
      subclass: '',
      level: 3,
      ruleset: RULESET_2014_5E,
      classId: 'fighter',
    })
    const conflicted = {
      ...fighter,
      classes: fighter.classes.map((row) => ({ ...row, levels: 4 })),
    }
    expect(levelConflict(conflicted)).toEqual({ sheetLevel: 3, classLevel: 4 })

    const corrected = setCharacterLevel(conflicted, RULESET_2014_5E, 3)
    expect(corrected.identity.level).toBe(3)
    expect(corrected.classes[0]?.levels).toBe(3)
    expect(levelConflict(corrected)).toBeNull()
  })

  it('needs 14000 XP to reach level 6', () => {
    expect(xpToNextLevel(5)).toBe(14000)
  })

  it('does not give a rogue Light Domain slots or Warding Flare', () => {
    const rogue = createBlankCharacter({
      name: 'Nix',
      race: 'Halfling',
      className: 'Rogue',
      subclass: 'Thief',
      level: 4,
      ruleset: RULESET_2014_5E,
    })
    const preview = previewLevelUp(rogue, RULESET_2014_5E)
    expect(preview?.automatedClass).toBe('manual')
    const next = applyLevelUp(rogue, { hpGained: 6, asiNotes: '', notes: '', date: '2026-12-17' }, RULESET_2014_5E)
    expect(next.identity.level).toBe(5)
    expect(next.classes[0]?.levels).toBe(5)
    expect(next.spellSlots[1].max).toBe(0)
    expect(next.wardingFlare.max).toBe(0)
  })
})
