import { useState } from 'react'
import { BigButton, Modal, Panel, Pip } from '../components/ui.tsx'
import type { CharacterStore } from '../hooks/useCharacter.ts'
import { effectiveSpellSaveDc } from '../logic/calculations.ts'

export function FeaturesScreen({ store }: { store: CharacterStore }) {
  const { state } = store
  const [rest, setRest] = useState<null | 'short' | 'long'>(null)
  const flareLeft = state.wardingFlare.max - state.wardingFlare.used
  const channelLeft = state.channelDivinity.max - state.channelDivinity.used
  const dc = effectiveSpellSaveDc(state)

  return (
    <div className="space-y-4">
      <header>
        <h1 className="text-3xl">Features</h1>
        <p className="text-[var(--muted)]">Cleric 5 · Light Domain · 2014 rules</p>
      </header>

      <Panel>
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="text-2xl">Warding Flare</h2>
            <p className="text-sm font-semibold">Reaction · {flareLeft}/{state.wardingFlare.max} uses left</p>
          </div>
        </div>
        <p className="mt-2 text-sm">
          When attacked by a creature the cleric can see within 30 feet, Adrik can use his reaction to impose disadvantage
          on the attack roll.
        </p>
        <p className="mt-1 text-sm panel-muted">Restores on a long rest. Wisdom modifier uses ({state.wardingFlare.max}).</p>
        <div className="mt-3 flex flex-wrap gap-2">
          {Array.from({ length: state.wardingFlare.max }, (_, i) => (
            <Pip
              key={i}
              filled={i < flareLeft}
              label={i < flareLeft ? 'Expend Warding Flare' : 'Restore Warding Flare'}
              onClick={() => {
                if (i < flareLeft) store.spendFlare()
                else store.restoreFlare()
              }}
            />
          ))}
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <BigButton tone="ember" disabled={flareLeft <= 0} onClick={store.spendFlare}>
            Use reaction
          </BigButton>
          <BigButton tone="ink" disabled={state.wardingFlare.used <= 0} onClick={store.restoreFlare}>
            Restore one
          </BigButton>
        </div>
      </Panel>

      <Panel>
        <h2 className="text-2xl">Channel Divinity</h2>
        <p className="text-sm font-semibold">
          {channelLeft}/{state.channelDivinity.max} use left · restores on a short or long rest
        </p>
        <div className="mt-3 flex gap-2">
          <Pip
            filled={channelLeft > 0}
            label={channelLeft > 0 ? 'Expend Channel Divinity' : 'Restore Channel Divinity'}
            onClick={() => {
              if (channelLeft > 0) store.spendChannel()
              else store.restoreChannel()
            }}
          />
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <BigButton tone="ember" disabled={channelLeft <= 0} onClick={store.spendChannel}>
            Expend Channel Divinity
          </BigButton>
          <BigButton tone="ink" disabled={state.channelDivinity.used <= 0} onClick={store.restoreChannel}>
            Restore
          </BigButton>
        </div>
      </Panel>

      <Panel>
        <h2 className="text-2xl">Radiance of the Dawn</h2>
        <p className="text-sm font-semibold">Channel Divinity option · Action</p>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
          <li>30 ft radius</li>
          <li>Constitution saving throw, DC {dc}</li>
          <li>2d10 + {state.identity.level} radiant damage (level)</li>
          <li>Half damage on a successful save</li>
          <li>Magical darkness is dispelled as described by the feature</li>
        </ul>
        <p className="mt-2 text-sm panel-muted">
          Opening this panel does not spend Channel Divinity. Spend it with the control above when you use the feature.
        </p>
        <BigButton
          tone="ember"
          disabled={channelLeft <= 0}
          onClick={store.spendChannel}
        >
          I used Radiance of the Dawn (spend Channel Divinity)
        </BigButton>
      </Panel>

      <Panel>
        <h2 className="text-2xl">Destroy Undead</h2>
        <p className="text-sm">
          At Cleric level 5, undead of CR 1/2 or lower that fail the Turn Undead saving throw are destroyed.
        </p>
      </Panel>

      <Panel>
        <h2 className="text-2xl">Rest</h2>
        <p className="text-sm panel-muted">Rests do not change prepared spells, equipment, or notes.</p>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <BigButton tone="gold" onClick={() => setRest('short')}>
            Short rest
          </BigButton>
          <BigButton tone="ember" onClick={() => setRest('long')}>
            Long rest
          </BigButton>
        </div>
        <div className="mt-4">
          <p className="text-sm font-semibold">
            Hit Dice {state.hitDice.max - state.hitDice.used}/{state.hitDice.max} d{state.hitDice.die} remaining
          </p>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <BigButton tone="ink" onClick={store.spendHitDie}>
              Spend a Hit Die
            </BigButton>
            <BigButton tone="ink" onClick={store.restoreHitDie}>
              Restore a Hit Die
            </BigButton>
          </div>
          <p className="mt-2 text-sm panel-muted">Update current HP on the Combat screen after rolling.</p>
        </div>
      </Panel>

      {rest === 'short' ? (
        <Modal title="Short rest" onClose={() => setRest(null)}>
          <ul className="mb-4 list-disc space-y-1 pl-5 text-sm">
            <li>Restore Channel Divinity</li>
            <li>Do not restore spell slots</li>
            <li>Do not restore Warding Flare</li>
            <li>Hit Dice and HP stay as you left them unless you change them yourself</li>
          </ul>
          <BigButton
            onClick={() => {
              store.shortRest()
              setRest(null)
            }}
          >
            Take a short rest
          </BigButton>
        </Modal>
      ) : null}

      {rest === 'long' ? (
        <Modal title="Long rest" onClose={() => setRest(null)}>
          <ul className="mb-4 list-disc space-y-1 pl-5 text-sm">
            <li>Restore all spell slots</li>
            <li>Restore Warding Flare</li>
            <li>Restore Channel Divinity</li>
            <li>Temporary HP becomes 0</li>
            <li>Current HP becomes maximum HP</li>
            <li>Regain half of total Hit Dice (minimum 1)</li>
            <li>Prepared spells, equipment and notes stay as they are</li>
          </ul>
          <div className="grid gap-2">
            <BigButton
              onClick={() => {
                store.longRest(true)
                setRest(null)
              }}
            >
              Long rest and full HP
            </BigButton>
            <BigButton
              tone="ink"
              onClick={() => {
                store.longRest(false)
                setRest(null)
              }}
            >
              Long rest, keep current HP
            </BigButton>
          </div>
        </Modal>
      ) : null}
    </div>
  )
}
