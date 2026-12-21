import { EQUIPMENT_CATALOG, type EquipmentCatalogEntry } from '../data/equipmentCatalog.ts'
import { inventoryFromCatalog } from './equipmentCatalog.ts'
import type { Equipment } from '../types.ts'
import { classStartingEquipment2014, type StartingItemPool2014 } from '../data/startingEquipment2014.ts'

export type ClassEquipmentSelections = Record<string, {
  optionId: string
  itemSelections?: Record<string, string[]>
}>
export type ClassStartingEquipmentInput = {
  classId: string
  mode: 'equipment' | 'wealth'
  choices?: ClassEquipmentSelections
  eligibleRequirements?: string[]
}
export type ClassStartingEquipmentResult =
  | {
      ok: true
      items: { entry: EquipmentCatalogEntry; quantity: number }[]
      wealth: { diceCount: number; diceSides: number; multiplier: number } | null
    }
  | { ok: false; errors: string[] }

export function startingItemPool2014(pool: StartingItemPool2014): EquipmentCatalogEntry[] {
  return EQUIPMENT_CATALOG.filter((entry) => {
    if (entry.ruleset !== 'dnd-5e-2014') return false
    if (pool === 'simple-weapons') return entry.category === 'weapon' && entry.weaponTraining === 'simple'
    if (pool === 'simple-melee-weapons') return entry.category === 'weapon' && entry.weaponTraining === 'simple' && entry.weaponRange === 'melee'
    if (pool === 'martial-weapons') return entry.category === 'weapon' && entry.weaponTraining === 'martial'
    if (pool === 'martial-melee-weapons') return entry.category === 'weapon' && entry.weaponTraining === 'martial' && entry.weaponRange === 'melee'
    if (pool === 'musical-instruments') return entry.category === 'tool' && Boolean(entry.description?.includes('Musical instrument'))
    if (pool === 'arcane-foci') return entry.name.startsWith('Arcane focus,')
    if (pool === 'druidic-foci') return entry.name.startsWith('Druidic focus,')
    return entry.name.startsWith('Holy symbol,')
  })
}

function findItemByName(name: string): EquipmentCatalogEntry | undefined {
  const normalized = name.toLowerCase().replace(/[^a-z0-9]/g, '')
  return EQUIPMENT_CATALOG.find((entry) =>
    entry.ruleset === 'dnd-5e-2014' && entry.name.toLowerCase().replace(/[^a-z0-9]/g, '') === normalized,
  )
}

/** Resolve every class equipment choice or return explicit errors; never silently substitute an item. */
export function resolveClassStartingEquipment(input: ClassStartingEquipmentInput): ClassStartingEquipmentResult {
  const definition = classStartingEquipment2014(input.classId)
  if (!definition) return { ok: false, errors: [`No 2014 SRD starting-equipment package is defined for "${input.classId}".`] }
  if (input.mode === 'wealth') return { ok: true, items: [], wealth: definition.wealth }

  const errors: string[] = []
  const items: { entry: EquipmentCatalogEntry; quantity: number }[] = []
  const add = (name: string, quantity: number) => {
    const entry = findItemByName(name)
    if (!entry) {
      errors.push(`${definition.className}: equipment item "${name}" is missing from the catalogue.`)
      return
    }
    items.push({ entry, quantity })
  }

  for (const fixed of definition.fixedItems) add(fixed.itemName, fixed.quantity)
  for (const group of definition.choices) {
    const selection = input.choices?.[group.id]
    if (!selection?.optionId) {
      errors.push(`${definition.className}: ${group.label} is required.`)
      continue
    }
    const option = group.options.find((candidate) => candidate.id === selection.optionId)
    if (!option) {
      errors.push(`${definition.className}: invalid option for ${group.label}.`)
      continue
    }
    if (option.requires && !(input.eligibleRequirements ?? []).includes(option.requires)) {
      errors.push(`${definition.className}: "${option.label}" requires ${option.requires.replace(/-/g, ' ')}.`)
      continue
    }
    for (const fixedItem of option.fixedItems) add(fixedItem.itemName, fixedItem.quantity)
    for (const choice of option.itemChoices ?? []) {
      const selectedIds = selection.itemSelections?.[choice.id] ?? []
      if (selectedIds.length !== choice.count) {
        errors.push(`${definition.className}: ${choice.label} requires exactly ${choice.count} item selection(s).`)
        continue
      }
      const pool = startingItemPool2014(choice.pool)
      const poolIds = new Set(pool.map((entry) => entry.id))
      if (selectedIds.some((id) => !poolIds.has(id))) {
        errors.push(`${definition.className}: ${choice.label} contains an item outside the permitted pool.`)
        continue
      }
      for (const id of selectedIds) {
        const entry = pool.find((candidate) => candidate.id === id)
        if (entry) items.push({ entry, quantity: 1 })
      }
    }
  }

  return errors.length
    ? { ok: false, errors }
    : { ok: true, items, wealth: null }
}

export function classStartingWealthFormula(classId: string): string | null {
  const definition = classStartingEquipment2014(classId)
  if (!definition) return null
  const { diceCount, diceSides, multiplier } = definition.wealth
  return `${diceCount}d${diceSides} × ${multiplier} gp`
}

export function materializeClassStartingEquipment(
  input: ClassStartingEquipmentInput,
  idPrefix = `class-${input.classId}`,
): { equipment: Equipment[]; wealth: { diceCount: number; diceSides: number; multiplier: number } | null } | { errors: string[] } {
  const resolved = resolveClassStartingEquipment(input)
  if (!resolved.ok) return { errors: resolved.errors }
  const equipment = resolved.items.map(({ entry, quantity }, index) =>
    inventoryFromCatalog(entry, { id: `${idPrefix}-${index + 1}`, quantity }),
  )
  if (input.classId.trim().toLowerCase() === 'druid' && input.choices?.['weapon-one']?.optionId === 'wooden-shield') {
    const shield = equipment.find((item) => item.category === 'shield')
    if (shield) shield.notes = 'Wooden shield (Druid starting equipment; nonmetallic).'
  }
  return { equipment, wealth: resolved.wealth }
}
