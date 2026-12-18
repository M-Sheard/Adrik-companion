import { useState } from 'react'
import type { CharacterStore } from '../hooks/useCharacter.ts'
import { emptyCompanion } from '../logic/classEngine/companions.ts'
import type { CompanionKind, CompanionRecord } from '../types.ts'
import { BigButton, Panel, TextInput } from './ui.tsx'

const KINDS: { id: CompanionKind; label: string }[] = [
  { id: 'wild-shape', label: 'Wild Shape form' },
  { id: 'beast-companion', label: 'Beast companion' },
  { id: 'familiar', label: 'Familiar' },
  { id: 'undead-thrall', label: 'Undead thrall' },
  { id: 'other', label: 'Other creature' },
]

export function CompanionTracker({ store }: { store: CharacterStore }) {
  const companions = store.state.companions ?? []
  const [draft, setDraft] = useState<CompanionRecord>(() => emptyCompanion('wild-shape'))

  return (
    <Panel>
      <h2 className="text-2xl">Creatures and forms</h2>
      <p className="text-sm panel-muted">
        Track Wild Shape, Beast Master companions, familiars, and similar creatures here. The app does not resolve
        their attacks or saving throws. Apply table results to their hit points.
      </p>
      {companions.length === 0 ? (
        <p className="mt-2 text-sm">No creatures on this sheet yet.</p>
      ) : (
        <ul className="mt-3 space-y-3">
          {companions.map((row) => (
            <li key={row.id} className="rounded-lg border border-[#c9b17a] p-3">
              <p className="font-semibold">
                {row.name || 'Unnamed'}
                {store.state.activeFormId === row.id ? ' · current form' : ''}
              </p>
              <p className="text-sm panel-muted">
                {KINDS.find((kind) => kind.id === row.kind)?.label} · CR {row.cr || '—'} · AC {row.ac} · HP{' '}
                {row.currentHp}/{row.maxHp}
              </p>
              {row.notes ? <p className="mt-1 text-sm">{row.notes}</p> : null}
              <label className="mt-2 block text-sm">
                Current HP
                <TextInput
                  type="number"
                  value={row.currentHp}
                  onChange={(value) => store.setCompanionHp(row.id, Number(value) || 0)}
                />
              </label>
              <div className="mt-2 grid grid-cols-2 gap-2">
                <BigButton tone="ink" onClick={() => store.setActiveForm(row.id)}>
                  Use as current form
                </BigButton>
                <BigButton tone="ember" onClick={() => store.removeCompanion(row.id)}>
                  Remove
                </BigButton>
              </div>
            </li>
          ))}
        </ul>
      )}
      {store.state.activeFormId ? (
        <BigButton tone="ink" onClick={() => store.setActiveForm(null)}>
          Drop current form
        </BigButton>
      ) : null}
      <div className="mt-4 grid gap-2">
        <p className="font-semibold">Add a creature</p>
        <label className="text-sm">
          Kind
          <select
            className="mt-1 min-h-12 w-full rounded-lg border border-[#c9b17a] bg-[#f7efdc] px-3"
            value={draft.kind}
            onChange={(event) => setDraft({ ...draft, kind: event.target.value as CompanionKind })}
          >
            {KINDS.map((kind) => (
              <option key={kind.id} value={kind.id}>
                {kind.label}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm">
          Name
          <TextInput value={draft.name} onChange={(value) => setDraft({ ...draft, name: value })} />
        </label>
        <label className="text-sm">
          Challenge rating
          <TextInput value={draft.cr} onChange={(value) => setDraft({ ...draft, cr: value })} />
        </label>
        <label className="text-sm">
          Max HP
          <TextInput
            type="number"
            value={draft.maxHp}
            onChange={(value) => {
              const maxHp = Math.max(0, Number(value) || 0)
              setDraft({ ...draft, maxHp, currentHp: maxHp })
            }}
          />
        </label>
        <label className="text-sm">
          AC
          <TextInput type="number" value={draft.ac} onChange={(value) => setDraft({ ...draft, ac: Number(value) || 0 })} />
        </label>
        <label className="text-sm">
          Notes
          <TextInput value={draft.notes} onChange={(value) => setDraft({ ...draft, notes: value })} />
        </label>
        <BigButton
          onClick={() => {
            store.upsertCompanion({ ...draft, id: crypto.randomUUID() })
            setDraft(emptyCompanion(draft.kind))
          }}
        >
          Add creature
        </BigButton>
      </div>
    </Panel>
  )
}
