/**
 * New-character creation lists. Canonical class/subclass ids come from the
 * class catalogue and production engine registry. Display names are not the
 * gameplay identifier.
 */

import { classCatalog, classDefinition, subclassDefinition } from '../data/classCatalog.ts'
import { CUSTOM_RACE_ID, raceCatalog, raceDefinition } from '../data/raceCatalog.ts'
import type { RulesetId } from '../types.ts'
import { engineIsReady } from './classEngine/definition.ts'
import { engineDefinitionFor, productionClassDefinitions } from './classEngine/production/index.ts'

export const CUSTOM_CLASS_ID = 'custom' as const
export { CUSTOM_RACE_ID }

export type CreationSubclassOption = {
  id: string
  name: string
  implemented: boolean
}

export type CreationClassOption = {
  id: string
  name: string
  implemented: boolean
  hitDie: number
  subclassLevel: number
  subclasses: CreationSubclassOption[]
}

export type CreationRaceOption = {
  id: string
  name: string
  custom: boolean
}

export type CreationForm = {
  name: string
  ruleset: RulesetId
  raceId: string
  customRace: string
  classId: string
  customClass: string
  subclassId: string
  customSubclass: string
  level: number
}

export type BuiltCharacterDraft = {
  name: string
  race: string
  className: string
  subclass: string
  level: number
  ruleset: RulesetId
  classId?: string | null
  subclassId?: string | null
}

function classIsAutomated(classId: string, ruleset: RulesetId): boolean {
  const definition = engineDefinitionFor(classId, ruleset)
  return Boolean(definition && engineIsReady(definition))
}

function subclassIsAutomated(classId: string, subclassId: string, ruleset: RulesetId): boolean {
  const definition = engineDefinitionFor(classId, ruleset)
  if (!definition || !engineIsReady(definition)) return false
  return definition.subclasses.find((row) => row.id === subclassId)?.implemented === true
}

function subclassOptionsFor(
  classId: string,
  ruleset: RulesetId,
  catalogSubs: { id: string; name: string; classId: string }[],
): CreationSubclassOption[] {
  const byId = new Map<string, CreationSubclassOption>()
  for (const row of catalogSubs) {
    if (row.classId !== classId) continue
    byId.set(row.id, {
      id: row.id,
      name: row.name,
      implemented: subclassIsAutomated(classId, row.id, ruleset),
    })
  }
  const engine = engineDefinitionFor(classId, ruleset)
  if (engine) {
    for (const row of engine.subclasses) {
      if (row.classId !== classId) continue
      const existing = byId.get(row.id)
      if (existing) {
        existing.implemented = subclassIsAutomated(classId, row.id, ruleset)
      } else {
        byId.set(row.id, {
          id: row.id,
          name: row.name,
          implemented: subclassIsAutomated(classId, row.id, ruleset),
        })
      }
    }
  }
  return [...byId.values()]
}

export function creationClassOptions(ruleset: RulesetId): CreationClassOption[] {
  const byId = new Map<string, CreationClassOption>()
  for (const cls of classCatalog(ruleset)) {
    byId.set(cls.id, {
      id: cls.id,
      name: cls.name,
      implemented: classIsAutomated(cls.id, ruleset),
      hitDie: cls.hitDie,
      subclassLevel: cls.subclassLevel,
      subclasses: subclassOptionsFor(cls.id, ruleset, cls.subclasses),
    })
  }
  for (const engine of productionClassDefinitions(ruleset)) {
    if (byId.has(engine.id)) continue
    byId.set(engine.id, {
      id: engine.id,
      name: engine.name,
      implemented: classIsAutomated(engine.id, ruleset),
      hitDie: engine.hitDie,
      subclassLevel: engine.subclassLevel,
      subclasses: subclassOptionsFor(engine.id, ruleset, engine.subclasses),
    })
  }
  const options = [...byId.values()]
  options.push({
    id: CUSTOM_CLASS_ID,
    name: 'Custom / Homebrew',
    implemented: false,
    hitDie: 8,
    subclassLevel: 1,
    subclasses: [],
  })
  return options
}

