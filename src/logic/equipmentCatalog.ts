/**
 * Search and inventory copies for the equipment catalogue.
 * Catalogue records stay separate from a character's mutable inventory.
 */

import {
  EQUIPMENT_CATALOG,
  type CatalogCategory,
  type EquipmentCatalogEntry,
} from '../data/equipmentCatalog.ts'
import type { Equipment, RulesetId } from '../types.ts'

const CATEGORIES: CatalogCategory[] = [
  'weapon',
  'armor',
  'shield',
  'adventuring-gear',
  'tool',
  'pack',
  'mount',
  'vehicle',
  'trade-good',
]

export function normalizeCatalogQuery(value: string): string {
  return value
    .toLowerCase()
    .replace(/armour/g, 'armor')
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .replace(/\s+/g, ' ')
}

function compactCatalogQuery(value: string): string {
  return normalizeCatalogQuery(value).replace(/ /g, '')
}

export function catalogEntriesForRuleset(
  ruleset: RulesetId,
  entries: EquipmentCatalogEntry[] = EQUIPMENT_CATALOG,
): EquipmentCatalogEntry[] {
  return entries.filter((entry) => entry.ruleset === ruleset)
}

export type CatalogCategoryFilter = CatalogCategory | 'all'

export function catalogDisplayName(entry: EquipmentCatalogEntry): string {
  if (entry.category !== 'armor') return entry.name
  const kind =
    entry.armorKind === 'light' ? 'Light' : entry.armorKind === 'medium' ? 'Medium' : entry.armorKind === 'heavy' ? 'Heavy' : ''
  return kind ? `${kind} Armour – ${entry.name}` : `${entry.name} Armour`
}

export function inventoryDisplayName(item: Equipment): string {
  if (item.category !== 'armor') return item.name
  if (/\barmou?r\b/i.test(item.name)) return item.name
  const kind =
    item.armorKind === 'light' ? 'Light' : item.armorKind === 'medium' ? 'Medium' : item.armorKind === 'heavy' ? 'Heavy' : ''
  return kind ? `${kind} Armour – ${item.name}` : `${item.name} Armour`
}

export function itemSupportsEnhancement(category: Equipment['category'] | CatalogCategory): boolean {
  return category === 'armor' || category === 'shield' || category === 'weapon'
}

export function enhancementLabel(bonus: number): string {
  const value = Math.trunc(bonus) || 0
  if (value === 0) return 'Normal'
  return value > 0 ? `+${value}` : String(value)
}

export function searchEquipmentCatalog(
  query: string,
  ruleset: RulesetId,
  entries: EquipmentCatalogEntry[] = EQUIPMENT_CATALOG,
  category: CatalogCategoryFilter = 'all',
): EquipmentCatalogEntry[] {
  const scoped = catalogEntriesForRuleset(ruleset, entries).filter(
    (entry) => category === 'all' || entry.category === category,
  )
  const folded = normalizeCatalogQuery(query)
  if (!folded) return category === 'all' ? [] : scoped
  const compact = compactCatalogQuery(query)
  const tokens = folded.split(' ')
  return scoped.filter((entry) => {
    const labels = [entry.name, catalogDisplayName(entry)]
    return labels.some((label) => {
      const name = normalizeCatalogQuery(label)
      const compactName = compactCatalogQuery(label)
      return name.includes(folded) || compactName.includes(compact) || tokens.every((token) => name.includes(token))
    })
  })
}

export function findCatalogEntry(
  id: string,
  entries: EquipmentCatalogEntry[] = EQUIPMENT_CATALOG,
): EquipmentCatalogEntry | undefined {
  return entries.find((entry) => entry.id === id)
}

