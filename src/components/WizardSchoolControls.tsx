import { useState } from 'react'
import { resolveSpell } from '../data/spellLibrary.ts'
import { PHB_DAMAGE_TYPES } from '../logic/classEngine/production/phbChoices2014.ts'
import {
  arcaneWardMaximum,
  overchannelNecroticDice,
  portentRollCount,
  wizardInscriptionCost,
} from '../logic/classEngine/wizardCasting.ts'
import type { CharacterStore } from '../hooks/useCharacter.ts'
import { SPELL_SLOT_LEVELS, type SpellSlotLevel } from '../types.ts'
import { BigButton, Panel, TextInput } from './ui.tsx'

export function WizardSchoolControls({ store }: { store: CharacterStore }) {
  const { state } = store
  const subclassId = state.classes[0]?.subclassId
  const level = state.identity.level
  if (state.classes[0]?.classId !== 'wizard') return null

  return (
    <>
      {subclassId === 'wizard-divination' && level >= 2 ? <PortentPanel store={store} /> : null}
      {subclassId === 'wizard-divination' && level >= 6 ? <ExpertDivinationPanel store={store} /> : null}
      {subclassId === 'wizard-abjuration' && level >= 2 ? <ArcaneWardPanel store={store} /> : null}
      {subclassId === 'wizard-transmutation' && level >= 6 ? <TransmuterStoneNotice store={store} /> : null}
      {subclassId === 'wizard-evocation' && level >= 14 ? <OverchannelPanel store={store} /> : null}
    </>
  )
}

export function FiendishResilienceControl({ store }: { store: CharacterStore }) {
  const { state } = store
  if (state.classes[0]?.subclassId !== 'warlock-fiend' || state.identity.level < 10) return null
  return (
    <Panel>
      <h2 className="text-2xl">Fiendish Resilience</h2>
      <p className="mt-2 text-sm">
        After a short or long rest, choose one damage type. You have resistance to it until you choose a different type
        after another rest. Magical or silver weapons do not bypass this.
      </p>
      {state.fiendishResilienceType ? (
        <p className="mt-2 text-sm">Current resistance: {state.fiendishResilienceType}.</p>
      ) : (
        <p className="mt-2 text-sm panel-muted">No type chosen yet.</p>
      )}
      {state.fiendishResilienceOpen === true ? (
        <div className="mt-3 flex flex-wrap gap-2">
          {PHB_DAMAGE_TYPES.map((row) => (
            <BigButton
              key={row.id}
              tone={state.fiendishResilienceType === row.id ? 'gold' : 'ink'}
              onClick={() => store.chooseFiendishResilience(row.id)}
            >
              {row.name}
            </BigButton>
          ))}
        </div>
      ) : (
        <p className="mt-2 text-sm panel-muted">Finish a short or long rest to choose a new type.</p>
      )}
    </Panel>
  )
}

function TransmuterStoneNotice({ store }: { store: CharacterStore }) {
  if (store.state.transmuterStoneChangeOpen !== true) {
    return (
      <Panel>
        <h2 className="text-2xl">Transmuter’s Stone</h2>
        <p className="mt-2 text-sm">
          You can change the stone’s benefit after you cast a transmutation spell of 1st level or higher, provided the
          stone is on your person. A rest alone does not open that opportunity. Cast such a spell from the Spells tab,
          then choose a new benefit on Features.
        </p>
      </Panel>
    )
  }
  return (
    <Panel>
      <h2 className="text-2xl">Transmuter’s Stone</h2>
      <p className="mt-2 text-sm">
        You may change the stone’s benefit now. Pick a new option in the Transmuter’s Stone choice below. The previous
        benefit is replaced.
      </p>
    </Panel>
  )
}

function PortentPanel({ store }: { store: CharacterStore }) {
  const needed = portentRollCount(store.state.identity.level)
  const [draft, setDraft] = useState(() => Array.from({ length: needed }, () => 10))
  const rolls = store.state.portentRolls ?? []
  const open = store.state.portentRollsOpen === true
  return (
    <Panel>
      <h2 className="text-2xl">Portent</h2>
      <p className="mt-2 text-sm">
        After a long rest, roll {needed} d20s and record them. Replace any attack, save, or check you can see with one
        of those rolls, then spend it here. Spending the last roll does not open a new recording window.
      </p>
      {rolls.length ? (
        <div className="mt-3 flex flex-wrap gap-2">
          {rolls.map((roll, index) => (
            <BigButton key={`${roll}-${index}`} tone="ember" onClick={() => store.spendPortentRoll(roll)}>
              Spend {roll}
            </BigButton>
          ))}
        </div>
      ) : (
        <p className="mt-2 text-sm panel-muted">
          {open ? 'No Portent numbers held yet.' : 'No Portent numbers held. Finish a long rest to roll a new set.'}
        </p>
      )}
      {open ? (
        <div className="mt-3 space-y-2">
          <p className="text-sm">Record the {needed} d20 results from this long rest.</p>
          <div className="grid grid-cols-3 gap-2">
            {draft.map((value, index) => (
              <TextInput
                key={index}
                type="number"
                value={value}
                onChange={(next) =>
                  setDraft((current) => current.map((item, i) => (i === index ? Number(next) || 1 : item)))
                }
              />
            ))}
          </div>
          <BigButton
            tone="gold"
            onClick={() => {
              const result = store.recordPortentRolls(draft.slice(0, needed))
              if (!result.ok) return
            }}
          >
            Record Portent rolls
          </BigButton>
        </div>
      ) : null}
    </Panel>
  )
}