export function creationRaceOptions(ruleset: RulesetId): CreationRaceOption[] {
  return [
    ...raceCatalog(ruleset).map((row) => ({ id: row.id, name: row.name, custom: false })),
    { id: CUSTOM_RACE_ID, name: 'Custom / Homebrew', custom: true },
  ]
}

export function classSelectLabel(option: CreationClassOption): string {
  if (option.id === CUSTOM_CLASS_ID) return 'Custom / Homebrew'
  return `${option.name} (${option.implemented ? 'automated' : 'not automated'})`
}

export function subclassSelectLabel(option: CreationSubclassOption): string {
  return `${option.name} (${option.implemented ? 'automated' : 'not automated'})`
}

export function subclassRequiredFor(classId: string, level: number, ruleset: RulesetId): boolean {
  if (!classId || classId === CUSTOM_CLASS_ID) return false
  const option = creationClassOptions(ruleset).find((row) => row.id === classId)
  if (!option) return false
  return level >= option.subclassLevel
}

export function buildNewCharacterDraft(
  form: CreationForm,
): { ok: true; draft: BuiltCharacterDraft } | { ok: false; reason: string } {
  const name = form.name.trim()
  if (!name) return { ok: false, reason: 'Give the character a name.' }

  const level = Math.max(1, Math.min(20, Math.floor(form.level) || 1))
  const raceId = form.raceId.trim()
  if (!raceId) return { ok: false, reason: 'Choose a race or species.' }

  let race = ''
  if (raceId === CUSTOM_RACE_ID) {
    race = form.customRace.trim()
    if (!race) return { ok: false, reason: 'Enter a custom race or species name.' }
  } else {
    const listed = raceDefinition(raceId, form.ruleset)
    if (!listed) return { ok: false, reason: 'Choose a race or species from the list for this ruleset.' }
    race = listed.name
  }

  const classId = form.classId.trim()
  if (!classId) return { ok: false, reason: 'Choose a class.' }

  const classOptions = creationClassOptions(form.ruleset)
  const classOption = classOptions.find((row) => row.id === classId)
  if (!classOption) return { ok: false, reason: 'Choose a class from the list for this ruleset.' }

  if (classId === CUSTOM_CLASS_ID) {
    const className = form.customClass.trim()
    if (!className) return { ok: false, reason: 'Enter a custom class name.' }
    return {
      ok: true,
      draft: {
        name,
        race,
        className,
        subclass: form.customSubclass.trim(),
        level,
        ruleset: form.ruleset,
      },
    }
  }

  const catalog = classDefinition(classId, form.ruleset)
  if (!catalog) return { ok: false, reason: 'Choose a class from the list for this ruleset.' }

  let subclassId: string | null = null
  let subclass = ''
  if (level < catalog.subclassLevel && form.subclassId.trim()) {
    return {
      ok: false,
      reason: `${catalog.name} chooses a subclass at level ${catalog.subclassLevel}.`,
    }
  }
  if (level >= catalog.subclassLevel) {
    const requested = form.subclassId.trim()
    if (!requested) return { ok: false, reason: `Choose a subclass. ${catalog.name} picks one at level ${catalog.subclassLevel}.` }
    const sub = subclassDefinition(catalog.id, requested, form.ruleset)
    if (!sub || sub.classId !== catalog.id) {
      return { ok: false, reason: 'Choose a subclass that belongs to this class.' }
    }
    subclassId = sub.id
    subclass = sub.name
  }

  return {
    ok: true,
    draft: {
      name,
      race,
      className: catalog.name,
      subclass,
      level,
      ruleset: form.ruleset,
      classId: catalog.id,
      subclassId,
    },
  }
}
