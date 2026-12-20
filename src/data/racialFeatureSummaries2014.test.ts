import { describe, expect, it } from 'vitest'
import { RACE_TRAITS_2014_SRD } from './racialTraits2014.ts'
import { RACIAL_FEATURE_SUMMARIES_2014, racialFeatureSummary2014 } from './racialFeatureSummaries2014.ts'

describe('2014 racial feature summaries', () => {
  it('provides a summary for every feature attached to a supported SRD race', () => {
    const ids = [...new Set(RACE_TRAITS_2014_SRD.flatMap((race) => race.featureIds))]
    for (const id of ids) expect(racialFeatureSummary2014(id), id).not.toBeNull()
  })

  it('keeps feature identifiers unique', () => {
    expect(new Set(RACIAL_FEATURE_SUMMARIES_2014.map((feature) => feature.id)).size).toBe(RACIAL_FEATURE_SUMMARIES_2014.length)
  })
})
