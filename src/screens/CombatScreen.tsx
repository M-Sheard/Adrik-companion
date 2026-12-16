import { useState, type ReactNode } from 'react'
import { DiceRoller } from '../components/DiceRoller.tsx'
import { BigButton, Collapsible, OverrideBadge, Panel, TextInput } from '../components/ui.tsx'
import type { CharacterStore } from '../hooks/useCharacter.ts'
import {
  concentrationSaveDc,
  effectiveAc,
  effectiveInitiative,
  effectiveMaxHp,
  effectiveProficiency,
  effectiveSpellAttack,
  effectiveSpellSaveDc,
  effectiveSpeed,
  formatMod,
  lightbringerAttackBonus,
  lightbringerDamageBonus,
} from '../logic/calculations.ts'
import { interpretDeathSave, rollD20, type RollResult } from '../logic/dice.ts'
import { remainingSlots } from '../logic/resources.ts'
import { CONDITIONS, EXHAUSTION_EFFECTS, SPELL_SLOT_LEVELS } from '../types.ts'
import type { ActionEconomy } from '../types.ts'

const ACTION_KEYS: { key: keyof ActionEconomy; label: string }[] = [
  { key: 'action', label: 'Action' },
  { key: 'bonusAction', label: 'Bonus' },
  { key: 'reaction', label: 'Reaction' },
  { key: 'movement', label: 'Move' },
  { key: 'objectInteraction', label: 'Object' },
]