export function validateEquipmentCatalog(entries: EquipmentCatalogEntry[] = EQUIPMENT_CATALOG): string[] {
  const errors: string[] = []
  const ids = new Set<string>()
  for (const entry of entries) {
    if (!entry.id.trim()) errors.push('A catalogue entry is missing an id.')
    if (ids.has(entry.id)) errors.push(`Duplicate catalogue id: ${entry.id}`)
    ids.add(entry.id)
    if (!entry.name.trim()) errors.push(`${entry.id || 'entry'} is missing a name.`)
    if (!CATEGORIES.includes(entry.category)) errors.push(`${entry.id} has an unknown category.`)
    if (entry.ruleset !== 'dnd-5e-2014' && entry.ruleset !== 'dnd-5e-2024') {
      errors.push(`${entry.id} has an unknown ruleset.`)
    }
    if (!entry.source.trim() || !entry.license.trim()) {
      errors.push(`${entry.id} is missing source or licence metadata.`)
    }
    if (entry.category === 'weapon') {
      if (!entry.weaponRange || entry.weaponFinesse == null || !entry.weaponTraining) {
        errors.push(`${entry.id} is missing weapon properties.`)
      }
      if (entry.armorKind || entry.armorBase != null) errors.push(`${entry.id} should not carry armour fields.`)
    } else if (entry.weaponRange || entry.weaponTraining || entry.damage) {
      errors.push(`${entry.id} should not carry weapon fields.`)
    }
    if (entry.category === 'armor') {
      if (!entry.armorKind || entry.armorBase == null || !entry.armorClassText) {
        errors.push(`${entry.id} is missing armour properties.`)
      }
    } else if (entry.category !== 'shield' && (entry.armorKind || entry.armorBase != null)) {
      errors.push(`${entry.id} should not carry armour fields.`)
    }
    if (entry.costAmount != null && (!entry.costCurrency || entry.costAmount < 0)) {
      errors.push(`${entry.id} has an incomplete cost.`)
    }
    if (entry.costAmount == null && !entry.costLabel) {
      errors.push(`${entry.id} is missing a cost.`)
    }
  }
  return errors
}

function catalogDescription(entry: EquipmentCatalogEntry): string {
  const parts: string[] = []
  if (entry.description) parts.push(entry.description)
  if (entry.properties?.length) parts.push(`Properties: ${entry.properties.join(', ')}.`)
  if (entry.armorClassText) parts.push(`Armour Class ${entry.armorClassText}.`)
  if (entry.strengthRequirement) parts.push(`Strength ${entry.strengthRequirement}.`)
  if (entry.stealthDisadvantage) parts.push('Stealth disadvantage.')
  if (entry.speed && !entry.description?.includes(entry.speed)) parts.push(`Speed ${entry.speed}.`)
  if (entry.carryingCapacity && !entry.description?.includes(entry.carryingCapacity)) {
    parts.push(`Carrying capacity ${entry.carryingCapacity}.`)
  }
  const cost = formatCatalogCost(entry)
  const weight = formatCatalogWeight(entry)
  if (cost) parts.push(`Cost ${cost}.`)
  if (weight) parts.push(`Weight ${weight}.`)
  parts.push(`Source: ${entry.source}. Licence: ${entry.license}.`)
  return parts.join(' ')
}

export function formatCatalogCost(entry: EquipmentCatalogEntry): string {
  if (entry.costLabel) return entry.costLabel
  if (entry.costAmount == null || !entry.costCurrency) return ''
  return `${entry.costAmount.toLocaleString('en-US')} ${entry.costCurrency}`
}

export function formatCatalogWeight(entry: EquipmentCatalogEntry): string {
  if (entry.weightLabel) return entry.weightLabel
  if (entry.weightLb == null) return ''
  return `${entry.weightLb} lb.`
}

