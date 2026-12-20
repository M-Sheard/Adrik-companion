import { describe, expect, it } from 'vitest'
import { createBlankCharacter } from '../data/defaults.ts'
import { RULESET_2014_5E } from '../types.ts'
import { activateRelentlessEndurance, dragonbornBreathWeaponDamage, markRacialFeatureUsed, racialFeatureUsed } from './racialFeatureUses.ts'

function dragonborn() {
  const state = createBlankCharacter({
    name: 'Dragonborn',
    race: 'Dragonborn',
    className: 'Fighter',
    subclass: '',
    level: 6,
    ruleset: RULESET_2014_5E,
    classId: 'fighter',
  })
  return { ...state, racialFeatureIds: ['breath-weapon', 'relentless-endurance'] }
}

describe('racial feature uses', () => {
  it('tracks breath weapon use and scales its damage dice by character level', () => {
    const state = dragonborn()
    expect(dragonbornBreathWeaponDamage(1)).toBe('2d6')
    expect(dragonbornBreathWeaponDamage(6)).toBe('3d6')
    expect(dragonbornBreathWeaponDamage(11)).toBe('4d6')
    expect(dragonbornBreathWeaponDamage(16)).toBe('5d6')
    const used = markRacialFeatureUsed(state, 'breath-weapon')
    expect(used.ok).toBe(true)
    if (!used.ok) return
    expect(racialFeatureUsed(used.state, 'breath-weapon')).toBe(true)
    expect(markRacialFeatureUsed(used.state, 'breath-weapon').ok).toBe(false)
  })

  it('uses Relentless Endurance to restore 1 HP once per long rest', () => {
    const state = { ...dragonborn(), currentHp: 0 }
    const used = activateRelentlessEndurance(state)
    expect(used.ok).toBe(true)
    if (!used.ok) return
    expect(used.state.currentHp).toBe(1)
    expect(racialFeatureUsed(used.state, 'relentless-endurance')).toBe(true)
    expect(activateRelentlessEndurance(used.state).ok).toBe(false)
  })

  it('does not allow Relentless Endurance to be used before reaching zero HP', () => {
    expect(activateRelentlessEndurance(dragonborn()).ok).toBe(false)
  })
})
