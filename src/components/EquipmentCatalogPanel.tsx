import { useMemo, useState } from 'react'
import { EQUIPMENT_CATALOG_ATTRIBUTION, type CatalogCategory } from '../data/equipmentCatalog.ts'
import type { CharacterStore } from '../hooks/useCharacter.ts'
import {
  addCatalogItemToInventory,
  catalogDisplayName,
  customInventoryItem,
  enhancementLabel,
  formatCatalogCost,
  formatCatalogWeight,
  itemSupportsEnhancement,
  searchEquipmentCatalog,
  type CatalogCategoryFilter,
} from '../logic/equipmentCatalog.ts'
import type { EquipmentCatalogEntry } from '../data/equipmentCatalog.ts'
import { BigButton, Field, Select, TextInput } from './ui.tsx'

const CATEGORY_OPTIONS: { id: CatalogCategoryFilter; label: string }[] = [
  { id: 'all', label: 'All categories' },
  { id: 'weapon', label: 'Weapons' },
  { id: 'armor', label: 'Armour' },
  { id: 'shield', label: 'Shields' },
  { id: 'adventuring-gear', label: 'Adventuring gear' },
  { id: 'tool', label: 'Tools' },
  { id: 'pack', label: 'Packs' },
  { id: 'mount', label: 'Mounts and tack' },
  { id: 'vehicle', label: 'Vehicles' },
  { id: 'trade-good', label: 'Trade goods' },
]

