import { useState } from 'react'
import { ChoiceList } from '../components/ChoiceList.tsx'
import { ClassResourceControl } from '../components/ClassResourceControl.tsx'
import { CompanionManager } from '../components/CompanionManager.tsx'
import { CompanionTracker } from '../components/CompanionTracker.tsx'
import { FontOfMagicControl } from '../components/FontOfMagicControl.tsx'
import { FiendishResilienceControl, WizardSchoolControls } from '../components/WizardSchoolControls.tsx'
import { LayoutSection } from '../components/LayoutSection.tsx'
import { BigButton, Field, Modal, Panel, TextInput } from '../components/ui.tsx'
import type { CharacterStore } from '../hooks/useCharacter.ts'
import { RULESET_2014_5E } from '../types.ts'
import { effectiveAbilityMod, effectiveProficiency, formatMod } from '../logic/calculations.ts'
import { activateRelentlessEndurance, dragonbornBreathWeaponDamage, markRacialFeatureUsed, racialFeatureUsed } from '../logic/racialFeatureUses.ts'
import { backgroundDefinition2014 } from '../data/backgroundCatalog2014.ts'
import { CUSTOM_BACKGROUND_TOOL_OPTIONS_2014, LANGUAGE_OPTIONS_2014 } from '../logic/backgrounds2014.ts'
import { racialFeatureSummary2014 } from '../data/racialFeatureSummaries2014.ts'
import { racialTraitDefinition2014 } from '../data/racialTraits2014.ts'
import {
  engineChoices,
  engineFeatures,
  listCharacterResources,
  resolveClassAutomation,
  spellPreparationAvailability,
} from '../logic/classAutomation.ts'
import { scalingReadoutsFromFeatures, superiorityDieAt } from '../logic/classEngine/index.ts'
import { DiceError, rollFormula } from '../logic/dice.ts'
import { hitDieHealing } from '../logic/resources.ts'
import { applyIndependentLanguageTick, applyIndependentToolTick, sourcesForLanguage, sourcesForSkill, sourcesForTool } from '../logic/skillProficiencySources.ts'

const MANUAL_TOOL_OPTIONS_2014 = [...new Set([...CUSTOM_BACKGROUND_TOOL_OPTIONS_2014, 'poisoners-kit'])]

function originSourceLabel(source: string): string {
  if (source === 'independent') return 'Manual / existing'
  if (source.startsWith('race:')) return racialTraitDefinition2014(source.slice(5))?.name ?? 'Race'
  if (source.startsWith('background:')) {
    const id = source.slice('background:'.length)
    return backgroundDefinition2014(id)?.name ?? (id === 'custom' ? 'Custom background' : 'Background')
  }
  if (source.startsWith('class:')) return 'Class feature'
  return 'Other source'
}

function proficiencySourceText(sources: string[]): string {
  return sources.length ? sources.map(originSourceLabel).join(', ') : 'Existing / manual'
}

