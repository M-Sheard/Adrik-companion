import { describe, expect, it } from 'vitest'
import { spellShownInOrdinaryCatalogue } from './spellChoiceEligibility.ts'

describe('ordinary spell catalogue', () => {
  it('shows Fireball to a class whose always-prepared list does not include it', () => {
    expect(spellShownInOrdinaryCatalogue('fireball', [])).toBe(true)
    expect(spellShownInOrdinaryCatalogue('scorching-ray', ['bless'])).toBe(true)
  })

  it('hides a spell that this character already has always prepared', () => {
    expect(spellShownInOrdinaryCatalogue('fireball', ['burning-hands', 'fireball'])).toBe(false)
  })
})
