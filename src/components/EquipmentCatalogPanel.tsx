import { useMemo, useState } from 'react'
import { EQUIPMENT_CATALOG_ATTRIBUTION } from '../data/equipmentCatalog.ts'
import type { CharacterStore } from '../hooks/useCharacter.ts'
import {
  addCatalogItemToInventory,
  customInventoryItem,
  formatCatalogCost,
  formatCatalogWeight,
  searchEquipmentCatalog,
} from '../logic/equipmentCatalog.ts'
import type { EquipmentCatalogEntry } from '../data/equipmentCatalog.ts'
import { BigButton, Field, TextInput } from './ui.tsx'

export function EquipmentCatalogPanel({ store }: { store: CharacterStore }) {
  const [query, setQuery] = useState('')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [quantity, setQuantity] = useState('1')
  const [message, setMessage] = useState<string | null>(null)
  const [duplicateId, setDuplicateId] = useState<string | null>(null)
  const ruleset = store.ruleset
  const results = useMemo(() => searchEquipmentCatalog(query, ruleset), [query, ruleset])
  const selected = results.find((entry) => entry.id === selectedId) ?? null
  const trimmed = query.trim()

  function addSelected(duplicate?: 'increase' | 'separate') {
    if (!selected) return
    const amount = Math.max(1, Math.floor(Number(quantity) || 1))
    const result = addCatalogItemToInventory(store.state.equipment, selected.id, ruleset, {
      id: crypto.randomUUID(),
      quantity: amount,
      duplicate,
    })
    if (result.status === 'needs-choice') {
      setDuplicateId(selected.id)
      setMessage(`${selected.name} is already in this inventory (×${result.existing.quantity}). Choose whether to add another quantity.`)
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
        ? `Increased the quantity of ${selected.name}.`
        : `Added ${selected.name} to this character’s inventory.`,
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
        Search the {ruleset === 'dnd-5e-2014' ? '2014' : '2024'} catalogue by item name. The full list stays hidden until you type.
      </p>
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
      {trimmed && results.length === 0 ? (
        <div className="space-y-2">
          <p className="text-sm">No catalogue item matches “{trimmed}”.</p>
          <BigButton tone="ink" onClick={() => addCustom(trimmed)}>
            Enter “{trimmed}” manually
          </BigButton>
        </div>
      ) : null}
      {results.length > 0 ? (
        <ul className="space-y-1">
          {results.map((entry) => (
            <li key={entry.id}>
              <button
                type="button"
                className="flex min-h-12 w-full items-center justify-between rounded-lg border border-[#c9b17a] bg-[#fff8ea] px-3 text-left"
                onClick={() => {
                  setSelectedId(entry.id)
                  setDuplicateId(null)
                  setMessage(null)
                }}
              >
                <span>{entry.name}</span>
                <span className="text-xs panel-muted">{categoryLabel(entry)}</span>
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

function categoryLabel(entry: EquipmentCatalogEntry): string {
  return entry.category.replace('-', ' ')
}

function CatalogDetails({ entry }: { entry: EquipmentCatalogEntry }) {
  const rows = [
    ['Category', categoryLabel(entry)],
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
      <p className="font-semibold">{entry.name}</p>
      {entry.description ? <p>{entry.description}</p> : null}
      {rows.map(([label, value]) => (
        <p key={label}>
          {label}: {value}
        </p>
      ))}
    </div>
  )
}
