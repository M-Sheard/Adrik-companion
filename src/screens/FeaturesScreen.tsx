import { useState } from 'react'
import { BigButton, Modal, Panel, Pip, TextInput } from '../components/ui.tsx'
import type { CharacterStore } from '../hooks/useCharacter.ts'
import { effectiveAbilityMod, formatMod } from '../logic/calculations.ts'
import {
  engineChoices,
  engineFeatures,
  listCharacterResources,
  resolveClassAutomation,
  spellPreparationAvailability,
  type ClassResourceView,
} from '../logic/classAutomation.ts'
import {
  destroyUndeadCrAt,
  sneakAttackDiceAt,
  SUBCLASS_CHOICE_ID,
  superiorityDieAt,
  type ChoiceStatus,
} from '../logic/classEngine/index.ts'
import { rollFormula } from '../logic/dice.ts'
import { hitDieHealing } from '../logic/resources.ts'

function nextChoiceSelection(choice: ChoiceStatus, optionId: string): string[] | null {
  if (choice.selected.includes(optionId)) {
    return choice.selected.filter((id) => id !== optionId)
  }
  if (choice.pick === 1) return [optionId]
  if (choice.selected.length >= choice.pick) return null
  return [...choice.selected, optionId]
}

function rechargeLabel(resource: ClassResourceView): string {
  const short = resource.recharge.short
  const long = resource.recharge.long
  if (short === 'all' && long === 'all') return 'Restores on a short or long rest'
  if (short === 'none' && long === 'all') return 'Restores on a long rest'
  if (short === 'all') return 'Restores on a short rest'
  if (long === 'all') return 'Restores on a long rest'
  if (short === 'one') return 'Regains one use on a short rest'
  return 'Does not restore automatically'
}