function ExpertDivinationPanel({ store }: { store: CharacterStore }) {
  const pending = store.state.expertDivinationPending
  const pendingSpell = pending ? resolveSpell(store.state, pending.spellId) : null
  const recoverChoices = SPELL_SLOT_LEVELS.filter(
    (level) => level <= 5 && pending != null && level < pending.slotLevel,
  )
  const [recover, setRecover] = useState<SpellSlotLevel>(1)
  const [message, setMessage] = useState<string | null>(null)
  const selectedRecover = recoverChoices.includes(recover) ? recover : (recoverChoices[0] ?? 1)
  return (
    <Panel>
      <h2 className="text-2xl">Expert Divination</h2>
      <p className="mt-2 text-sm">
        After you cast a 2nd-level or higher divination spell using a slot, recover one expended slot of a lower level
        (maximum 5th). The recovery is tied to that cast.
      </p>
      {pending && pendingSpell ? (
        <p className="mt-2 text-sm">
          Trigger: {pendingSpell.name} with a {pending.slotLevel}
          {ordinal(pending.slotLevel)}-level slot.
        </p>
      ) : (
        <p className="mt-2 text-sm panel-muted">
          Cast a 2nd-level or higher divination spell with a slot from the Spells tab first.
        </p>
      )}
      {message ? <p className="mt-2 text-sm">{message}</p> : null}
      {pending ? (
        <div className="mt-3 space-y-2">
          <label className="text-sm">
            Slot to recover
            <select
              className="mt-1 min-h-12 w-full rounded-lg border border-[#c9b17a] bg-[#f7efdc]"
              value={selectedRecover}
              onChange={(e) => setRecover(Number(e.target.value) as SpellSlotLevel)}
            >
              {recoverChoices.map((level) => (
                <option key={level} value={level}>
                  {level}
                </option>
              ))}
            </select>
          </label>
          <BigButton
            tone="gold"
            onClick={() => {
              const result = store.applyExpertDivination(selectedRecover)
              setMessage(result.ok ? 'Lower-level slot recovered.' : result.errors[0] ?? 'Could not recover a slot.')
            }}
          >
            Recover the lower slot
          </BigButton>
        </div>
      ) : null}
    </Panel>
  )
}

function ordinal(level: number): string {
  if (level === 1) return 'st'
  if (level === 2) return 'nd'
  if (level === 3) return 'rd'
  return 'th'
}

function ArcaneWardPanel({ store }: { store: CharacterStore }) {
  const max = arcaneWardMaximum(store.state)
  const current = store.state.arcaneWardHp
  const [damage, setDamage] = useState(5)
  const [leftover, setLeftover] = useState<number | null>(null)
  return (
    <Panel>
      <h2 className="text-2xl">Arcane Ward</h2>
      <p className="mt-2 text-sm">
        Casting an abjuration spell of 1st level or higher creates the ward at {max} hit points, or restores twice the
        spell’s level if the ward already exists. Damage hits the ward first.
      </p>
      <p className="mt-2 text-sm">
        {current == null ? 'The ward has not been created this rest.' : `Ward HP ${current} / ${max}.`}
      </p>
      <label className="mt-3 block text-sm">
        Damage the ward absorbs
        <TextInput type="number" value={damage} onChange={(value) => setDamage(Number(value) || 0)} />
      </label>
      <div className="mt-2">
        <BigButton
          tone="ember"
          onClick={() => {
            const result = store.absorbArcaneWardDamage(damage)
            if (result.ok) setLeftover(result.leftover)
          }}
        >
          Apply damage to the ward
        </BigButton>
      </div>
      {leftover != null ? <p className="mt-2 text-sm">Leftover damage to you: {leftover}.</p> : null}
    </Panel>
  )
}

function OverchannelPanel({ store }: { store: CharacterStore }) {
  const uses = store.state.overchannelUsesSinceLongRest ?? 0
  const [level, setLevel] = useState<SpellSlotLevel>(1)
  const nextDice = overchannelNecroticDice(uses + 1, level)
  return (
    <Panel>
      <h2 className="text-2xl">Overchannel</h2>
      <p className="mt-2 text-sm">
        When you cast a wizard spell of 1st through 5th level that deals damage, you can deal maximum damage. The first
        use after a long rest has no necrotic cost. Each later use deals {uses + 1}d12 necrotic damage per spell level
        after this one is recorded, which you cannot reduce. Uses this rest: {uses}.
      </p>
      <p className="mt-2 text-sm">
        Next use at {level}
        {level === 1 ? 'st' : level === 2 ? 'nd' : level === 3 ? 'rd' : 'th'}:{' '}
        {nextDice === 0 ? 'no necrotic damage' : `${nextDice}d12 necrotic damage to you`}.
      </p>
      <label className="mt-3 block text-sm">
        Spell level
        <select
          className="mt-1 min-h-12 w-full rounded-lg border border-[#c9b17a] bg-[#f7efdc]"
          value={level}
          onChange={(e) => setLevel(Number(e.target.value) as SpellSlotLevel)}
        >
          {([1, 2, 3, 4, 5] as const).map((row) => (
            <option key={row} value={row}>
              {row}
            </option>
          ))}
        </select>
      </label>
      <div className="mt-3">
        <BigButton tone="ember" onClick={() => store.applyOverchannel(level)}>
          I overchanneled this spell
        </BigButton>
      </div>
    </Panel>
  )
}

export function inscriptionHint(store: CharacterStore, spellId: string): string {
  const cost = wizardInscriptionCost(store.state, spellId)
  if (!cost) return 'Inscribe this found spell into the book.'
  return cost.savant
    ? `${cost.school} Savant: ${cost.hours} hour${cost.hours === 1 ? '' : 's'} and ${cost.gp} gp (halved). Confirm at the table.`
    : `Copying costs ${cost.hours} hours and ${cost.gp} gp. Confirm at the table.`
}