export function EquipmentCatalogPanel({ store }: { store: CharacterStore }) {
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState<CatalogCategoryFilter>('all')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [quantity, setQuantity] = useState('1')
  const [modifier, setModifier] = useState('0')
  const [message, setMessage] = useState<string | null>(null)
  const [duplicateId, setDuplicateId] = useState<string | null>(null)
  const ruleset = store.ruleset
  const results = useMemo(
    () => searchEquipmentCatalog(query, ruleset, undefined, category),
    [query, ruleset, category],
  )
  const selected = results.find((entry) => entry.id === selectedId) ?? null
  const trimmed = query.trim()
  const browsing = Boolean(trimmed) || category !== 'all'

  function addSelected(duplicate?: 'increase' | 'separate') {
    if (!selected) return
    const amount = Math.max(1, Math.floor(Number(quantity) || 1))
    const magicalBonus = itemSupportsEnhancement(selected.category) ? Number(modifier) || 0 : 0
    const result = addCatalogItemToInventory(store.state.equipment, selected.id, ruleset, {
      id: crypto.randomUUID(),
      quantity: amount,
      magicalBonus,
      duplicate,
    })
    const label = catalogDisplayName(selected)
    if (result.status === 'needs-choice') {
      setDuplicateId(selected.id)
      setMessage(
        `${label} (${enhancementLabel(magicalBonus)}) is already in this inventory (×${result.existing.quantity}). Choose whether to add another quantity.`,
      )
      return
    }
    if (result.status !== 'added') {
      setMessage('That catalogue item cannot be added to this character.')
      return
    }
    store.patch((current) => ({ ...current, equipment: result.equipment }))
    setDuplicateId(null)
    setMessage(
      duplicate === 'increase'
        ? `Increased the quantity of ${label}.`
        : `Added ${label} (${enhancementLabel(magicalBonus)}) to this character’s inventory.`,
    )
  }

  function addCustom(name: string) {
    store.addEquipment(customInventoryItem(name, crypto.randomUUID()))
    setMessage(`Added a custom item: ${name.trim() || 'New item'}. It is not a catalogue entry.`)
  }

  return (
    <div className="space-y-2 rounded-lg border border-[#c9b17a] bg-[#f7efdc] p-3">
      <h3 className="text-lg">Find equipment</h3>
      <p className="text-sm panel-muted">
        Search the {ruleset === 'dnd-5e-2014' ? '2014' : '2024'} catalogue by item name. Choose a category to narrow the
        results. The full list stays hidden until you search or pick a category.
      </p>
      <Field label="Category">
        <Select
          value={category}
          onChange={(value) => {
            setCategory(value as CatalogCategoryFilter)
            setSelectedId(null)
            setDuplicateId(null)
            setMessage(null)
          }}
        >
          {CATEGORY_OPTIONS.map((option) => (
            <option key={option.id} value={option.id}>
              {option.label}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Item name">
        <TextInput
          value={query}
          placeholder="Longsword, rope, thieves’ tools"
          onChange={(value) => {
            setQuery(value)
            setSelectedId(null)
            setDuplicateId(null)
            setMessage(null)
          }}
        />
      </Field>
      {browsing && results.length === 0 ? (
        <div className="space-y-2">
          <p className="text-sm">
            {trimmed ? `No catalogue item matches “${trimmed}”.` : 'No catalogue items are in this category.'}
          </p>
          {trimmed ? (
            <BigButton tone="ink" onClick={() => addCustom(trimmed)}>
              Enter “{trimmed}” manually
            </BigButton>
          ) : null}
        </div>
      ) : null}
      {results.length > 0 ? (
        <ul className="max-h-64 space-y-1 overflow-y-auto">
          {results.map((entry) => (
            <li key={entry.id}>
              <button
                type="button"
                className="flex min-h-12 w-full items-center justify-between rounded-lg border border-[#c9b17a] bg-[#fff8ea] px-3 text-left"
                onClick={() => {
                  setSelectedId(entry.id)
                  setModifier('0')
                  setDuplicateId(null)
                  setMessage(null)
                }}
              >
                <span>{catalogDisplayName(entry)}</span>
                <span className="text-xs panel-muted">{categoryLabel(entry.category)}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      {selected ? <CatalogDetails entry={selected} /> : null}
      {selected ? (
        <div className="space-y-2">
          <Field label="Quantity to add">
            <TextInput type="number" value={quantity} onChange={setQuantity} />
          </Field>
          {itemSupportsEnhancement(selected.category) ? (
            <Field label="Enhancement modifier" hint="Normal is the baseline. The modifier belongs to this inventory copy only.">
              <Select value={modifier} onChange={setModifier}>
                <option value="0">Normal</option>
                <option value="1">+1</option>
                <option value="2">+2</option>
                <option value="3">+3</option>
              </Select>
            </Field>
          ) : null}
          {duplicateId === selected.id ? (
            <div className="grid gap-2">
              <BigButton onClick={() => addSelected('increase')}>Increase quantity</BigButton>
              <BigButton tone="ink" onClick={() => addSelected('separate')}>
                Add a separate copy
              </BigButton>
            </div>
          ) : (
            <BigButton onClick={() => addSelected()}>Add to inventory</BigButton>
          )}
        </div>
      ) : null}
      {trimmed ? (
        <BigButton tone="ink" onClick={() => addCustom(trimmed)}>
          Enter a custom item
        </BigButton>
      ) : null}
      {message ? <p className="text-sm">{message}</p> : null}
      <p className="text-xs panel-muted">{EQUIPMENT_CATALOG_ATTRIBUTION}</p>
    </div>
  )
}

function categoryLabel(category: CatalogCategory): string {
  return CATEGORY_OPTIONS.find((option) => option.id === category)?.label ?? category
}

function CatalogDetails({ entry }: { entry: EquipmentCatalogEntry }) {
  const rows = [
    ['Category', categoryLabel(entry.category)],
    ['Catalogue name', entry.name],
    ['Cost', formatCatalogCost(entry)],
    ['Weight', formatCatalogWeight(entry)],
    ['Damage', entry.damage ? `${entry.damage} ${entry.damageType}`.trim() : ''],
    ['Properties', entry.properties?.join(', ') ?? ''],
    ['Armour Class', entry.armorClassText ?? ''],
    ['Strength', entry.strengthRequirement ? String(entry.strengthRequirement) : ''],
    ['Stealth', entry.stealthDisadvantage ? 'Disadvantage' : ''],
    ['Speed', entry.speed ?? ''],
    ['Carrying capacity', entry.carryingCapacity ?? ''],
    ['Source', entry.source],
    ['Licence', entry.license],
  ].filter((row) => row[1])

  return (
    <div className="space-y-1 rounded-lg border border-[#c9b17a] p-3 text-sm">
      <p className="font-semibold">{catalogDisplayName(entry)}</p>
      {entry.description ? <p>{entry.description}</p> : null}
      {rows.map(([label, value]) => (
        <p key={label}>
          {label}: {value}
        </p>
      ))}
    </div>
  )
}
