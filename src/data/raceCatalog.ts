/**
 * Race / species names for character creation.
 *
 * This is a selection list, not a racial-features engine. Stored
 * `identity.race` remains a free-text string so older and custom records keep
 * working. Speed still uses `baseSpeedForRace` (dwarf / halfling / gnome → 25).
 * Hill Dwarf hit points still use the existing substring check. Do not treat
 * these ids as automated racial traits, ASIs, or darkvision.
 */

import type { RulesetId } from '../types.ts'
import { RULESET_2014_5E, RULESET_2024_5E } from '../types.ts'

export const CUSTOM_RACE_ID = 'custom' as const

export type RaceDefinition = {
  id: string
  name: string
  ruleset: RulesetId
}

/** 2014 PHB races with PHB subraces as separate stored names. */
const PHB_2014: RaceDefinition[] = [
  { id: 'hill-dwarf', name: 'Hill Dwarf', ruleset: RULESET_2014_5E },
  { id: 'mountain-dwarf', name: 'Mountain Dwarf', ruleset: RULESET_2014_5E },
  { id: 'high-elf', name: 'High Elf', ruleset: RULESET_2014_5E },
  { id: 'wood-elf', name: 'Wood Elf', ruleset: RULESET_2014_5E },
  { id: 'dark-elf', name: 'Dark Elf (Drow)', ruleset: RULESET_2014_5E },
  { id: 'lightfoot-halfling', name: 'Lightfoot Halfling', ruleset: RULESET_2014_5E },
  { id: 'stout-halfling', name: 'Stout Halfling', ruleset: RULESET_2014_5E },
  { id: 'human', name: 'Human', ruleset: RULESET_2014_5E },
  { id: 'dragonborn', name: 'Dragonborn', ruleset: RULESET_2014_5E },
  { id: 'forest-gnome', name: 'Forest Gnome', ruleset: RULESET_2014_5E },
  { id: 'rock-gnome', name: 'Rock Gnome', ruleset: RULESET_2014_5E },
  { id: 'half-elf', name: 'Half-Elf', ruleset: RULESET_2014_5E },
  { id: 'half-orc', name: 'Half-Orc', ruleset: RULESET_2014_5E },
  { id: 'tiefling', name: 'Tiefling', ruleset: RULESET_2014_5E },
]

/** 2024 PHB species names. Display-only; no species automation. */
const PHB_2024: RaceDefinition[] = [
  { id: 'aasimar', name: 'Aasimar', ruleset: RULESET_2024_5E },
  { id: 'dragonborn', name: 'Dragonborn', ruleset: RULESET_2024_5E },
  { id: 'dwarf', name: 'Dwarf', ruleset: RULESET_2024_5E },
  { id: 'elf', name: 'Elf', ruleset: RULESET_2024_5E },
  { id: 'gnome', name: 'Gnome', ruleset: RULESET_2024_5E },
  { id: 'goliath', name: 'Goliath', ruleset: RULESET_2024_5E },
  { id: 'halfling', name: 'Halfling', ruleset: RULESET_2024_5E },
  { id: 'human', name: 'Human', ruleset: RULESET_2024_5E },
  { id: 'orc', name: 'Orc', ruleset: RULESET_2024_5E },
  { id: 'tiefling', name: 'Tiefling', ruleset: RULESET_2024_5E },
]

const CATALOG: RaceDefinition[] = [...PHB_2014, ...PHB_2024]

export function raceCatalog(ruleset: RulesetId): RaceDefinition[] {
  return CATALOG.filter((entry) => entry.ruleset === ruleset)
}

export function raceDefinition(raceId: string, ruleset: RulesetId): RaceDefinition | null {
  const key = raceId.trim().toLowerCase()
  if (!key || key === CUSTOM_RACE_ID) return null
  return CATALOG.find((entry) => entry.ruleset === ruleset && entry.id === key) ?? null
}