export function FeaturesScreen({ store }: { store: CharacterStore }) {
  const { state, ruleset, rulesetLabel, rulesetLimitation } = store
  const [rest, setRest] = useState<null | 'short' | 'long'>(null)
  const [endConcentration, setEndConcentration] = useState(false)
  const [manualLanguage, setManualLanguage] = useState('')
  const [manualTool, setManualTool] = useState('')
  const [hitDieRoll, setHitDieRoll] = useState(5)
  const [lastHitDie, setLastHitDie] = useState<string | null>(null)
  const [choiceMessage, setChoiceMessage] = useState<string | null>(null)
  const conMod = effectiveAbilityMod(state, 'con')
  const diceLeft = state.hitDice.max - state.hitDice.used
  const automation = resolveClassAutomation(state, ruleset)
  const resources = listCharacterResources(state, ruleset)
  const features = engineFeatures(state, ruleset)
  const choices = engineChoices(state, ruleset)
  const channelOptions = features.filter((feature) => feature.name.startsWith('Channel Divinity:'))
  const scaling = scalingReadoutsFromFeatures(features, state.identity.level)
  const scalingFeatureIds = new Set(scaling.map((row) => row.id))
  const combatSuperiority = features.find((feature) => feature.id === 'fighter-bm-combat-superiority')
  const superiorityDie = combatSuperiority ? superiorityDieAt(state.identity.level) : null
  const channel = resources.find((row) => row.name === 'Channel Divinity')
  const racialDefinition = racialTraitDefinition2014(state.originSelections?.raceId ?? '')
  const backgroundDefinition = backgroundDefinition2014(state.originSelections?.backgroundId ?? '')
  const racialFeatures = (state.racialFeatureIds ?? []).map((id) => racialFeatureSummary2014(id) ?? {
    id,
    name: id.split('-').map((part) => part ? part[0]!.toUpperCase() + part.slice(1) : part).join(' '),
    summary: 'This feature is recorded as a manual tabletop rule.',
    tracking: 'manual' as const,
  })
  const skillProficiencies = Object.entries(state.skillProficiency)
    .filter(([, proficient]) => proficient)
    .map(([id]) => ({ id, sources: sourcesForSkill(state, id) }))
  const toolProficiencies = Object.entries(state.toolProficiencySources ?? {})
    .filter(([, sources]) => sources.length > 0)
    .map(([id, sources]) => ({ id, sources }))
  const languageProficiencies = (state.languages ?? []).map((id) => ({ id, sources: sourcesForLanguage(state, id) }))
  const backgroundEquipment = state.equipment.filter((item) => item.id.startsWith('background-'))
  const breathWeaponSaveDc = 8 + effectiveProficiency(state) + effectiveAbilityMod(state, 'con')
  const breathWeaponDamage = dragonbornBreathWeaponDamage(state.identity.level)
  const timedPreparation = spellPreparationAvailability(state, ruleset) !== 'unrestricted'
  const duringRecovery = resources.find(
    (row) => row.slotRecoveryWindow === 'during-short-rest' && row.remaining > 0,
  )
  const afterRecovery = resources.find(
    (row) => row.slotRecoveryWindow === 'after-short-rest' && row.remaining > 0,
  )

  return (
    <div className="flex flex-col gap-4">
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

      {(racialDefinition || backgroundDefinition || state.identity.background || state.identity.race || racialFeatures.length) ? (
        <LayoutSection store={store} tab="features" id="originBenefits">
          <Panel>
            <h2 className="text-2xl">Race and background</h2>
            {(state.feats ?? []).length ? (
              <div className="mt-3 border-t border-[var(--line)] pt-3">
                <strong>Feats</strong>
                <ul className="mt-1 space-y-2">
                  {(state.feats ?? []).map((feat, index) => (
                    <li key={feat.featId + ':' + feat.level + ':' + index} className="text-sm">
                      <span className="font-medium">{feat.name}</span> · Level {feat.level}
                      {feat.abilityIncrease ? ' · +1 ' + feat.abilityIncrease.toUpperCase() : ''}
                      {feat.notes ? <p className="panel-muted whitespace-pre-wrap">{feat.notes}</p> : null}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
            {racialDefinition ? (
              <div className="mt-3 space-y-2">
                <h3 className="font-semibold">{racialDefinition.name}</h3>
                <p className="text-sm panel-muted">
                  Walking speed {state.racialSpeedFeet ?? racialDefinition.speed} ft.
                  {(state.racialDarkvisionFeet ?? racialDefinition.darkvisionFeet) > 0
                    ? ` · Darkvision ${state.racialDarkvisionFeet ?? racialDefinition.darkvisionFeet} ft.`
                    : ''}
                </p>
                {racialFeatures.map((feature) => (
                  <div key={feature.id} className="border-t border-[var(--line)] pt-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <strong>{feature.name}</strong>
                      <span className="text-xs panel-muted">
                        {feature.tracking === 'applied' ? 'Applied to sheet' : feature.tracking === 'recorded' ? 'Recorded' : 'Manual rule'}
                      </span>
                    </div>
                    <p className="text-sm">{feature.summary}</p>
                  </div>
                ))}
                {state.racialDamageResistance ? (
                  <p className="text-sm">Recorded resistance: {state.racialDamageResistance} damage.</p>
                ) : null}
                {state.racialBreathWeapon ? (
                  <div className="space-y-2 text-sm">
                    <p>
                      Breath weapon: {breathWeaponDamage} {state.racialBreathWeapon.damageType} damage,
                      {' '}{state.racialBreathWeapon.shape}, {state.racialBreathWeapon.lengthFeet} ft.
                      {state.racialBreathWeapon.widthFeet ? ` × ${state.racialBreathWeapon.widthFeet} ft.` : ''}.
                      {' '}DC {breathWeaponSaveDc} Dexterity save. Recharges on a short or long rest.
                    </p>
                    {racialFeatureUsed(state, 'breath-weapon') ? (
                      <p className="panel-muted">Used; a short or long rest restores it.</p>
                    ) : (
                      <BigButton
                        tone="gold"
                        onClick={() => store.patch((current) => {
                          const result = markRacialFeatureUsed(current, 'breath-weapon')
                          return result.ok ? result.state : current
                        })}
                      >
                        Mark breath weapon used
                      </BigButton>
                    )}
                  </div>
                ) : null}
                {racialFeatures.some((feature) => feature.id === 'relentless-endurance') ? (
                  <div className="mt-3 border-t border-[var(--line)] pt-3 text-sm">
                    <strong>Relentless Endurance</strong>
                    {racialFeatureUsed(state, 'relentless-endurance') ? (
                      <p className="panel-muted">Used; restored on a long rest.</p>
                    ) : state.currentHp <= 0 ? (
                      <BigButton
                        tone="gold"
                        onClick={() => store.patch((current) => {
                          const result = activateRelentlessEndurance(current)
                          return result.ok ? result.state : current
                        })}
                      >
                        Use Relentless Endurance — restore to 1 HP
                      </BigButton>
                    ) : (
                      <p className="panel-muted">Available once per long rest when damage would reduce you to 0 HP but not kill you outright.</p>
                    )}
                  </div>
                ) : null}
                {state.racialGrantedCantripIds?.length ? (
                  <p className="text-sm">Racial cantrip(s): {state.racialGrantedCantripIds.map((id) => id.split('-').map((part) => part[0]!.toUpperCase() + part.slice(1)).join(' ')).join(', ')}.</p>
                ) : null}
              </div>
            ) : state.identity.race ? (
              <p className="mt-2 text-sm">Race: {state.identity.race}. This race is not in the automated 2014 catalogue; record its benefits manually.</p>
            ) : null}
            {backgroundDefinition ? (
              <div className="mt-4 border-t border-[var(--line)] pt-3">
                <h3 className="font-semibold">{backgroundDefinition.name} — {backgroundDefinition.featureName}</h3>
                <p className="mt-1 text-sm">{backgroundDefinition.featureSummary}</p>
                {state.backgroundFeatureNotes ? <p className="mt-2 whitespace-pre-wrap text-sm">{state.backgroundFeatureNotes}</p> : null}
                {backgroundEquipment.length ? (
                  <div className="mt-2">
                    <p className="text-sm font-medium">Starting equipment</p>
                    <p className="text-sm">{backgroundEquipment.map((item) =>
                      `${item.name}${item.quantity > 1 ? ` × ${item.quantity}` : ''}`,
                    ).join(', ')}.</p>
                  </div>
                ) : null}
              </div>
            ) : state.identity.background ? (
              <div className="mt-4 border-t border-[var(--line)] pt-3">
                <h3 className="font-semibold">{state.identity.background}</h3>
                <p className="text-sm panel-muted">Custom or unsupported background. Its feature and benefits are manually tracked.</p>
                {state.backgroundFeatureNotes ? <p className="mt-2 whitespace-pre-wrap text-sm">{state.backgroundFeatureNotes}</p> : null}
              </div>
            ) : null}
            {(skillProficiencies.length || toolProficiencies.length || state.languages?.length) ? (
              <div className="mt-4 border-t border-[var(--line)] pt-3">
                <h3 className="font-semibold">Proficiencies and languages</h3>
                {skillProficiencies.length ? (
                  <p className="mt-1 text-sm">Skills: {skillProficiencies.map(({ id, sources }) =>
                    `${id.split('-').map((part) => part[0]!.toUpperCase() + part.slice(1)).join(' ')} (${proficiencySourceText(sources)})`,
                  ).join('; ')}.</p>
                ) : null}
                {toolProficiencies.length ? (
                  <p className="mt-1 text-sm">Tools: {toolProficiencies.map(({ id, sources }) =>
                    `${id.split('-').map((part) => part[0]!.toUpperCase() + part.slice(1)).join(' ')} (${proficiencySourceText(sources)})`,
                  ).join('; ')}.</p>
                ) : null}
                {languageProficiencies.length ? (
                  <p className="mt-1 text-sm">Languages: {languageProficiencies.map(({ id, sources }) =>
                    `${id.split('-').map((part) => part[0]!.toUpperCase() + part.slice(1)).join(' ')} (${proficiencySourceText(sources)})`,
                  ).join('; ')}.</p>
                ) : null}
              </div>
            ) : null}
            {racialFeatures.some((feature) => feature.tracking !== 'applied') ? (
              <p className="mt-3 text-xs panel-muted">Recorded and manual traits are reminders; their effects are not automatically applied to every roll or combat calculation.</p>
            ) : null}
          </Panel>
        </LayoutSection>
      ) : null}

      {ruleset === RULESET_2014_5E ? (
      <LayoutSection store={store} tab="features" id="manualProficiencies">
        <Panel>
          <h2 className="text-2xl">Additional proficiencies</h2>
          <p className="mt-1 text-sm panel-muted">Record choices from feats, custom backgrounds or other sources. Adding or removing a manual grant does not erase race, background or class grants.</p>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <div className="space-y-2">
              <Field label="Add a tool proficiency">
                <select
                  value={manualTool}
                  onChange={(event) => setManualTool(event.currentTarget.value)}
                  className="w-full rounded-lg border border-[var(--line)] bg-[var(--panel)] px-3 py-2 text-[var(--ink)]"
                >
                  <option value="">Choose a tool proficiency</option>
                  {MANUAL_TOOL_OPTIONS_2014.filter((id) => sourcesForTool(state, id).length === 0).map((id) => (
                    <option key={id} value={id}>{id.split('-').map((part) => part[0]!.toUpperCase() + part.slice(1)).join(' ')}</option>
                  ))}
                </select>
              </Field>
              <BigButton disabled={!manualTool} onClick={() => {
                store.patch((current) => applyIndependentToolTick(current, manualTool, true))
                setManualTool('')
              }}>Add tool proficiency</BigButton>
              {toolProficiencies.filter(({ sources }) => sources.includes('independent')).map(({ id }) => (
                <button key={id} type="button" className="block min-h-10 text-sm underline" onClick={() => store.patch((current) => applyIndependentToolTick(current, id, false))}>
                  Remove manual {id.split('-').map((part) => part[0]!.toUpperCase() + part.slice(1)).join(' ')}
                </button>
              ))}
            </div>
            <div className="space-y-2">
              <Field label="Add a language">
                <select
                  value={manualLanguage}
                  onChange={(event) => setManualLanguage(event.currentTarget.value)}
                  className="w-full rounded-lg border border-[var(--line)] bg-[var(--panel)] px-3 py-2 text-[var(--ink)]"
                >
                  <option value="">Choose a language</option>
                  {LANGUAGE_OPTIONS_2014.filter((id) => sourcesForLanguage(state, id).length === 0).map((id) => (
                    <option key={id} value={id}>{id[0]!.toUpperCase() + id.slice(1)}</option>
                  ))}
                </select>
              </Field>
              <BigButton disabled={!manualLanguage} onClick={() => {
                store.patch((current) => applyIndependentLanguageTick(current, manualLanguage, true))
                setManualLanguage('')
              }}>Add language</BigButton>
              {languageProficiencies.filter(({ sources }) => sources.includes('independent')).map(({ id }) => (
                <button key={id} type="button" className="block min-h-10 text-sm underline" onClick={() => store.patch((current) => applyIndependentLanguageTick(current, id, false))}>
                  Remove manual {id[0]!.toUpperCase() + id.slice(1)}
                </button>
              ))}
            </div>
          </div>
        </Panel>
      </LayoutSection>
      ) : null}

      <LayoutSection store={store} tab="features" id="classControls">
      <>
      <FontOfMagicControl store={store} />
      <WizardSchoolControls store={store} />
      <FiendishResilienceControl store={store} />

      {features.some((feature) => feature.id === 'monk-diamond-soul') ? (
        <Panel>
          <h2 className="text-2xl">Diamond Soul</h2>
          <p className="mt-2 text-sm">
            You are proficient in all saving throws. When you fail a save, spend 1 ki to reroll it and use the new
            roll.
          </p>
          <BigButton
            className="mt-2"
            tone="ember"
            onClick={() => {
              const result = store.spendDiamondSoulReroll()
              setChoiceMessage(result.ok ? 'Spent 1 ki to reroll a failed save.' : result.errors.join(' '))
            }}
          >
            Spend 1 ki to reroll a save
          </BigButton>
        </Panel>
      ) : null}
      </>
      </LayoutSection>

      <LayoutSection store={store} tab="features" id="classResources">
      <>
      {resources
        .filter(
          (resource) =>
            !['wizard-overchannel', 'wizard-portent', 'wizard-arcane-ward', 'warlock-fiendish-resilience'].includes(
              resource.id,
            ),
        )
        .map((resource) => (
        <Panel key={resource.id}>
          {features.find((feature) => feature.name === resource.name)?.description ? (
            <p className="mb-2 text-sm">{features.find((feature) => feature.name === resource.name)?.description}</p>
          ) : null}
          <ClassResourceControl store={store} resource={resource} />
        </Panel>
      ))}
      </>
      </LayoutSection>

      <LayoutSection store={store} tab="features" id="channelDivinity">
      <>
      {channelOptions.map((option) => (
        <Panel key={option.id}>
          <h2 className="text-2xl">{option.name}</h2>
          <p className="mt-2 text-sm">{option.description}</p>
          <p className="mt-2 text-sm panel-muted">
            Opening this panel does not spend Channel Divinity. Spend it with the control above when you use the feature.
          </p>
          {channel ? (
            <BigButton
              tone="ember"
              disabled={channel.remaining <= 0}
              onClick={() => store.spendClassResource(channel.id)}
            >
              I used {option.name.replace('Channel Divinity: ', '')} (spend Channel Divinity)
            </BigButton>
          ) : null}
        </Panel>
      ))}
      </>
      </LayoutSection>

      <LayoutSection store={store} tab="features" id="scaling">
      <>
      {scaling.map((row) => (
        <Panel key={`${row.id}:${row.title}`}>
          <h2 className="text-2xl">{row.title}</h2>
          <p className="mt-1 text-lg font-semibold">{row.value}</p>
          {row.description ? <p className="mt-2 text-sm">{row.description}</p> : null}
          <p className="mt-2 text-sm">{row.note}</p>
        </Panel>
      ))}
      </>
      </LayoutSection>

      {combatSuperiority && superiorityDie ? (
      <LayoutSection store={store} tab="features" id="combatSuperiority">
        <Panel>
          <h2 className="text-2xl">{combatSuperiority.name}</h2>
          <p className="text-sm">{combatSuperiority.description}</p>
          <p className="mt-2 text-sm">
            At Fighter level {state.identity.level}, each superiority die is a {superiorityDie}. The save DC is 8 +
            proficiency + your Strength or Dexterity modifier (your choice).
          </p>
        </Panel>
      </LayoutSection>
      ) : null}

      {features.length ? (
      <LayoutSection store={store} tab="features" id="classFeatures">
        <Panel>
          <p className="text-sm panel-muted">Unlocked features from the class engine. Descriptions are not calculated effects.</p>
          <ul className="mt-3 space-y-3">
            {features
              .filter((feature) => {
                if (channelOptions.some((option) => option.id === feature.id)) return false
                if (scalingFeatureIds.has(feature.id)) return false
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
      </LayoutSection>
      ) : null}

      {choices.length ? (
      <LayoutSection store={store} tab="features" id="choices">
        <Panel>
          <ChoiceList
            choices={choices}
            message={choiceMessage}
            onSelect={(featureId, optionIds) => store.selectFeatureChoice(featureId, optionIds)}
            onSelectSubclass={(subclassId) => store.selectSubclass(subclassId)}
            onMessage={setChoiceMessage}
          />
        </Panel>
      </LayoutSection>
      ) : null}

      {automation.kind === 'none' ? (
        <Panel>
          <p className="text-sm">
            This class is not automated. Track features on the Character tab. Custom resources added there still restore
            on rest.
          </p>
        </Panel>
      ) : null}

      <LayoutSection store={store} tab="features" id="rest">
      <Panel>
        <p className="text-sm panel-muted">Rests do not change prepared spells, equipment, or notes.</p>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <BigButton
            tone="gold"
            onClick={() => {
              store.beginShortRest()
              setRest('short')
            }}
          >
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
                try {
                  const roll = rollFormula(1, state.hitDice.die, 0)
                  store.spendHitDieAndHeal(roll.total)
                  setLastHitDie(`Rolled ${roll.detail}. Healed ${hitDieHealing(roll.total, conMod, ruleset === RULESET_2014_5E && (state.feats ?? []).some((feat) => feat.featId === 'durable'))} HP.`)
                } catch (caught) {
                  setLastHitDie(caught instanceof DiceError ? caught.message : 'Could not roll the hit die.')
                }
              }}
            >
              Roll 1d{state.hitDice.die}{formatMod(conMod)} and heal
            </BigButton>
            <BigButton
              tone="ink"
              disabled={diceLeft <= 0}
              onClick={() => {
                store.spendHitDieAndHeal(hitDieRoll)
                setLastHitDie(`Entered ${hitDieRoll}. Healed ${hitDieHealing(hitDieRoll, conMod, ruleset === RULESET_2014_5E && (state.feats ?? []).some((feat) => feat.featId === 'durable'))} HP.`)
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
      </LayoutSection>

      {rest === 'short' ? (
        <Modal
          title="Short rest"
          onClose={() => {
            store.cancelShortRest()
            setRest(null)
          }}
        >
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
            <li>Do not restore spell slots automatically</li>
            {duringRecovery ? (
              <li>Natural Recovery is available now. Use Recover slots on the Natural Recovery control above before you finish this rest.</li>
            ) : null}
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

      {afterRecovery && state.slotRecoveryWindow === 'after-short-rest' ? (
      <LayoutSection store={store} tab="features" id="arcaneRecovery">
        <Panel>
          <h2 className="text-2xl">Arcane Recovery is ready</h2>
          <p className="text-sm">
            You finished a short rest. Use Recover slots on the Arcane Recovery control above. This is not available
            during a rest, and it is not the same moment as Natural Recovery.
          </p>
        </Panel>
      </LayoutSection>
      ) : null}

      <LayoutSection store={store} tab="features" id="companions">
      <CompanionManager store={store} />
      </LayoutSection>
      <LayoutSection store={store} tab="features" id="companionTracker">
      <CompanionTracker store={store} />
      </LayoutSection>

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
