import { describe, expect, it } from 'vitest'
import { FEATS_2014_ALL, FEATS_2014_SRD, featDefinition2014 } from './feats2014.ts'

describe('2014 feat catalogue', () => {
  it('includes the complete 2014 PHB list while keeping SRD provenance distinct', () => {
    expect(FEATS_2014_ALL).toHaveLength(42)
    expect(new Set(FEATS_2014_ALL.map((feat) => feat.id)).size).toBe(42)
    expect(FEATS_2014_SRD).toHaveLength(41)
    expect(FEATS_2014_SRD.every((feat) => feat.source === 'SRD 5.1' && feat.license === 'CC BY 4.0')).toBe(true)
    expect(featDefinition2014('actor')).toMatchObject({
      name: 'Actor',
      source: "Player's Handbook (2014)",
      abilityIncrease: { amount: 1, abilities: ['cha'] },
    })
  })
})
