import { useMemo, useState } from 'react'
import type { CharacterStore } from '../hooks/useCharacter.ts'
import { BigButton, Field, Modal, Panel, Pip, TextArea, TextInput } from '../components/ui.tsx'
import { preparedSpellCount, preparedSpellLimit } from '../logic/calculations.ts'
import { remainingSlots, wouldReplaceConcentration } from '../logic/resources.ts'
import type { Spell, SpellKind, SpellSlotLevel } from '../types.ts'
import { SPELL_SLOT_LEVELS } from '../types.ts'

const emptySpell = (): Spell => ({
  id: crypto.randomUUID(),
  name: '',
  level: 1,
  kind: 'prepared',
  description: '',
  notes: '',
  concentration: null,
  ritual: null,
  castingTime: '',
  range: '',
  duration: '',
  prepared: true,
  locked: false,
})

export function SpellsScreen({ store }: { store: CharacterStore }) {
  const { state } = store
  const [query, setQuery] = useState('')
  const [editing, setEditing] = useState<Spell | null>(null)
  const [casting, setCasting] = useState<Spell | null>(null)
  const [castLevel, setCastLevel] = useState<SpellSlotLevel>(1)
  const [concentrate, setConcentrate] = useState(false)
  const limit = preparedSpellLimit(state)
  const usedPrep = preparedSpellCount(state.spells)

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return state.spells.filter((s) => {
      if (!q) return true
      return `${s.name} ${s.notes} ${s.description}`.toLowerCase().includes(q)
    })
  }, [query, state.spells])

  const groups: { title: string; hint: string; kind: SpellKind }[] = [
    { title: 'Prepared cleric spells', hint: `${usedPrep} of ${limit} preparation slots used. Domain spells do not count.`, kind: 'prepared' },
    { title: 'Always-prepared domain spells', hint: 'Light Domain. These cannot be removed and do not use preparation slots.', kind: 'domain' },
    { title: 'Cantrips', hint: 'Do not use spell slots or preparation slots.', kind: 'cantrip' },
    { title: 'Other spells / historical reference', hint: 'Not a confirmed current prepared list.', kind: 'other' },
  ]

  return (
    <div className="space-y-4">
      <header>
        <h1 className="text-3xl">Spells</h1>
        <p className="text-[var(--muted)]">Wisdom spellcasting · DC {state.overrides.spellSaveDc ? state.spellSaveDcOverride : 15} is calculated on Combat.</p>
      </header>

      <Panel>
        <p className="text-xs font-semibold uppercase tracking-wide text-[#6a563d]">Spell slots</p>
        <p className="mb-3 text-sm panel-muted">Tap a filled pip to spend a slot. Tap an empty pip to restore one. Preparing a spell does not spend a slot.</p>
        {SPELL_SLOT_LEVELS.filter((level) => state.spellSlots[level].max > 0).map((level) => {
          const row = state.spellSlots[level]
          const remaining = remainingSlots(state.spellSlots, level)
          return (
            <div key={level} className="mb-3">
              <div className="mb-1 flex justify-between text-sm">
                <span>Level {level}</span>
                <span>
                  {remaining} left · {row.used} used · {row.max} max
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                {Array.from({ length: row.max }, (_, i) => {
                  const filled = i < remaining
                  return (
                    <Pip
                      key={i}
                      filled={filled}
                      label={filled ? `Spend a level ${level} slot` : `Restore a level ${level} slot`}
                      onClick={() => {
                        if (filled) store.spendSlot(level)
                        else store.restoreSlot(level)
                      }}
                    />
                  )
                })}
              </div>
            </div>
          )
        })}
      </Panel>

      <TextInput value={query} onChange={setQuery} placeholder="Search spells" />

      <BigButton
        onClick={() => {
          const spell = emptySpell()
          setEditing(spell)
        }}
      >
        Add a spell
      </BigButton>

      {groups.map((group) => {
        const spells = filtered.filter((s) => s.kind === group.kind)
        return (
          <div key={group.kind} className="space-y-2">
            <h2 className="text-2xl text-[var(--ink)]">{group.title}</h2>
            <p className="text-sm text-[var(--muted)]">{group.hint}</p>
            {spells.length === 0 ? <p className="text-sm text-[var(--muted)]">None listed.</p> : null}
            {spells.map((spell) => (
              <SpellCard
                key={spell.id}
                spell={spell}
                onEdit={() => setEditing({ ...spell })}
                onRemove={() => store.removeSpell(spell.id)}
                onCast={() => {
                  const min = Math.max(1, spell.level) as SpellSlotLevel
                  const available = SPELL_SLOT_LEVELS.filter((level) => state.spellSlots[level].max > 0)
                  setCastLevel((available.includes(min) ? min : available[0] ?? 1) as SpellSlotLevel)
                  setConcentrate(spell.concentration === true)
                  setCasting(spell)
                }}
                onTogglePrepared={() => {
                  if (spell.locked || spell.kind === 'cantrip') return
                  store.updateSpell({ ...spell, prepared: !spell.prepared, kind: spell.kind === 'other' && !spell.prepared ? 'prepared' : spell.kind })
                }}
              />
            ))}
          </div>
        )
      })}

      {editing ? (
        <SpellEditor
          spell={editing}
          onChange={setEditing}
          onClose={() => setEditing(null)}
          onSave={() => {
            if (!editing.name.trim()) return
            const exists = state.spells.some((s) => s.id === editing.id)
            if (exists) store.updateSpell(editing)
            else store.addSpell(editing)
            setEditing(null)
          }}
        />
      ) : null}

      {casting ? (
        <Modal title={`Cast ${casting.name}`} onClose={() => setCasting(null)}>
          <p className="mb-3 text-sm">
            Choose the slot to spend. Opening a spell does not spend a slot. Cantrips do not use slots.
          </p>
          {casting.level === 0 ? (
            <p className="text-sm">This is a cantrip. No slot is required.</p>
          ) : (
            <div className="mb-3 grid grid-cols-3 gap-2">
              {SPELL_SLOT_LEVELS.filter(
                (level) => level >= Math.max(1, casting.level) && state.spellSlots[level].max > 0,
              ).map((level) => (
                <button
                  key={level}
                  type="button"
                  onClick={() => setCastLevel(level)}
                  className={`min-h-12 rounded-xl border ${
                    castLevel === level ? 'bg-[#d4b45a]' : 'bg-[#f7efdc] border-[#c9b17a]'
                  }`}
                >
                  Level {level}
                  <span className="block text-xs">{remainingSlots(state.spellSlots, level)} left</span>
                </button>
              ))}
            </div>
          )}
          <label className="mb-3 flex min-h-12 items-center gap-2 text-sm">
            <input type="checkbox" checked={concentrate} onChange={(e) => setConcentrate(e.target.checked)} />
            Concentrate on this spell
          </label>
          {concentrate && wouldReplaceConcentration(state, casting.id) ? (
            <p className="mb-3 rounded-lg border border-[#c44532] p-2 text-sm">
              You are concentrating on {state.concentration.spellName || 'another spell'}. Casting this will not
              drop it unless you choose to replace concentration.
            </p>
          ) : null}
          <div className="grid gap-2">
            {casting.level > 0 ? (
              <BigButton
                tone="ember"
                disabled={remainingSlots(state.spellSlots, castLevel) <= 0}
                onClick={() => {
                  store.castSpell(
                    castLevel,
                    concentrate ? { spellId: casting.id, spellName: casting.name, replace: true } : null,
                  )
                  setCasting(null)
                }}
              >
                {concentrate && wouldReplaceConcentration(state, casting.id)
                  ? 'Cast, spend slot, replace concentration'
                  : 'Cast and spend slot'}
              </BigButton>
            ) : (
              <BigButton
                onClick={() => {
                  if (concentrate) {
                    store.castSpell(null, { spellId: casting.id, spellName: casting.name, replace: true })
                  }
                  setCasting(null)
                }}
              >
                {concentrate && wouldReplaceConcentration(state, casting.id)
                  ? 'Cast and replace concentration'
                  : 'Done'}
              </BigButton>
            )}
            {concentrate && wouldReplaceConcentration(state, casting.id) ? (
              <BigButton
                tone="ink"
                disabled={casting.level > 0 && remainingSlots(state.spellSlots, castLevel) <= 0}
                onClick={() => {
                  store.castSpell(casting.level > 0 ? castLevel : null, null)
                  setCasting(null)
                }}
              >
                Cast and keep current concentration
              </BigButton>
            ) : null}
          </div>
        </Modal>
      ) : null}
    </div>
  )
}