export function FeaturesScreen({ store }: { store: CharacterStore }) {
  const { state, ruleset, rulesetLabel, rulesetLimitation } = store
  const [rest, setRest] = useState<null | 'short' | 'long'>(null)
  const [endConcentration, setEndConcentration] = useState(false)
  const [hitDieRoll, setHitDieRoll] = useState(5)
  const [lastHitDie, setLastHitDie] = useState<string | null>(null)
  const [choiceMessage, setChoiceMessage] = useState<string | null>(null)
  const conMod = effectiveAbilityMod(state, 'con')
  const diceLeft = state.hitDice.max - state.hitDice.used
  const automation = resolveClassAutomation(state, ruleset)
  const resources = listCharacterResources(state, ruleset)
  const features = engineFeatures(state, ruleset)
  const choices = engineChoices(state, ruleset)
  const radiance = features.find((feature) => feature.id === 'cleric-light-radiance')
  const destroyUndead = features.find((feature) => feature.id.startsWith('cleric-destroy-undead'))
  const destroyCr = destroyUndeadCrAt(state.identity.level)
  const sneakAttack = features.find((feature) => feature.id === 'rogue-sneak-attack')
  const sneakDice = sneakAttack ? sneakAttackDiceAt(state.identity.level) : null
  const combatSuperiority = features.find((feature) => feature.id === 'fighter-bm-combat-superiority')
  const superiorityDie = combatSuperiority ? superiorityDieAt(state.identity.level) : null
  const channel = resources.find((row) => row.name === 'Channel Divinity')
  const timedPreparation = spellPreparationAvailability(state, ruleset) !== 'unrestricted'

  return (
    <div className="space-y-4">
      <header>
        <h1 className="text-3xl">Features</h1>
        <p className="text-[var(--muted)]">
          {state.identity.className || 'Class'} {state.identity.level}
          {state.identity.subclass ? ` · ${state.identity.subclass}` : ''} · {rulesetLabel}
        </p>
      </header>

      {rulesetLimitation ? (
        <Panel>
          <p className="text-sm">{rulesetLimitation}</p>
        </Panel>
      ) : null}

      {resources.map((resource) => (
        <Panel key={resource.id}>
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-2xl">{resource.name}</h2>
              <p className="text-sm font-semibold">
                {resource.remaining}/{resource.max} uses left
              </p>
            </div>
          </div>
          <p className="mt-1 text-sm panel-muted">{rechargeLabel(resource)}.</p>
          {features.find((feature) => feature.name === resource.name)?.description ? (
            <p className="mt-2 text-sm">{features.find((feature) => feature.name === resource.name)?.description}</p>
          ) : null}
          <div className="mt-3 flex flex-wrap gap-2">
            {Array.from({ length: resource.max }, (_, i) => (
              <Pip
                key={i}
                filled={i < resource.remaining}
                label={i < resource.remaining ? `Expend ${resource.name}` : `Restore ${resource.name}`}
                onClick={() => {
                  if (i < resource.remaining) store.spendClassResource(resource.id)
                  else store.restoreClassResource(resource.id)
                }}
              />
            ))}
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <BigButton
              tone="ember"
              disabled={resource.remaining <= 0}
              onClick={() => store.spendClassResource(resource.id)}
            >
              Use
            </BigButton>
            <BigButton
              tone="ink"
              disabled={resource.used <= 0}
              onClick={() => store.restoreClassResource(resource.id)}
            >
              Restore one
            </BigButton>
          </div>
        </Panel>
      ))}

      {radiance ? (
        <Panel>
          <h2 className="text-2xl">{radiance.name}</h2>
          <p className="mt-2 text-sm">{radiance.description}</p>
          <p className="mt-2 text-sm panel-muted">
            Opening this panel does not spend Channel Divinity. Spend it with the control above when you use the feature.
          </p>
          {channel ? (
            <BigButton
              tone="ember"
              disabled={channel.remaining <= 0}
              onClick={() => store.spendClassResource(channel.id)}
            >
              I used Radiance of the Dawn (spend Channel Divinity)
            </BigButton>
          ) : null}
        </Panel>
      ) : null}

      {destroyUndead && destroyCr ? (
        <Panel>
          <h2 className="text-2xl">{destroyUndead.name}</h2>
          <p className="text-sm">{destroyUndead.description}</p>
          <p className="mt-2 text-sm">
            At Cleric level {state.identity.level}, undead of CR {destroyCr} or lower that fail the Turn Undead saving
            throw are destroyed.
          </p>
        </Panel>
      ) : null}

      {sneakAttack && sneakDice ? (
        <Panel>
          <h2 className="text-2xl">{sneakAttack.name}</h2>
          <p className="text-sm">{sneakAttack.description}</p>
          <p className="mt-2 text-sm">
            At Rogue level {state.identity.level}, Sneak Attack is {sneakDice}. Roll this when the table conditions are met.
          </p>
        </Panel>
      ) : null}

      {combatSuperiority && superiorityDie ? (
        <Panel>
          <h2 className="text-2xl">{combatSuperiority.name}</h2>
          <p className="text-sm">{combatSuperiority.description}</p>
          <p className="mt-2 text-sm">
            At Fighter level {state.identity.level}, each superiority die is a {superiorityDie}. The save DC is 8 +
            proficiency + your Strength or Dexterity modifier (your choice).
          </p>
        </Panel>
      ) : null}

      {features.length ? (
        <Panel>
          <h2 className="text-2xl">Class features</h2>
          <p className="text-sm panel-muted">Unlocked features from the class engine. Descriptions are not calculated effects.</p>
          <ul className="mt-3 space-y-3">
            {features
              .filter((feature) => {
                if (radiance && feature.id === radiance.id) return false
                if (destroyUndead && feature.id === destroyUndead.id) return false
                if (sneakAttack && feature.id === sneakAttack.id) return false
                if (combatSuperiority && feature.id === combatSuperiority.id) return false
                if (resources.some((row) => row.name === feature.name)) return false
                return true
              })
              .map((feature) => (
              <li key={feature.id}>
                <p className="font-semibold">
                  {feature.name}
                  <span className="ml-2 text-sm font-normal panel-muted">
                    Level {feature.level}
                    {feature.source === 'subclass' ? ' · Subclass' : ''}
                  </span>
                </p>
                {feature.description ? <p className="mt-1 text-sm">{feature.description}</p> : null}
              </li>
            ))}
          </ul>
        </Panel>
      ) : null}

      {choices.length ? (
        <Panel>
          <h2 className="text-2xl">Choices</h2>
          {choiceMessage ? (
            <p className="mb-2 rounded-lg border border-[#c44532] p-2 text-sm">{choiceMessage}</p>
          ) : null}
          <ul className="space-y-3 text-sm">
            {choices.map((choice) => (
              <li key={`${choice.featureId}:${choice.choiceId}`}>
                <p className="font-semibold">{choice.prompt}</p>
                <p className="panel-muted">
                  {choice.kind === 'completed'
                    ? 'Complete'
                    : choice.kind === 'required-pending'
                      ? 'Required — not yet chosen'
                      : choice.kind === 'invalid'
                        ? 'Invalid selection'
                        : 'Optional'}
                  {choice.selected.length
                    ? ` · selected: ${choice.selected.join(', ')}`
                    : ''}
                </p>
                {choice.choiceId === SUBCLASS_CHOICE_ID ? (
                  choice.kind !== 'completed' ? (
                    <div className="mt-2 grid gap-2">
                      {choice.options.map((option) => (
                        <BigButton
                          key={option.id}
                          tone={option.id === choice.selected[0] ? 'gold' : 'ink'}
                          onClick={() => {
                            const result = store.selectSubclass(option.id)
                            setChoiceMessage(result.ok ? null : result.errors[0] ?? 'Could not select that subclass.')
                          }}
                        >
                          {option.name}
                          {option.description ? ` — ${option.description}` : ''}
                        </BigButton>
                      ))}
                    </div>
                  ) : null
                ) : (
                  <div className="mt-2 grid gap-2">
                    <p className="panel-muted">
                      {choice.selected.length}/{choice.pick} selected
                      {choice.eligibleOptionIds.length === 0
                        ? ' · no eligible options yet (tick required proficiencies on the Character tab)'
                        : ''}
                    </p>
                    {choice.options.map((option) => {
                      const selected = choice.selected.includes(option.id)
                      const eligible = choice.eligibleOptionIds.includes(option.id)
                      return (
                        <div key={option.id}>
                          <BigButton
                            tone={selected ? 'gold' : 'ink'}
                            disabled={!selected && !eligible}
                            onClick={() => {
                              const next = nextChoiceSelection(choice, option.id)
                              if (!next) {
                                setChoiceMessage(`Deselect one option before choosing another (${choice.pick} allowed).`)
                                return
                              }
                              const result = store.selectFeatureChoice(choice.featureId, next)
                              setChoiceMessage(result.ok ? null : result.errors[0] ?? 'Could not save that choice.')
                            }}
                          >
                            {option.name}
                            {selected ? ' · selected' : ''}
                            {!eligible && !selected ? ' · not eligible' : ''}
                          </BigButton>
                          {option.description ? <p className="mt-1 text-xs panel-muted">{option.description}</p> : null}
                        </div>
                      )
                    })}
                  </div>
                )}
              </li>
            ))}
          </ul>
        </Panel>
      ) : null}

      {automation.kind === 'none' ? (
        <Panel>
          <p className="text-sm">
            This class is not automated. Track features on the Character tab. Custom resources added there still restore
            on rest.
          </p>
        </Panel>
      ) : null}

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
            Hit Dice {diceLeft}/{state.hitDice.max} d{state.hitDice.die} remaining
          </p>
          <p className="text-sm panel-muted">
            Short rest: each spent die heals 1d{state.hitDice.die} {formatMod(conMod)} (Constitution). Average 5
            {formatMod(conMod)}.
          </p>
          <label className="mt-2 block text-sm">
            Die result (before Constitution)
            <TextInput type="number" value={hitDieRoll} onChange={(v) => setHitDieRoll(Number(v) || 0)} />
          </label>
          {lastHitDie ? <p className="mt-1 text-sm">{lastHitDie}</p> : null}
          <div className="mt-2 grid grid-cols-1 gap-2">
            <BigButton
              tone="ok"
              disabled={diceLeft <= 0}
              onClick={() => {
                const roll = rollFormula(1, state.hitDice.die, 0)
                store.spendHitDieAndHeal(roll.total)
                setLastHitDie(`Rolled ${roll.detail}. Healed ${hitDieHealing(roll.total, conMod)} HP.`)
              }}
            >
              Roll 1d{state.hitDice.die}{formatMod(conMod)} and heal
            </BigButton>
            <BigButton
              tone="ink"
              disabled={diceLeft <= 0}
              onClick={() => {
                store.spendHitDieAndHeal(hitDieRoll)
                setLastHitDie(`Entered ${hitDieRoll}. Healed ${hitDieHealing(hitDieRoll, conMod)} HP.`)
              }}
            >
              Spend die with this result
            </BigButton>
            <BigButton tone="ink" onClick={store.restoreHitDie}>
              Restore a Hit Die
            </BigButton>
          </div>
        </div>
      </Panel>

      {rest === 'short' ? (
        <Modal title="Short rest" onClose={() => setRest(null)}>
          <ul className="mb-4 list-disc space-y-1 pl-5 text-sm">
            {resources
              .filter((row) => row.recharge.short !== 'none')
              .map((row) => (
                <li key={row.id}>Restore {row.name}</li>
              ))}
            {resources
              .filter((row) => row.recharge.short === 'none')
              .map((row) => (
                <li key={`skip-${row.id}`}>Do not restore {row.name}</li>
              ))}
            <li>Do not restore spell slots</li>
            <li>Hit Dice stay as they are until you spend them below</li>
            <li>Custom resources that recharge on a short rest are restored</li>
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
            {resources
              .filter((row) => row.recharge.long !== 'none')
              .map((row) => (
                <li key={row.id}>Restore {row.name}</li>
              ))}
            <li>Temporary HP becomes 0</li>
            <li>Current HP becomes maximum HP</li>
            <li>Regain half of total Hit Dice (minimum 1)</li>
            <li>Reduce exhaustion by 1</li>
            <li>Restore custom resources that recharge on a long rest or at dawn</li>
            {timedPreparation ? (
              <li>You may replace your prepared spell list after this rest</li>
            ) : (
              <li>Prepared spells, equipment and notes stay as they are</li>
            )}
            {timedPreparation ? <li>Equipment and notes stay as they are</li> : null}
            <li>Concentration is not dropped unless you tick the box</li>
          </ul>
          <label className="mb-3 flex min-h-12 items-center gap-2 text-sm">
            <input type="checkbox" checked={endConcentration} onChange={(e) => setEndConcentration(e.target.checked)} />
            End concentration
          </label>
          <div className="grid gap-2">
            <BigButton
              onClick={() => {
                store.longRest(true, endConcentration)
                setRest(null)
              }}
            >
              Long rest and full HP
            </BigButton>
            <BigButton
              tone="ink"
              onClick={() => {
                store.longRest(false, endConcentration)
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
