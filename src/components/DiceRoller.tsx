import { useState } from 'react'
import { useDiceSession } from './useDiceSession.ts'
import type { CharacterStore } from '../hooks/useCharacter.ts'
import { isSpellcaster } from '../logic/identity.ts'
import {
  effectiveAbilityMod,
  effectiveSpellAttack,
  formatMod,
  lightbringerAttackBonus,
  skillBonus,
} from '../logic/calculations.ts'
import { characterSavingThrowBonus } from '../logic/classAutomation.ts'
import {
  DiceError,
  SUPPORTED_DICE,
  rollFormula,
  parseAttackBonus,
  rollFromFaces,
  rollWithBonus,
  type DiceMode,
  type RollResult,
} from '../logic/dice.ts'
import type { RollRequest } from '../logic/rollRequest.ts'
import { ABILITIES, ABILITY_LABELS, SKILLS } from '../types.ts'
import { BigButton } from './ui.tsx'

export function DiceRoller({
  store,
  request,
  history,
  onResult,
  onCancelRequest,
}: {
  store: CharacterStore | null
  request: RollRequest | null
  history: RollResult[]
  onResult: (result: RollResult) => void
  onCancelRequest: () => void
}) {
  const session = useDiceSession()
  const [mode, setMode] = useState<DiceMode>(request?.mode ?? 'normal')
  const [sides, setSides] = useState(request?.sides ?? 20)
  const [count, setCount] = useState(request?.count ?? 1)
  const [modifier, setModifier] = useState(request?.modifier ?? 0)
  const [faces, setFaces] = useState('')
  const [error, setError] = useState<string | null>(null)
  const last = history[0] ?? null

  function publish(result: RollResult) {
    setError(null)
    onResult(result)
  }

  function rollCustom() {
    try {
      if (sides === 20 && count === 1) {
        publish(rollWithBonus(modifier, mode, undefined, request?.label ?? 'd20'))
        return
      }
      publish(rollFormula(count, sides, modifier))
    } catch (caught) {
      setError(caught instanceof DiceError ? caught.message : 'Could not roll.')
    }
  }

  function enterPhysical() {
    try {
      const parsed = faces
        .split(/[,\s]+/)
        .map((part) => part.trim())
        .filter(Boolean)
        .map((part) => Number(part))
      publish(rollFromFaces(count, sides, modifier, parsed, sides === 20 && count === 1 ? mode : 'normal', request?.label))
    } catch (caught) {
      setError(caught instanceof DiceError ? caught.message : 'Could not read those dice.')
    }
  }

  const state = store?.hasActive ? store.state : null
  const ruleset = store?.ruleset

  return (
    <div>
      <p className="text-xs font-semibold uppercase tracking-wide text-[#6a563d]">
        {request ? 'Requested roll' : 'General dice'}
      </p>
      {request ? (
        <div className="mt-2 rounded-lg border border-[#a07d2c] p-3">
          <p className="font-semibold">{request.label}</p>
          <p className="text-sm panel-muted">
            {request.category} · {request.count}d{request.sides}
            {request.modifier ? ` ${request.modifier > 0 ? '+' : ''}${request.modifier}` : ''}
            {request.mode === 'normal' ? '' : ` · ${request.mode}`}
          </p>
          {request.context ? <p className="mt-1 text-sm">{request.context}</p> : null}
          <p className="mt-1 text-sm panel-muted">Inspect this roll, then roll or enter the physical dice. Nothing is applied until you roll.</p>
        </div>
      ) : (
        <p className="mt-2 text-sm panel-muted">No action has requested a roll. This is the general-purpose roller.</p>
      )}

      <div className="mt-2 grid grid-cols-3 gap-2">
        {(['normal', 'advantage', 'disadvantage'] as const).map((item) => (
          <button
            key={item}
            type="button"
            onClick={() => setMode(item)}
            className={`min-h-11 whitespace-nowrap rounded-xl border px-1 text-xs ${
              mode === item ? 'border-[#8a3b12] bg-[#e07a32] text-[#1a120c]' : 'border-[#c9b17a] bg-[#f7efdc]'
            }`}
          >
            {item === 'normal' ? 'Normal' : item === 'advantage' ? 'Advantage' : 'Disadvantage'}
          </button>
        ))}
      </div>
      <div className="mt-2 flex flex-wrap gap-2">
        {SUPPORTED_DICE.map((die) => (
          <button
            key={die}
            type="button"
            onClick={() => setSides(die)}
            className={`min-h-11 min-w-11 rounded-xl border ${
              sides === die ? 'bg-[#d4b45a]' : 'border-[#c9b17a] bg-[#f7efdc]'
            }`}
          >
            d{die}
          </button>
        ))}
      </div>
      <div className="mt-2 grid grid-cols-2 gap-2 text-sm">
        <label>
          Dice
          <input
            type="number"
            className="mt-1 min-h-12 w-full rounded-lg border border-[#c9b17a] bg-[#f7efdc] px-3"
            value={count}
            onChange={(e) => setCount(Number(e.target.value) || 0)}
          />
        </label>
        <label>
          Modifier
          <input
            type="number"
            className="mt-1 min-h-12 w-full rounded-lg border border-[#c9b17a] bg-[#f7efdc] px-3"
            value={modifier}
            onChange={(e) => setModifier(Number(e.target.value) || 0)}
          />
        </label>
      </div>
      <div className="mt-2">
        <BigButton onClick={rollCustom}>
          Roll {count}d{sides}
        </BigButton>
      </div>
      <label className="mt-3 block text-sm">
        Physical dice results
        <input
          className="mt-1 min-h-12 w-full rounded-lg border border-[#c9b17a] bg-[#f7efdc] px-3"
          value={faces}
          onChange={(e) => setFaces(e.target.value)}
          placeholder={mode === 'normal' ? 'Example: 4 6' : 'Example: 8 15'}
        />
      </label>
      <div className="mt-2">
        <BigButton tone="ink" onClick={enterPhysical}>
          Use physical result
        </BigButton>
      </div>
      {request ? (
        <div className="mt-2">
          <BigButton tone="ink" onClick={onCancelRequest}>
            Cancel requested roll
          </BigButton>
        </div>
      ) : null}
      {error ? <p className="mt-2 text-sm text-[#8a2420]">{error}</p> : null}
      {last ? (
        <p className="mt-3 font-[Palatino,Georgia,serif] text-3xl">
          {last.total}
          <span className="block text-sm font-sans font-normal panel-muted">{last.detail}</span>
        </p>
      ) : (
        <p className="mt-3 text-sm panel-muted">No roll yet this session.</p>
      )}
      {history.length > 1 ? (
        <ul className="mt-2 space-y-1 text-sm panel-muted">
          {history.slice(1, 6).map((row, index) => (
            <li key={`${row.detail}-${index}`}>
              {row.expression}: {row.total}
            </li>
          ))}
        </ul>
      ) : null}

      {state && ruleset && !request ? (
        <>
          <h3 className="mt-4 text-lg">Ability checks</h3>
          <div className="mt-2 grid grid-cols-2 gap-2">
            {ABILITIES.map((ability) => {
              const bonus = effectiveAbilityMod(state, ability)
              return (
                <BigButton
                  key={ability}
                  tone="ink"
                  onClick={() =>
                    session.requestRoll({
                      requesterId: `roller-ability-${ability}`,
                      category: 'ability-check',
                      count: 1,
                      sides: 20,
                      modifier: bonus,
                      label: `${ABILITY_LABELS[ability]} check`,
                    })
                  }
                >
                  {ABILITY_LABELS[ability]} {formatMod(bonus)}
                </BigButton>
              )
            })}
          </div>
          <h3 className="mt-4 text-lg">Saving throws</h3>
          <div className="mt-2 grid grid-cols-2 gap-2">
            {ABILITIES.map((ability) => {
              const bonus = characterSavingThrowBonus(state, ruleset, ability)
              return (
                <BigButton
                  key={ability}
                  tone="ink"
                  onClick={() =>
                    session.requestRoll({
                      requesterId: `roller-save-${ability}`,
                      category: 'saving-throw',
                      count: 1,
                      sides: 20,
                      modifier: bonus,
                      label: `${ABILITY_LABELS[ability]} save`,
                    })
                  }
                >
                  {ABILITY_LABELS[ability]} {formatMod(bonus)}
                </BigButton>
              )
            })}
          </div>
          <h3 className="mt-4 text-lg">Attacks</h3>
          <div className="mt-2 grid gap-2">
            {state.equipment.some((item) => item.id === 'lightbringer') ? (
              <BigButton
                tone="ember"
                onClick={() =>
                  session.requestRoll({
                    requesterId: 'roller-lightbringer',
                    category: 'attack',
                    count: 1,
                    sides: 20,
                    modifier: lightbringerAttackBonus(state),
                    label: 'Lightbringer',
                    context: 'This rolls the attack. It does not decide a hit or roll damage.',
                  })
                }
              >
                Lightbringer {formatMod(lightbringerAttackBonus(state))}
              </BigButton>
            ) : null}
            {isSpellcaster(state, ruleset) ? (
              <BigButton
                tone="ink"
                onClick={() =>
                  session.requestRoll({
                    requesterId: 'roller-spell-attack',
                    category: 'attack',
                    count: 1,
                    sides: 20,
                    modifier: effectiveSpellAttack(state, ruleset),
                    label: 'Spell attack',
                    context: 'This rolls the spell attack. It does not decide a hit or roll damage.',
                  })
                }
              >
                Spell attack {formatMod(effectiveSpellAttack(state, ruleset))}
              </BigButton>
            ) : null}
            {state.extraWeapons.map((weapon) => {
              const bonus = parseAttackBonus(weapon.attackBonus)
              if (bonus == null) {
                return (
                  <p key={weapon.id} className="text-sm">
                    {weapon.name} attack bonus “{weapon.attackBonus}” is not a number, so it is not rolled here.
                  </p>
                )
              }
              return (
                <BigButton
                  key={weapon.id}
                  tone="ink"
                  onClick={() =>
                    session.requestRoll({
                      requesterId: `roller-weapon-${weapon.id}`,
                      category: 'attack',
                      count: 1,
                      sides: 20,
                      modifier: bonus,
                      label: weapon.name,
                      context: 'This rolls the attack. It does not decide a hit or roll damage.',
                    })
                  }
                >
                  {weapon.name} {formatMod(bonus)}
                </BigButton>
              )
            })}
          </div>
          <details className="mt-3">
            <summary className="min-h-11 cursor-pointer text-sm font-semibold">Skill checks</summary>
            <div className="mt-2 grid grid-cols-1 gap-2">
              {SKILLS.map((skill) => {
                const bonus = skillBonus(state, skill.id)
                return (
                  <BigButton
                    key={skill.id}
                    tone="ink"
                    onClick={() =>
                      session.requestRoll({
                        requesterId: `roller-skill-${skill.id}`,
                        category: 'skill-check',
                        count: 1,
                        sides: 20,
                        modifier: bonus,
                        label: `${skill.name} check`,
                      })
                    }
                  >
                    {skill.name} {formatMod(bonus)}
                  </BigButton>
                )
              })}
            </div>
          </details>
        </>
      ) : request ? null : (
        <p className="mt-4 text-sm panel-muted">Open a character to use ability, save, skill, and attack shortcuts.</p>
      )}
    </div>
  )
}