function SpellCard({
  spell,
  onEdit,
  onRemove,
  onCast,
  onTogglePrepared,
}: {
  spell: Spell
  onEdit: () => void
  onRemove: () => void
  onCast: () => void
  onTogglePrepared: () => void
}) {
  return (
    <details className="panel overflow-hidden">
      <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-2 px-4 py-3">
        <span>
          <span className="block font-[Palatino,Georgia,serif] text-lg">{spell.name}</span>
          <span className="text-sm panel-muted">
            {spell.level === 0 ? 'Cantrip' : `Level ${spell.level}`}
            {spell.kind === 'domain' ? ' · Domain' : ''}
            {spell.prepared && spell.kind === 'prepared' ? ' · Prepared' : ''}
            {spell.concentration ? ' · Concentration' : ''}
            {spell.ritual ? ' · Ritual' : ''}
          </span>
        </span>
      </summary>
      <div className="space-y-2 border-t border-[#c9b17a] px-4 py-3 text-sm">
        {spell.castingTime || spell.range || spell.duration ? (
          <p>
            {spell.castingTime ? `Casting time: ${spell.castingTime}. ` : ''}
            {spell.range ? `Range: ${spell.range}. ` : ''}
            {spell.duration ? `Duration: ${spell.duration}.` : ''}
          </p>
        ) : (
          <p className="italic panel-muted">Casting time, range and duration not filled in.</p>
        )}
        {spell.concentration == null && spell.ritual == null ? (
          <p className="italic panel-muted">Concentration and ritual: not specified.</p>
        ) : (
          <p>
            Concentration: {spell.concentration == null ? 'unconfirmed' : spell.concentration ? 'yes' : 'no'}. Ritual:{' '}
            {spell.ritual == null ? 'unconfirmed' : spell.ritual ? 'yes' : 'no'}.
          </p>
        )}
        {spell.description ? <p>{spell.description}</p> : <p className="italic panel-muted">No description yet.</p>}
        {spell.notes ? <p>{spell.notes}</p> : null}
        <div className="grid grid-cols-2 gap-2 pt-2">
          <BigButton tone="ember" onClick={onCast}>
            Cast
          </BigButton>
          <BigButton tone="ink" onClick={onEdit}>
            Edit
          </BigButton>
          {spell.kind !== 'cantrip' && !spell.locked ? (
            <BigButton tone="gold" onClick={onTogglePrepared}>
              {spell.prepared && spell.kind === 'prepared' ? 'Unprepare' : 'Mark prepared'}
            </BigButton>
          ) : null}
          {spell.locked ? (
            <p className="col-span-2 text-xs panel-muted">Domain spell — cannot be removed from this list.</p>
          ) : (
            <BigButton tone="danger" onClick={onRemove}>
              Remove
            </BigButton>
          )}
        </div>
      </div>
    </details>
  )
}