export function inventoryFromCatalog(
  entry: EquipmentCatalogEntry,
  options: { id: string; quantity?: number; magicalBonus?: number },
): Equipment {
  const quantity = Math.max(1, Math.floor(options.quantity ?? 1))
  const charges = entry.charges ?? 0
  const magicalBonus = itemSupportsEnhancement(entry.category) ? Math.trunc(options.magicalBonus ?? 0) || 0 : 0
  return {
    id: options.id,
    name: entry.name,
    description: catalogDescription(entry),
    notes: '',
    equipped: false,
    magicalBonus,
    category: entry.inventoryCategory,
    armorKind: entry.armorKind ?? null,
    armorBase: entry.armorBase ?? null,
    damage: entry.damage ?? '',
    damageType: entry.damageType ?? '',
    attackBonusNote: '',
    quantity,
    charges,
    maxCharges: charges,
    attunementRequired: false,
    attuned: false,
    weaponRange: entry.category === 'weapon' ? (entry.weaponRange ?? null) : null,
    weaponFinesse: entry.category === 'weapon' ? (entry.weaponFinesse ?? null) : null,
    weaponTraining: entry.category === 'weapon' ? (entry.weaponTraining ?? null) : null,
    weaponProficiencyId: entry.category === 'weapon' ? (entry.weaponProficiencyId ?? null) : null,
    catalogId: entry.id,
    catalogSource: entry.source,
    catalogLicense: entry.license,
    weightLb: entry.weightLb ?? null,
    weightLabel: entry.weightLabel ?? (entry.weightLb == null ? null : `${entry.weightLb} lb.`),
    costAmount: entry.costAmount ?? null,
    costCurrency: entry.costCurrency ?? null,
    costLabel: entry.costLabel ?? (formatCatalogCost(entry) || null),
    inventoryOrigin: 'catalog',
  }
}

export function customInventoryItem(name: string, id: string): Equipment {
  return {
    id,
    name: name.trim() || 'New item',
    description: '',
    notes: '',
    equipped: false,
    magicalBonus: 0,
    category: 'other',
    damage: '',
    damageType: '',
    attackBonusNote: '',
    quantity: 1,
    charges: 0,
    maxCharges: 0,
    attunementRequired: false,
    attuned: false,
    armorKind: null,
    armorBase: null,
    inventoryOrigin: 'custom',
  }
}

export function catalogRows(equipment: Equipment[], catalogId: string): Equipment[] {
  return equipment.filter((item) => item.catalogId === catalogId)
}

export type CatalogAddResult =
  | { status: 'added'; equipment: Equipment[] }
  | { status: 'needs-choice'; existing: Equipment }
  | { status: 'missing' }
  | { status: 'wrong-ruleset' }

/**
 * Adds a catalogue item to a character inventory copy.
 * If that catalogue id is already present, the caller must choose
 * whether to increase quantity or add a separate row.
 */
export function addCatalogItemToInventory(
  equipment: Equipment[],
  catalogId: string,
  ruleset: RulesetId,
  options: {
    id: string
    quantity?: number
    magicalBonus?: number
    duplicate?: 'increase' | 'separate'
    entries?: EquipmentCatalogEntry[]
  },
): CatalogAddResult {
  const entries = options.entries ?? EQUIPMENT_CATALOG
  const entry = findCatalogEntry(catalogId, entries)
  if (!entry) return { status: 'missing' }
  if (entry.ruleset !== ruleset) return { status: 'wrong-ruleset' }
  const magicalBonus = itemSupportsEnhancement(entry.category) ? Math.trunc(options.magicalBonus ?? 0) || 0 : 0
  const existing = catalogRows(equipment, catalogId).find((item) => (item.magicalBonus || 0) === magicalBonus)
  const quantity = Math.max(1, Math.floor(options.quantity ?? 1))
  if (existing && !options.duplicate) return { status: 'needs-choice', existing }
  if (existing && options.duplicate === 'increase') {
    return {
      status: 'added',
      equipment: equipment.map((item) =>
        item.id === existing.id ? { ...item, quantity: item.quantity + quantity } : item,
      ),
    }
  }
  return {
    status: 'added',
    equipment: [...equipment, inventoryFromCatalog(entry, { id: options.id, quantity, magicalBonus })],
  }
}

export function inventoryOriginLabel(item: Equipment): string {
  if (item.catalogId || item.inventoryOrigin === 'catalog') return 'Catalogue item'
  if (item.inventoryOrigin === 'custom') return 'Custom item'
  return 'Saved item'
}
