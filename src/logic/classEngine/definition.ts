import type { ClassLevel } from '../../types.ts'
import type { CharacterState } from '../../types.ts'
import type {
  ClassEngineDefinition,
  ClassLevelRow,
  FeatureDefinition,
  ResourceDefinition,
  SubclassEngineDefinition,
} from './types.ts'

export function primaryClassLevel(state: CharacterState): ClassLevel | null {
  return state.classes[0] ?? null
}

export function classLevelNumber(state: CharacterState): number {
  return primaryClassLevel(state)?.levels ?? state.identity.level
}

export function progressionRow(definition: ClassEngineDefinition, level: number): ClassLevelRow | null {
  const lvl = Math.max(1, Math.min(20, Math.floor(level) || 1))
  return definition.progression.find((row) => row.level === lvl) ?? null
}

export function allFeatures(definition: ClassEngineDefinition): FeatureDefinition[] {
  return [...definition.features, ...definition.subclasses.flatMap((row) => row.features)]
}

export function featureById(definition: ClassEngineDefinition, featureId: string): FeatureDefinition | null {
  return allFeatures(definition).find((feature) => feature.id === featureId) ?? null
}

export function subclassOf(
  definition: ClassEngineDefinition,
  subclassId: string | null,
): SubclassEngineDefinition | null {
  if (!subclassId) return null
  return definition.subclasses.find((row) => row.id === subclassId) ?? null
}

export function allResources(definition: ClassEngineDefinition): ResourceDefinition[] {
  return [...definition.resources, ...definition.subclasses.flatMap((row) => row.resources)]
}

export function engineIsReady(definition: ClassEngineDefinition): boolean {
  return definition.implemented === true && definition.progression.length === 20
}

/**
 * Fill levels 1–20. Later rows inherit table/slot/cantrip values from earlier
 * rows unless overridden. Feature ids and events do not inherit.
 */
export function completeProgression(
  overrides: Array<Partial<ClassLevelRow> & { level: number }>,
): ClassLevelRow[] {
  const byLevel = new Map<number, Partial<ClassLevelRow> & { level: number }>()
  for (const row of overrides) {
    const prev = byLevel.get(row.level)
    byLevel.set(row.level, {
      ...prev,
      ...row,
      featureIds: row.featureIds ?? prev?.featureIds,
      events: row.events ?? prev?.events,
      resourceValues:
        row.resourceValues || prev?.resourceValues
          ? { ...prev?.resourceValues, ...row.resourceValues }
          : undefined,
    })
  }
  const rows: ClassLevelRow[] = []
  for (let level = 1; level <= 20; level += 1) {
    const prev = rows[level - 2]
    const extra = byLevel.get(level)
    rows.push({
      level,
      featureIds: extra?.featureIds ?? [],
      events: extra?.events,
      cantripsKnown: extra?.cantripsKnown ?? prev?.cantripsKnown,
      preparedSpells: extra?.preparedSpells ?? prev?.preparedSpells,
      spellsKnown: extra?.spellsKnown ?? prev?.spellsKnown,
      spellSlots: extra?.spellSlots ?? prev?.spellSlots,
      pactSlotLevel: extra?.pactSlotLevel ?? prev?.pactSlotLevel,
      pactSlotCount: extra?.pactSlotCount ?? prev?.pactSlotCount,
      resourceValues: extra?.resourceValues
        ? { ...prev?.resourceValues, ...extra.resourceValues }
        : prev?.resourceValues,
    })
  }
  return rows
}