export function CombatScreen({ store }: { store: CharacterStore }) {
  const { state } = store
  const [amount, setAmount] = useState(1)
  const [tempAmount, setTempAmount] = useState(5)
  const [lastRoll, setLastRoll] = useState<RollResult | null>(null)
  const [effectName, setEffectName] = useState('')
  const maxHp = effectiveMaxHp(state)
  const hpRatio = maxHp > 0 ? state.currentHp / maxHp : 0
  const bar = hpRatio <= 0.25 ? 'hp-low' : hpRatio <= 0.5 ? 'hp-mid' : 'hp-ok'
  const lightbringer = state.equipment.find((e) => e.id === 'lightbringer')
  const dying = state.currentHp <= 0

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
              <span className="text-2xl text-[#6a563d]">/{maxHp}</span>
            </p>
            <p className="mt-1 text-sm">Temporary HP: {state.tempHp}</p>
            {state.exhaustion >= 4 ? (
              <p className="text-sm text-[#8a2420]">Exhaustion 4: maximum HP is halved ({state.maxHp} → {maxHp}).</p>
            ) : null}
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
        {state.concentration.active ? (
          <p className="mt-2 text-sm">
            Concentrating on {state.concentration.spellName || 'a spell'}. A Constitution save DC{' '}
            {concentrationSaveDc(amount)} is required if this damage is taken (2014: DC 10 or half the damage).
          </p>
        ) : null}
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

      {dying ? (
        <Panel>
          <h2 className="text-2xl">Death saves</h2>
          {state.deathSaves.failures >= 3 ? (
            <p className="text-sm font-semibold text-[#8a2420]">Three failures — Adrik is dead unless something changes this.</p>
          ) : state.deathSaves.stable ? (
            <p className="text-sm font-semibold">Stable at 0 hit points.</p>
          ) : (
            <p className="text-sm">Three successes to stabilize. Three failures and he dies. A natural 1 is two failures; a natural 20 returns 1 HP.</p>
          )}
          <div className="mt-3 grid grid-cols-2 gap-3 text-center">
            <div>
              <p className="text-xs uppercase tracking-wide">Successes</p>
              <p className="text-3xl">{state.deathSaves.successes}/3</p>
              <BigButton tone="ok" onClick={() => store.recordDeathSave({ kind: 'success', rolls: [], result: 10 })}>
                Mark success
              </BigButton>
            </div>
            <div>
              <p className="text-xs uppercase tracking-wide">Failures</p>
              <p className="text-3xl">{state.deathSaves.failures}/3</p>
              <BigButton tone="danger" onClick={() => store.recordDeathSave({ kind: 'failure', rolls: [], result: 5 })}>
                Mark failure
              </BigButton>
            </div>
          </div>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <BigButton
              onClick={() => {
                const { rolls, result } = rollD20('normal')
                const outcome = interpretDeathSave(rolls, result)
                store.recordDeathSave(outcome)
                setLastRoll({
                  expression: 'Death save',
                  mode: 'normal',
                  dice: rolls.map((value) => ({ sides: 20, value })),
                  modifier: 0,
                  total: result,
                  detail: `${outcome.kind.replace('-', ' ')} (${result})`,
                })
              }}
            >
              Roll death save
            </BigButton>
            <BigButton tone="ink" onClick={store.resetDeathSaves}>
              Reset
            </BigButton>
          </div>
        </Panel>
      ) : null}

      <Panel>
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-xl">This turn</h2>
          <BigButton tone="gold" className="w-auto" onClick={store.newTurn}>
            New turn
          </BigButton>
        </div>
        <p className="mt-1 text-sm panel-muted">New turn restores action, bonus action, reaction, movement and object interaction. It does not restore spell slots or class features.</p>
        <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-5">
          {ACTION_KEYS.map((item) => {
            const available = state.actionEconomy[item.key]
            return (
              <button
                key={item.key}
                type="button"
                aria-pressed={!available}
                onClick={() => store.toggleAction(item.key)}
                className={`min-h-14 rounded-xl border px-1 text-sm font-semibold ${
                  available ? 'border-[#a07d2c] bg-[#d4b45a] text-[#24190f]' : 'border-[#8a6a32] bg-[#4a4034] text-[#e6d7b8]'
                }`}
              >
                {item.label}
                <span className="block text-xs font-normal">{available ? 'Ready' : 'Used'}</span>
              </button>
            )
          })}
        </div>
      </Panel>

      <Panel>
        <h2 className="text-xl">Concentration</h2>
        {state.concentration.active ? (
          <>
            <p className="text-lg font-semibold">{state.concentration.spellName || 'Concentrating'}</p>
            {state.concentration.notes ? <p className="text-sm">{state.concentration.notes}</p> : null}
            <p className="mt-1 text-sm panel-muted">Dropping concentration is never automatic. Cast another concentration spell from Spells to be warned first.</p>
            <div className="mt-2">
              <BigButton tone="danger" onClick={store.dropConcentration}>
                Drop concentration
              </BigButton>
            </div>
          </>
        ) : (
          <p className="text-sm panel-muted">Not concentrating.</p>
        )}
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
        <div className="mt-2 flex flex-wrap gap-3 text-sm">
          {SPELL_SLOT_LEVELS.filter((level) => state.spellSlots[level].max > 0).map((level) => (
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

      <Collapsible title="Exhaustion" badge={`${state.exhaustion}/6`}>
        <p className="text-sm">{EXHAUSTION_EFFECTS[state.exhaustion]}</p>
        <p className="text-sm panel-muted">2014 rules. A long rest reduces exhaustion by 1. It is not changed automatically in combat.</p>
        <div className="mt-2 grid grid-cols-7 gap-1">
          {[0, 1, 2, 3, 4, 5, 6].map((level) => (
            <button
              key={level}
              type="button"
              onClick={() => store.setExhaustion(level)}
              className={`min-h-11 rounded-lg border ${
                state.exhaustion === level ? 'bg-[#e07a32]' : 'border-[#c9b17a] bg-[#f7efdc]'
              }`}
            >
              {level}
            </button>
          ))}
        </div>
      </Collapsible>

      <Collapsible title="Temporary effects" badge={String(state.effects.length)}>
        <p className="text-sm panel-muted">Tracked separately from conditions. New turn counts down remaining turns but does not delete the note.</p>
        {state.effects.map((effect) => (
          <div key={effect.id} className="rounded-lg border border-[#c9b17a] p-3">
            <p className="font-semibold">
              {effect.name}
              {effect.expired ? ' · expired' : ''}
              {effect.concentration ? ' · concentration' : ''}
            </p>
            <p className="text-sm">{effect.notes || 'No notes.'}</p>
            <p className="text-sm panel-muted">
              {effect.remainingTurns == null ? 'Until ended' : `${effect.remainingTurns} turns left`}
            </p>
            <div className="mt-2">
              <BigButton tone="danger" onClick={() => store.removeEffect(effect.id)}>
                Remove
              </BigButton>
            </div>
          </div>
        ))}
        <TextInput value={effectName} onChange={setEffectName} placeholder="Effect name" />
        <BigButton
          tone="ink"
          onClick={() => {
            if (!effectName.trim()) return
            store.addEffect({
              id: crypto.randomUUID(),
              name: effectName.trim(),
              notes: '',
              concentration: false,
              remainingTurns: null,
              expired: false,
            })
            setEffectName('')
          }}
        >
          Add effect
        </BigButton>
      </Collapsible>

      <Collapsible title="Dice and checks">
        <DiceRoller store={store} last={lastRoll} onRoll={setLastRoll} />
      </Collapsible>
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