function SpellEditor({
  spell,
  onChange,
  onSave,
  onClose,
}: {
  spell: Spell
  onChange: (spell: Spell) => void
  onSave: () => void
  onClose: () => void
}) {
  const lockedKind = spell.locked
  return (
    <Modal title={spell.name || 'Spell'} onClose={onClose}>
      <div className="max-h-[70vh] space-y-3 overflow-y-auto">
        <Field label="Name">
          <TextInput value={spell.name} onChange={(name) => onChange({ ...spell, name })} />
        </Field>
        <Field label="Level (0 = cantrip)">
          <TextInput
            type="number"
            value={spell.level}
            onChange={(v) => onChange({ ...spell, level: Number(v) || 0 })}
          />
        </Field>
        {lockedKind ? (
          <p className="text-sm">This is a Light Domain spell. Category is locked.</p>
        ) : (
          <Field label="Category">
            <select
              className="min-h-12 w-full rounded-lg border border-[#c9b17a] bg-[#f7efdc]"
              value={spell.kind}
              onChange={(e) => onChange({ ...spell, kind: e.target.value as SpellKind })}
            >
              <option value="prepared">Prepared cleric spell</option>
              <option value="cantrip">Cantrip</option>
              <option value="other">Other / reference</option>
            </select>
          </Field>
        )}
        <Field label="Casting time">
          <TextInput value={spell.castingTime} onChange={(castingTime) => onChange({ ...spell, castingTime })} />
        </Field>
        <Field label="Range">
          <TextInput value={spell.range} onChange={(range) => onChange({ ...spell, range })} />
        </Field>
        <Field label="Duration">
          <TextInput value={spell.duration} onChange={(duration) => onChange({ ...spell, duration })} />
        </Field>
        <label className="flex min-h-12 items-center gap-2">
          <input
            type="checkbox"
            checked={spell.concentration === true}
            onChange={(e) => onChange({ ...spell, concentration: e.target.checked })}
          />
          Requires concentration
        </label>
        <label className="flex min-h-12 items-center gap-2">
          <input
            type="checkbox"
            checked={spell.ritual === true}
            onChange={(e) => onChange({ ...spell, ritual: e.target.checked })}
          />
          Ritual
        </label>
        {!spell.locked && spell.kind !== 'cantrip' ? (
          <label className="flex min-h-12 items-center gap-2">
            <input
              type="checkbox"
              checked={spell.prepared}
              onChange={(e) => onChange({ ...spell, prepared: e.target.checked })}
            />
            Prepared
          </label>
        ) : null}
        <Field label="Description">
          <TextArea value={spell.description} onChange={(description) => onChange({ ...spell, description })} />
        </Field>
        <Field label="Notes">
          <TextArea value={spell.notes} onChange={(notes) => onChange({ ...spell, notes })} rows={3} />
        </Field>
        <BigButton onClick={onSave}>Save spell</BigButton>
      </div>
    </Modal>
  )
}
