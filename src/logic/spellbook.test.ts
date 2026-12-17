import { describe, expect, it } from 'vitest'
import { createBlankCharacter, createDefaultAdrik } from '../data/defaults.ts'
import { domainSpellIdsForLevel, librarySpellById } from '../data/spellLibrary.ts'
import { toBackup, validateBackup } from './validate.ts'
import { RULESET_2014_5E, RULESET_2024_5E } from '../types.ts'
import { cantripLimit, preparedCount, toggleCantrip, togglePrepared } from './spellbook.ts'

describe('cleric spellbook', () => {
  it('includes SRD cleric cantrips and high-level spells', () => {
    expect(librarySpellById('sacred-flame')?.level).toBe(0)
    expect(librarySpellById('cure-wounds')?.higherLevel).toMatch(/1d8/)
    expect(librarySpellById('heal')?.level).toBe(6)
    expect(librarySpellById('gate')?.level).toBe(9)
  })

  it('pins and unpins prepared spells without counting domain spells', () => {
    let state = createDefaultAdrik()
    const first = togglePrepared(state, 'guiding-bolt', RULESET_2014_5E)
    expect(first.ok).toBe(true)
    if (first.ok) state = { ...state, preparedSpellIds: first.preparedSpellIds }
    expect(preparedCount(state)).toBe(1)
    expect(state.preparedSpellIds).toContain('guiding-bolt')
    const domain = togglePrepared(state, 'fireball', RULESET_2014_5E)
    expect(domain.ok).toBe(false)
    expect(preparedCount(state)).toBe(1)
    const undone = togglePrepared(state, 'guiding-bolt', RULESET_2014_5E)
    expect(undone.ok).toBe(true)
    if (undone.ok) state = { ...state, preparedSpellIds: undone.preparedSpellIds }
    expect(preparedCount(state)).toBe(0)
  })

  it('blocks an 10th ordinary prepared spell', () => {
    let state = createDefaultAdrik()
    const picks = [
      'bless',
      'cure-wounds',
      'guiding-bolt',
      'healing-word',
      'shield-of-faith',
      'aid',
      'hold-person',
      'spiritual-weapon',
      'spirit-guardians',
    ]
    for (const id of picks) {
      const result = togglePrepared(state, id, RULESET_2014_5E)
      expect(result.ok).toBe(true)
      if (result.ok) state = { ...state, preparedSpellIds: result.preparedSpellIds }
    }
    expect(preparedCount(state)).toBe(9)
    const blocked = togglePrepared(state, 'prayer-of-healing', RULESET_2014_5E)
    expect(blocked.ok).toBe(false)
    if (!blocked.ok) expect(blocked.reason).toMatch(/Deselect/)
    expect(preparedCount(state)).toBe(9)
  })

  it('does not let cantrips consume preparation slots', () => {
    const state = createDefaultAdrik()
    const result = togglePrepared(state, 'guidance', RULESET_2014_5E)
    expect(result.ok).toBe(false)
    expect(preparedCount(state)).toBe(0)
  })

  it('returns 0 cantrips for unsupported classes and 2024 sheets, not 99', () => {
    const fighter = createBlankCharacter({
      name: 'Fighter',
      race: 'Human',
      className: 'Fighter',
      subclass: '',
      level: 5,
      ruleset: RULESET_2014_5E,
    })
    expect(cantripLimit(fighter, RULESET_2014_5E)).toBe(0)
    const paladin = createBlankCharacter({
      name: 'Paladin',
      race: 'Human',
      className: 'Paladin',
      subclass: '',
      level: 5,
      ruleset: RULESET_2014_5E,
    })
    expect(cantripLimit(paladin, RULESET_2014_5E)).toBe(0)
    const cleric2024 = createBlankCharacter({
      name: 'Cleric',
      race: 'Human',
      className: 'Cleric',
      subclass: '',
      level: 1,
      ruleset: RULESET_2024_5E,
    })
    expect(cantripLimit(cleric2024, RULESET_2024_5E)).toBe(0)
    const blocked = toggleCantrip(fighter, 'guidance', RULESET_2014_5E)
    expect(blocked.ok).toBe(false)
  })

  it('allows a fourth cantrip and blocks a fifth', () => {
    let state = createDefaultAdrik()
    expect(state.knownCantripIds).toHaveLength(3)
    const fourth = toggleCantrip(state, 'guidance', RULESET_2014_5E)
    expect(fourth.ok).toBe(true)
    if (fourth.ok) state = { ...state, knownCantripIds: fourth.knownCantripIds }
    expect(state.knownCantripIds).toHaveLength(4)
    const fifth = toggleCantrip(state, 'mending', RULESET_2014_5E)
    expect(fifth.ok).toBe(false)
  })

  it('unlocks later Light Domain spells by level', () => {
    expect(domainSpellIdsForLevel(5)).toEqual([
      'burning-hands',
      'faerie-fire',
      'flaming-sphere',
      'scorching-ray',
      'daylight',
      'fireball',
    ])
    expect(domainSpellIdsForLevel(7)).toContain('guardian-of-faith')
    expect(domainSpellIdsForLevel(9)).toContain('scrying')
  })

  it('round-trips prepared selections in a backup', () => {
    const adrik = createDefaultAdrik()
    adrik.preparedSpellIds = ['bless', 'cure-wounds']
    const backup = toBackup(adrik, new Date().toISOString())
    const result = validateBackup(backup)
    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.character.preparedSpellIds).toEqual(['bless', 'cure-wounds'])
      expect(result.character.knownCantripIds).toContain('light')
    }
  })
})