export function DiceOverlay({ store }: { store: CharacterStore | null }) {
  const session = useDiceSession()
  if (!session.open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 p-3 sm:items-center">
      <div role="dialog" aria-modal="true" aria-labelledby="dice-title" className="panel max-h-[88vh] w-full max-w-lg overflow-y-auto p-4">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 id="dice-title" className="text-xl">
            Dice
          </h2>
          <button
            type="button"
            onClick={session.closeRoller}
            className="min-h-11 rounded-xl border border-[rgba(212,180,90,0.35)] bg-[#2a231c] px-4 text-sm font-semibold text-[#f3ead6]"
          >
            Close
          </button>
        </div>
        {session.pending.length > 1 ? (
          <div className="mb-3 grid gap-2">
            <p className="text-sm">More than one roll is waiting. Choose which request to inspect.</p>
            {session.pending.map((row) => (
              <BigButton
                key={row.id}
                tone={session.active?.id === row.id ? 'gold' : 'ink'}
                onClick={() => session.chooseRequest(row.id)}
              >
                {row.label}
              </BigButton>
            ))}
          </div>
        ) : null}
        <DiceRoller
          key={session.active?.id ?? 'general'}
          store={store}
          request={session.active}
          history={session.history}
          onResult={session.finishActive}
          onCancelRequest={session.cancelActive}
        />
      </div>
    </div>
  )
}
