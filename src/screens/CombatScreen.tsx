import { useState, type ReactNode } from 'react'
import { BigButton, OverrideBadge, Panel, TextInput } from '../components/ui.tsx'
import type { CharacterStore } from '../hooks/useCharacter.ts'
import {
  effectiveAc,
  effectiveInitiative,
  effectiveProficiency,
  effectiveSpellAttack,
  effectiveSpellSaveDc,
  effectiveSpeed,
  formatMod,
  lightbringerAttackBonus,
  lightbringerDamageBonus,
} from '../logic/calculations.ts'
import { remainingSlots } from '../logic/resources.ts'
import { CONDITIONS } from '../types.ts'

export function CombatScreen({ store }: { store: CharacterStore }) {
  const { state } = store
  const [amount, setAmount] = useState(1)
  const [tempAmount, setTempAmount] = useState(5)
  const hpRatio = state.maxHp > 0 ? state.currentHp / state.maxHp : 0
  const bar = hpRatio <= 0.25 ? 'hp-low' : hpRatio <= 0.5 ? 'hp-mid' : 'hp-ok'
  const lightbringer = state.equipment.find((e) => e.id === 'lightbringer')

  return (
    <div className="space-y-4">
      <header className="px-1">
        <p className="text-xs uppercase tracking-[0.2em] text-[var(--gold)]">Light Domain · Level {state.identity.level}</p>
        <h1 className="mt-1 text-3xl text-[var(--ink)]">{state.identity.name}</h1>
        <p className="text-[var(--muted)]">
          {state.identity.race} {state.identity.className} · {state.identity.motto}
        </p>
      </header>

      <Panel>
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-[#6a563d]">Hit points</p>
            <p className="font-[Palatino,Georgia,serif] text-5xl leading-none">
              {state.currentHp}
              <span className="text-2xl text-[#6a563d]">/{state.maxHp}</span>
            </p>
            <p className="mt-1 text-sm">Temporary HP: {state.tempHp}</p>
          </div>
          {store.canUndo ? (
            <BigButton tone="ink" className="w-auto max-w-[10rem] shrink-0" onClick={store.undoLast}>
              Undo last change
            </BigButton>
          ) : null}
        </div>
        <div className="mt-3 h-3 overflow-hidden rounded-full bg-[#d8c7a4]">
          <div className={`h-full ${bar}`} style={{ width: `${Math.max(0, Math.min(100, hpRatio * 100))}%` }} />
        </div>
        <p className="mt-2 min-h-5 text-sm font-semibold text-[#8a2420]">
          {state.currentHp === 0
            ? 'Adrik is at 0 hit points.'
            : hpRatio <= 0.25
              ? 'Hit points are low.'
              : '\u00a0'}
        </p>

        <p className="mt-2 text-xs font-semibold uppercase tracking-wide text-[#6a563d]">Damage or heal amount</p>
        <div className="mt-2 grid grid-cols-4 gap-2">
          {[1, 2, 5, 10].map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => setAmount(n)}
              className={`min-h-12 rounded-xl border ${
                amount === n ? 'border-[#8a3b12] bg-[#e07a32] text-[#1a120c]' : 'border-[#c9b17a] bg-[#f7efdc]'
              }`}
            >
              {n}
            </button>
          ))}
        </div>
        <div className="mt-2">
          <TextInput type="number" value={amount} onChange={(v) => setAmount(Number(v) || 0)} />
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <BigButton tone="danger" disabled={amount <= 0} onClick={() => store.damage(amount)}>
            Take damage
          </BigButton>
          <BigButton tone="ok" disabled={amount <= 0} onClick={() => store.heal(amount)}>
            Heal
          </BigButton>
        </div>
        <div className="mt-2">
          <BigButton tone="gold" onClick={store.fullHeal}>
            Full heal
          </BigButton>
        </div>
        <p className="mt-3 text-xs font-semibold uppercase tracking-wide text-[#6a563d]">Temporary hit points</p>
        <TextInput type="number" value={tempAmount} onChange={(v) => setTempAmount(Number(v) || 0)} />
        <div className="mt-2">
          <BigButton tone="ink" disabled={tempAmount <= 0} onClick={() => store.addTempHp(state.tempHp + tempAmount)}>
            Add temporary HP
          </BigButton>
        </div>
      </Panel>

      <div className="grid grid-cols-3 gap-2">
        <Stat label="AC" value={String(effectiveAc(state))} note={<OverrideBadge overridden={state.overrides.ac} />} />
        <Stat label="Speed" value={`${effectiveSpeed(state)} ft`} note={<OverrideBadge overridden={state.overrides.speed} />} />
        <Stat
          label="Initiative"
          value={formatMod(effectiveInitiative(state))}
          note={<OverrideBadge overridden={state.overrides.initiative} />}
        />
      </div>
      <div className="grid grid-cols-3 gap-2">
        <Stat label="Proficiency" value={formatMod(effectiveProficiency(state))} />
        <Stat label="Spell save DC" value={String(effectiveSpellSaveDc(state))} />
        <Stat label="Spell attack" value={formatMod(effectiveSpellAttack(state))} />
      </div>

      {state.overrides.ac ? (
        <p className="px-1 text-sm text-[var(--muted)]">
          Confirmed AC is 18. Equipped gear currently calculates as {store.acInfo.total} (
          {store.acInfo.breakdown.join(', ')}). Resolve this on the Character tab under Equipment.
        </p>
      ) : null}

      <Panel>
        <p className="text-xs font-semibold uppercase tracking-wide text-[#6a563d]">Spell slots left</p>
        <div className="mt-2 flex gap-3 text-sm">
          {([1, 2, 3] as const).map((level) => (
            <span key={level}>
              L{level} {remainingSlots(state.spellSlots, level)}/{state.spellSlots[level].max}
            </span>
          ))}
        </div>
      </Panel>

      <Panel>
        <p className="text-xs font-semibold uppercase tracking-wide text-[#6a563d]">Weapon</p>
        <h2 className="text-2xl">{lightbringer?.name ?? 'Lightbringer'}</h2>
        <p className="text-sm">
          Attack {formatMod(lightbringerAttackBonus(state))} · Damage {lightbringer?.damage ?? '1d6'}
          {formatMod(lightbringerDamageBonus(state))} {lightbringer?.damageType} · Magical +{lightbringer?.magicalBonus ?? 1}
        </p>
        <p className="mt-2 text-sm">{lightbringer?.description}</p>
        {state.extraWeapons.map((weapon) => (
          <div key={weapon.id} className="mt-3 border-t border-[#c9b17a] pt-3">
            <h3 className="text-lg">{weapon.name}</h3>
            <p className="text-sm">
              Attack {weapon.attackBonus || '—'} · Damage {weapon.damage || '—'} {weapon.damageType} · Magical +
              {weapon.magicalBonus}
            </p>
            {weapon.notes ? <p className="text-sm">{weapon.notes}</p> : null}
          </div>
        ))}
      </Panel>

      <Panel>
        <p className="text-xs font-semibold uppercase tracking-wide text-[#6a563d]">Conditions</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {CONDITIONS.map((name) => {
            const on = state.conditions.includes(name)
            return (
              <button
                key={name}
                type="button"
                onClick={() => store.toggleCondition(name)}
                aria-pressed={on}
                className={`min-h-11 rounded-full px-3 text-sm ${
                  on ? 'bg-[#c44532] text-white' : 'bg-[#f7efdc] border border-[#c9b17a]'
                }`}
              >
                {name}
              </button>
            )
          })}
        </div>
        <label className="mt-3 block text-sm">
          Other effects
          <textarea
            className="mt-1 w-full rounded-lg border border-[#c9b17a] bg-[#f7efdc] p-2"
            rows={2}
            value={state.conditionNotes}
            onChange={(e) => store.patch((current) => ({ ...current, conditionNotes: e.target.value }))}
          />
        </label>
      </Panel>
    </div>
  )
}

function Stat({ label, value, note }: { label: string; value: string; note?: ReactNode }) {
  return (
    <div className="panel p-3 text-center">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-[#6a563d]">{label}</p>
      <p className="font-[Palatino,Georgia,serif] text-2xl">{value}</p>
      {note}
    </div>
  )
}
