import { useEffect, useState } from 'react'
import { ChoiceList } from '../components/ChoiceList.tsx'
import { CompanionManager } from '../components/CompanionManager.tsx'
import { EquipmentCatalogPanel } from '../components/EquipmentCatalogPanel.tsx'
import { LayoutSection } from '../components/LayoutSection.tsx'
import { PendingChoicesBanner } from '../components/PendingChoicesBanner.tsx'
import { BigButton, Field, Modal, OverrideBadge, Panel, TextArea, TextInput, Unconfirmed } from '../components/ui.tsx'
import type { CharacterStore } from '../hooks/useCharacter.ts'
import {
  abilityModifier,
  attunedCount,
  calculatedSpellAttack,
  calculatedSpellSaveDc,
  effectiveAbilityMod,
  effectiveProficiency,
  formatMod,
  hasSkillExpertise,
} from '../logic/calculations.ts'
import { pendingChoiceLabel, pendingChoiceSummary } from '../logic/choiceCompletion.ts'
import {
  characterSavingThrowBonus,
  classSavingThrowProficient,
  characterSkillBonus,
  engineChoices,
  engineSpellcastingView,
  levelConflict,
  previewCharacterProgression,
  setCharacterLevel,
} from '../logic/classAutomation.ts'
import { customInventoryItem, enhancementLabel, inventoryDisplayName, inventoryOriginLabel, itemSupportsEnhancement } from '../logic/equipmentCatalog.ts'
import { applyIndependentSkillTick, sourcesForSkill } from '../logic/skillProficiencySources.ts'
import { xpToNextLevel } from '../logic/progression.ts'
import { adjustHitPointsForConstitutionChange } from '../logic/hitPoints.ts'
import { FEATS_2014_ALL, featDefinition2014 } from '../data/feats2014.ts'
import type { AbilityImprovementSelection } from '../logic/abilityImprovements2014.ts'
import { ABILITIES, ABILITY_LABELS, SKILLS } from '../types.ts'
import { allLibrarySpells, resolveSpell } from '../data/spellLibrary.ts'
import { permittedSpellLevelFromView } from '../logic/spellChoiceEligibility.ts'
import type { Ability, CustomResource, Equipment, ExtraWeapon, ResourceRecharge } from '../types.ts'

export function CharacterScreen({
  store,
  onOpenFeatures,
  onOpenSpells,
}: {
  store: CharacterStore
  onOpenFeatures: () => void
  onOpenSpells: () => void
}) {
  const { state, ruleset, rulesetLabel, rulesetLimitation } = store
  const [levelUp, setLevelUp] = useState(false)
  const [hpGained, setHpGained] = useState(8)
  const [asiNotes, setAsiNotes] = useState('')
  const [improvementKind, setImprovementKind] = useState<'increase' | 'feat'>('increase')
  const [asiMode, setAsiMode] = useState<'plus-two' | 'plus-one-each'>('plus-two')
  const [asiAbilityOne, setAsiAbilityOne] = useState<Ability | ''>('')
  const [asiAbilityTwo, setAsiAbilityTwo] = useState<Ability | ''>('')
  const [selectedFeatId, setSelectedFeatId] = useState('')
  const [featAbility, setFeatAbility] = useState<Ability | ''>('')
  const [featPrerequisitesConfirmed, setFeatPrerequisitesConfirmed] = useState(false)
  const [levelNotes, setLevelNotes] = useState('')
  const [levelUpError, setLevelUpError] = useState<string | null>(null)
  const [dropCantrip, setDropCantrip] = useState('')
  const [addCantrip, setAddCantrip] = useState('')
  const [learnCantrip, setLearnCantrip] = useState('')
  const [learnKnown, setLearnKnown] = useState<string[]>([])
  const [learnBook, setLearnBook] = useState<string[]>([])
  const [dropKnown, setDropKnown] = useState('')
  const [addKnown, setAddKnown] = useState('')
  const [levelUpStep, setLevelUpStep] = useState<'preview' | 'choices'>('preview')
  const [choiceMessage, setChoiceMessage] = useState<string | null>(null)
  const preview = previewCharacterProgression(state, ruleset)
  const destinationLevel = preview?.to ?? state.classes[0]?.levels ?? state.identity.level
  const destinationState = {
    ...state,
    identity: { ...state.identity, level: destinationLevel },
    classes: state.classes.map((row, index) => (index === 0 ? { ...row, levels: destinationLevel } : row)),
  }
  const destinationPermitted = permittedSpellLevelFromView(engineSpellcastingView(destinationState, ruleset))
  const pending = pendingChoiceSummary(state, ruleset)
  const conflict = levelConflict(state)
  const levelUpChoices = engineChoices(state, ruleset).filter(
    (choice) => choice.kind === 'required-pending' || choice.kind === 'invalid' || choice.kind === 'available',
  )
  const casterView = engineSpellcastingView(state, ruleset)
  const caster = casterView?.kind === 'caster' ? casterView : null
  const ordinaryCantrips = (state.knownCantripIds ?? []).filter(
    (id) => !(caster?.grantedCantripIds ?? []).includes(id),
  )
  const replacementCantrips = allLibrarySpells(state, caster?.listId).filter(
    (spell) =>
      spell.level === 0 &&
      !ordinaryCantrips.includes(spell.id) &&
      !(caster?.grantedCantripIds ?? []).includes(spell.id),
  )
  const ordinaryKnown = caster?.ordinaryKnownIds ?? []
  const replacementKnown = allLibrarySpells(state, caster?.listId).filter(
    (spell) =>
      spell.level > 0 &&
      spell.level <= destinationPermitted &&
      !ordinaryKnown.includes(spell.id) &&
      !(caster?.magicalSecretsIds ?? []).includes(spell.id),
  )
  const nextXp = xpToNextLevel(state.identity.level)
  const attuned = attunedCount(state.equipment)
  const hasBackgroundSource = (sourceMap: Record<string, string[]> | undefined) =>
    Object.values(sourceMap ?? {}).some((sources) => sources.some((source) => source.startsWith('background:')))
  const structuredRace = Boolean(state.originSelections?.raceId && state.originSelections.raceId !== 'custom') ||
    (state.racialFeatureIds?.length ?? 0) > 0 ||
    Object.values(state.racialAbilityBonuses ?? {}).some((bonus) => bonus !== 0)
  const structuredBackground = Boolean(state.originSelections?.backgroundId && state.originSelections.backgroundId !== 'custom') ||
    (state.originSelections?.backgroundId !== 'custom' && (
      hasBackgroundSource(state.skillProficiencySources) ||
      hasBackgroundSource(state.toolProficiencySources) ||
      hasBackgroundSource(state.languageProficiencySources)
    ))
  const structuredClass = Boolean(state.classes[0]?.classId && state.classes[0].classId !== 'custom')
  const confirmedSkillCount = SKILLS.filter((skill) => Boolean(state.skillProficiency[skill.id])).length

  return (
    <div className="flex flex-col gap-4 pb-4">
      <header>
        <h1 className="text-3xl">Character</h1>
        <p className="text-[var(--muted)]">{state.identity.concept || rulesetLabel}</p>
      </header>

      {rulesetLimitation ? (
        <Panel>
          <p className="text-sm">{rulesetLimitation}</p>
        </Panel>
      ) : null}

      <PendingChoicesBanner
        summary={pending}
        onOpenFeatures={onOpenFeatures}
        onOpenSpells={onOpenSpells}
      />

      <LayoutSection store={store} tab="character" id="companions">
          <CompanionManager store={store} />
      </LayoutSection>

      <LayoutSection store={store} tab="character" id="identity">
        <p className="text-sm">
          Rules: <strong>{rulesetLabel}</strong>. This cannot be changed on an existing sheet.
        </p>
        <Field label="Name">
          <TextInput
            value={state.identity.name}
            onChange={(name) => store.patch((c) => ({ ...c, identity: { ...c.identity, name } }))}
          />
        </Field>
        <div className="grid grid-cols-2 gap-2">
          <Field label="Race" hint={structuredRace ? 'Locked because structured racial benefits are applied. Create a new character to choose a different race.' : 'Manual or custom race'}>
            <TextInput
              value={state.identity.race}
              disabled={structuredRace}
              onChange={(race) => store.patch((c) => ({ ...c, identity: { ...c.identity, race } }))}
            />
          </Field>
          <Field label="Class" hint={structuredClass ? 'Locked to keep class progression and features consistent.' : 'Manual or custom class'}>
            <TextInput
              value={state.identity.className}
              disabled={structuredClass}
              onChange={(className) => store.patch((c) => ({ ...c, identity: { ...c.identity, className } }))}
            />
          </Field>
          <Field label="Subclass" hint={structuredClass ? 'Subclass choices are controlled by class progression.' : 'Manual or custom subclass'}>
            <TextInput
              value={state.identity.subclass}
              disabled={structuredClass}
              onChange={(subclass) => store.patch((c) => ({ ...c, identity: { ...c.identity, subclass } }))}
            />
          </Field>
          <Field label="Level">
            <TextInput
              type="number"
              value={state.identity.level}
              onChange={(v) => store.patch((c) => setCharacterLevel(c, ruleset, Number(v) || 1))}
            />
          </Field>
          {conflict ? (
            <div className="rounded-lg border border-[#c44532] p-3 text-sm">
              <p>
                This sheet lists level {conflict.sheetLevel}, but class progression is level {conflict.classLevel}.
                The saved values were left unchanged.
              </p>
              <div className="mt-2 grid grid-cols-2 gap-2">
                <BigButton tone="ink" onClick={() => store.patch((c) => setCharacterLevel(c, ruleset, conflict.sheetLevel))}>
                  Use sheet level {conflict.sheetLevel}
                </BigButton>
                <BigButton tone="ink" onClick={() => store.patch((c) => setCharacterLevel(c, ruleset, conflict.classLevel))}>
                  Use class level {conflict.classLevel}
                </BigButton>
              </div>
            </div>
          ) : null}
          <Field label="Deity">
            <TextInput
              value={state.identity.deity}
              onChange={(deity) => store.patch((c) => ({ ...c, identity: { ...c.identity, deity } }))}
            />
          </Field>
          <Field label="Campaign">
            <TextInput
              value={state.identity.campaign}
              onChange={(campaign) => store.patch((c) => ({ ...c, identity: { ...c.identity, campaign } }))}
            />
          </Field>
        </div>
        {state.customRaceProfile ? (
          <div className="rounded-lg border border-[var(--line)] p-3 space-y-2">
            <h3 className="font-semibold">Custom / homebrew race profile</h3>
            <p className="text-xs panel-muted">Descriptive record only. These notes do not automatically grant rules effects.</p>
            <Field label="Description">
              <TextArea rows={2} value={state.customRaceProfile.description} onChange={(value) => store.patch((c) => ({ ...c, customRaceProfile: { ...c.customRaceProfile!, description: value } }))} />
            </Field>
            <Field label="Ability bonuses (notes only)">
              <TextInput value={state.customRaceProfile.abilityBonuses} onChange={(value) => store.patch((c) => ({ ...c, customRaceProfile: { ...c.customRaceProfile!, abilityBonuses: value } }))} />
            </Field>
            <Field label="Movement">
              <TextInput value={state.customRaceProfile.movement} onChange={(value) => store.patch((c) => ({ ...c, customRaceProfile: { ...c.customRaceProfile!, movement: value } }))} />
            </Field>
            <Field label="Senses">
              <TextInput value={state.customRaceProfile.senses} onChange={(value) => store.patch((c) => ({ ...c, customRaceProfile: { ...c.customRaceProfile!, senses: value } }))} />
            </Field>
            <Field label="Resistances and immunities">
              <TextInput value={state.customRaceProfile.resistances} onChange={(value) => store.patch((c) => ({ ...c, customRaceProfile: { ...c.customRaceProfile!, resistances: value } }))} />
            </Field>
            <Field label="Proficiencies">
              <TextArea rows={2} value={state.customRaceProfile.proficiencies} onChange={(value) => store.patch((c) => ({ ...c, customRaceProfile: { ...c.customRaceProfile!, proficiencies: value } }))} />
            </Field>
            <Field label="Languages">
              <TextInput value={state.customRaceProfile.languages} onChange={(value) => store.patch((c) => ({ ...c, customRaceProfile: { ...c.customRaceProfile!, languages: value } }))} />
            </Field>
            <Field label="Racial traits and features">
              <TextArea rows={4} value={state.customRaceProfile.traits} onChange={(value) => store.patch((c) => ({ ...c, customRaceProfile: { ...c.customRaceProfile!, traits: value } }))} />
            </Field>
          </div>
        ) : null}
        <Field label="Background" hint={structuredBackground ? 'Locked because background proficiencies and features are applied.' : 'Manual or custom background'}>
          <TextInput
            value={state.identity.background}
            disabled={structuredBackground}
            onChange={(background) => store.patch((c) => ({ ...c, identity: { ...c.identity, background } }))}
            placeholder="Unconfirmed"
          />
        </Field>
        <Field label="Alignment" hint="Not yet specified">
          <TextInput
            value={state.identity.alignment}
            onChange={(alignment) => store.patch((c) => ({ ...c, identity: { ...c.identity, alignment } }))}
            placeholder="Unconfirmed"
          />
        </Field>
        <div className="grid grid-cols-2 gap-2">
          <Field label="Age">
            <TextInput
              value={state.identity.age}
              onChange={(age) => store.patch((c) => ({ ...c, identity: { ...c.identity, age } }))}
              placeholder="Unconfirmed"
            />
          </Field>
          <Field label="Height">
            <TextInput
              value={state.identity.height}
              onChange={(height) => store.patch((c) => ({ ...c, identity: { ...c.identity, height } }))}
              placeholder="Unconfirmed"
            />
          </Field>
        </div>
        <Field label="Appearance">
          {state.identity.appearance ? null : <Unconfirmed />}
          <TextArea
            value={state.identity.appearance}
            onChange={(appearance) => store.patch((c) => ({ ...c, identity: { ...c.identity, appearance } }))}
            rows={3}
          />
        </Field>
      </LayoutSection>

      <LayoutSection store={store} tab="character" id="abilities">
        <div className="grid grid-cols-3 gap-2">
          {ABILITIES.map((ability) => (
            <AbilityEditor key={ability} ability={ability} store={store} />
          ))}
        </div>
        <p className="text-sm panel-muted">
          Proficiency {formatMod(effectiveProficiency(state))}
          {state.overrides.proficiency ? ' (overridden)' : ' (from level)'}. Spell save DC{' '}
          {state.overrides.spellSaveDc ? state.spellSaveDcOverride : calculatedSpellSaveDc(state, ruleset)}. Spell attack{' '}
          {formatMod(state.overrides.spellAttack && state.spellAttackOverride != null ? state.spellAttackOverride : calculatedSpellAttack(state, ruleset))}.
        </p>
        <DerivedOverride
          label="Proficiency bonus"
          overridden={state.overrides.proficiency}
          value={state.proficiencyOverride ?? effectiveProficiency(state)}
          calculated={2 + Math.floor((state.identity.level - 1) / 4)}
          onToggle={(on, value) =>
            store.patch((c) => ({
              ...c,
              overrides: { ...c.overrides, proficiency: on },
              proficiencyOverride: on ? value : null,
            }))
          }
        />
        <DerivedOverride
          label="Spell save DC"
          overridden={state.overrides.spellSaveDc}
          value={state.spellSaveDcOverride ?? calculatedSpellSaveDc(state, ruleset)}
          calculated={calculatedSpellSaveDc(state, ruleset)}
          onToggle={(on, value) =>
            store.patch((c) => ({
              ...c,
              overrides: { ...c.overrides, spellSaveDc: on },
              spellSaveDcOverride: on ? value : null,
            }))
          }
        />
        <DerivedOverride
          label="Spell attack"
          overridden={state.overrides.spellAttack}
          value={state.spellAttackOverride ?? calculatedSpellAttack(state, ruleset)}
          calculated={calculatedSpellAttack(state, ruleset)}
          onToggle={(on, value) =>
            store.patch((c) => ({
              ...c,
              overrides: { ...c.overrides, spellAttack: on },
              spellAttackOverride: on ? value : null,
            }))
          }
        />
        <DerivedOverride
          label="Initiative"
          overridden={state.overrides.initiative}
          value={state.initiativeOverride ?? abilityModifier(state.abilities.dex)}
          calculated={effectiveAbilityMod(state, 'dex')}
          onToggle={(on, value) =>
            store.patch((c) => ({
              ...c,
              overrides: { ...c.overrides, initiative: on },
              initiativeOverride: on ? value : null,
            }))
          }
        />
        <div className="grid grid-cols-2 gap-2">
          <Field label="Maximum HP">
            <TextInput
              type="number"
              value={state.maxHp}
              onChange={(v) => store.patch((c) => ({ ...c, maxHp: Math.max(1, Number(v) || 1) }))}
            />
          </Field>
          <Field label="Current HP">
            <TextInput
              type="number"
              value={state.currentHp}
              onChange={(v) => store.patch((c) => ({ ...c, currentHp: Math.max(0, Number(v) || 0) }))}
            />
          </Field>
        </div>
      </LayoutSection>

      <LayoutSection store={store} tab="character" id="saves">
        {ABILITIES.map((ability) => {
          const classGrant = classSavingThrowProficient(state, ruleset, ability)
          const resilientGrant = (state.feats ?? []).some(
            (feat) => feat.featId === 'resilient' && feat.abilityIncrease === ability,
          )
          const manualGrant = Boolean(state.savingThrowProficiency[ability])
          const lockedGrant = classGrant || resilientGrant
          return (
            <label key={ability} className="flex min-h-12 items-center justify-between gap-2">
              <span>
                <input
                  type="checkbox"
                  className="mr-2"
                  checked={manualGrant || lockedGrant}
                  disabled={lockedGrant}
                  onChange={(e) =>
                    store.patch((c) => ({
                      ...c,
                      savingThrowProficiency: { ...c.savingThrowProficiency, [ability]: e.target.checked },
                    }))
                  }
                />
                {ABILITY_LABELS[ability]}
                {classGrant ? <span className="text-xs panel-muted"> · class grant</span> : null}
                {!classGrant && resilientGrant ? <span className="text-xs panel-muted"> · Resilient feat</span> : null}
                {!classGrant && !resilientGrant && manualGrant ? <span className="text-xs panel-muted"> · manual</span> : null}
              </span>
              <strong>{formatMod(characterSavingThrowBonus(state, ruleset, ability))}</strong>
            </label>
          )
        })}
      </LayoutSection>

      <LayoutSection store={store} tab="character" id="skills">
        <p className="text-sm panel-muted">
          {confirmedSkillCount === 0
            ? 'No skill proficiencies are recorded. Tick any that apply.'
            : `${confirmedSkillCount} skill proficiencies are recorded. Add or remove independent manual grants here; race, background and class grants are preserved separately.`}
        </p>
        {SKILLS.map((skill) => {
          const skillSources = sourcesForSkill(state, skill.id)
          const originGranted = skillSources.some((source) => source !== 'independent')
          return (
            <label key={skill.id} className="flex min-h-12 items-center justify-between gap-2">
              <span>
                <input
                  type="checkbox"
                  className="mr-2"
                  checked={Boolean(state.skillProficiency[skill.id])}
                  disabled={originGranted}
                  onChange={(e) =>
                    store.patch((c) => applyIndependentSkillTick(c, skill.id, e.target.checked))
                  }
                />
                {skill.name}{' '}
                <span className="text-xs panel-muted">
                  ({skill.ability.toUpperCase()}
                  {hasSkillExpertise(state, skill.id)
                    ? ' · expertise'
                    : !state.skillProficiency[skill.id] &&
                        characterSkillBonus(state, ruleset, skill.id) !==
                          effectiveAbilityMod(state, skill.ability)
                      ? ' · half proficiency'
                      : ''}
                  {skillSources.length ? ` · ${skillSources.map((source) => source.split(':')[0]).join(', ')}` : ''})
                </span>
              </span>
              <strong>{formatMod(characterSkillBonus(state, ruleset, skill.id))}</strong>
            </label>
          )
        })}
      </LayoutSection>

      <LayoutSection store={store} tab="character" id="progression">
        <p className="text-sm panel-muted">XP and milestones start blank. Nothing is assumed beyond the level on this sheet.</p>
        <div className="grid grid-cols-2 gap-2">
          <BigButton
            tone={state.progression.mode === 'xp' ? 'gold' : 'ink'}
            onClick={() => store.patch((c) => ({ ...c, progression: { ...c.progression, mode: 'xp' } }))}
          >
            XP
          </BigButton>
          <BigButton
            tone={state.progression.mode === 'milestone' ? 'gold' : 'ink'}
            onClick={() => store.patch((c) => ({ ...c, progression: { ...c.progression, mode: 'milestone' } }))}
          >
            Milestone
          </BigButton>
        </div>
        <Field label="Experience points" hint={nextXp == null ? 'Level 20' : `2014: ${nextXp} XP to reach level ${state.identity.level + 1}`}>
          <TextInput
            type="number"
            value={state.progression.xp}
            onChange={(v) =>
              store.patch((c) => ({ ...c, progression: { ...c.progression, xp: Math.max(0, Number(v) || 0) } }))
            }
          />
        </Field>
        <Field label="Milestone notes">
          <TextArea
            value={state.progression.milestoneNotes}
            onChange={(milestoneNotes) =>
              store.patch((c) => ({ ...c, progression: { ...c.progression, milestoneNotes } }))
            }
            rows={3}
          />
        </Field>
        {pending.outstandingCount ? (
          <p className="rounded-lg border border-[#c9b17a] bg-[#2a231c] p-3 text-sm">
            Progression requires attention. {pendingChoiceLabel(pending)} Resolve outstanding
            choices on Features or Spells before or after the next level.
          </p>
        ) : null}
        {preview ? (
          <BigButton
            onClick={() => {
              setHpGained(preview.hpAverage)
              setImprovementKind('increase')
              setAsiMode('plus-two')
              setAsiAbilityOne('')
              setAsiAbilityTwo('')
              setSelectedFeatId('')
              setFeatAbility('')
              setFeatPrerequisitesConfirmed(false)
              setLevelUpError(null)
              setDropCantrip('')
              setAddCantrip('')
              setLearnCantrip('')
              setLearnKnown(Array.from({ length: preview.additionalOrdinaryKnown }, () => ''))
              setLearnBook(Array.from({ length: preview.additionalSpellbookSpells }, () => ''))
              setDropKnown('')
              setAddKnown('')
              setLevelUpStep('preview')
              setChoiceMessage(null)
              setLevelUp(true)
            }}
          >
            Level up to {preview.to}
          </BigButton>
        ) : (
          <p className="text-sm">{state.identity.name} is level 20. No further checklist.</p>
        )}
        {state.progression.history.length ? (
          <div className="space-y-2 text-sm">
            <h3 className="text-lg">Historical levels</h3>
            {state.progression.history.map((record, i) => (
              <p key={`${record.level}-${i}`}>
                Level {record.level}
                {record.date ? ` · ${record.date}` : ''} · +{record.hpGained} HP
                {record.asi ? ` · ${record.asi}` : ''}
                {record.improvement?.kind === 'increase' ? ` · ${Object.entries(record.improvement.increases).map(([ability, amount]) => `+${amount} ${ABILITY_LABELS[ability as Ability]}`).join(', ')}` : ''}
                {record.improvement?.kind === 'feat' ? ` · Feat: ${featDefinition2014(record.improvement.featId)?.name ?? record.improvement.featId}` : ''}
                {record.notes ? ` · ${record.notes}` : ''}
              </p>
            ))}
          </div>
        ) : (
          <p className="text-sm panel-muted">No level-up records yet. This sheet starts at level {state.identity.level}.</p>
        )}
      </LayoutSection>

      {state.feats?.length ? (
        <div className="rounded-xl border border-[var(--line)] p-3">
          <h3 className="mb-2 text-lg font-semibold">Feats</h3>
          <p className="mb-2 text-xs panel-muted">Feat choices are recorded here; effects that require a live roll or resource change are not yet automated.</p>
          <ul className="space-y-2 text-sm">
            {state.feats.map((feat) => (
              <li key={`${feat.featId}-${feat.level}`}>
                <strong>{feat.name}</strong> · gained at level {feat.level}
                {feat.abilityIncrease ? ` · +1 ${ABILITY_LABELS[feat.abilityIncrease]}` : ''}
                {feat.prerequisite ? <p className="panel-muted">Prerequisite recorded: {feat.prerequisite}</p> : null}
                {feat.source ? <p className="panel-muted">Source: {feat.source}</p> : null}
                {feat.notes ? <p className="panel-muted">{feat.notes}</p> : null}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      <LayoutSection store={store} tab="character" id="currency">
        <p className="text-sm panel-muted">Unconfirmed. Enter coin as you count it.</p>
        <div className="grid grid-cols-5 gap-2">
          {(['pp', 'gp', 'ep', 'sp', 'cp'] as const).map((coin) => (
            <Field key={coin} label={coin.toUpperCase()}>
              <TextInput
                type="number"
                value={state.currency[coin]}
                onChange={(v) =>
                  store.patch((c) => ({
                    ...c,
                    currency: { ...c.currency, [coin]: Math.max(0, Number(v) || 0) },
                  }))
                }
              />
            </Field>
          ))}
        </div>
      </LayoutSection>

      <LayoutSection store={store} tab="character" id="resources">
        <p className="text-sm panel-muted">Limited-use magic items and extra abilities. Short-rest resources also return on a long rest.</p>
        {state.customResources.map((resource) => (
          <ResourceEditor key={resource.id} resource={resource} store={store} />
        ))}
        <BigButton
          tone="ink"
          onClick={() =>
            store.addResource({
              id: crypto.randomUUID(),
              name: 'New resource',
              max: 1,
              used: 0,
              recharge: 'long',
              notes: '',
            })
          }
        >
          Add a resource tracker
        </BigButton>
      </LayoutSection>

      <LayoutSection store={store} tab="character" id="equipment">
        <p className="text-sm">
          Attuned items: {attuned}/3{ruleset === 'dnd-5e-2014' ? ' (2014 limit)' : ''}.
        </p>
        <div className="rounded-lg border border-[#c9b17a] bg-[#f7efdc] p-3 text-sm">
          <p>
            Armour class is currently{' '}
            {state.overrides.ac ? `locked as an override (${state.ac})` : 'using the equipment formula'}.
          </p>
          <p className="mt-1">
            Equipped gear calculates as {store.acInfo.total}
            {store.acInfo.breakdown.length ? `: ${store.acInfo.breakdown.join('; ')}` : ''}.
          </p>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <BigButton
              tone="gold"
              onClick={() =>
                store.patch((c) => ({ ...c, overrides: { ...c.overrides, ac: true }, ac: c.ac }))
              }
            >
              Keep AC {state.ac}
            </BigButton>
            <BigButton
              tone="ink"
              onClick={() =>
                store.patch((c) => ({
                  ...c,
                  overrides: { ...c.overrides, ac: false },
                  ac: store.acInfo.total,
                }))
              }
            >
              Use equipment AC ({store.acInfo.total})
            </BigButton>
          </div>
          <Field label="AC value">
            <TextInput
              type="number"
              value={state.ac}
              onChange={(v) =>
                store.patch((c) => ({
                  ...c,
                  ac: Number(v) || 0,
                  overrides: { ...c.overrides, ac: true },
                }))
              }
            />
          </Field>
        </div>
        <DerivedOverride
          label="Speed"
          overridden={state.overrides.speed}
          value={state.speed}
          calculated={store.speedCalc}
          onToggle={(on, value) =>
            store.patch((c) => ({
              ...c,
              overrides: { ...c.overrides, speed: on },
              speed: on ? value : c.speed,
            }))
          }
        />
        <EquipmentCatalogPanel store={store} />
        {state.equipment.map((item) => (
          <EquipmentEditor key={item.id} item={item} store={store} />
        ))}
        <BigButton tone="ink" onClick={() => store.addEquipment(customInventoryItem('New item', crypto.randomUUID()))}>
          Add custom equipment
        </BigButton>
        <h3 className="pt-2 text-lg">Extra weapons</h3>
        {state.extraWeapons.map((weapon) => (
          <WeaponEditor key={weapon.id} weapon={weapon} store={store} />
        ))}
        <BigButton
          tone="ink"
          onClick={() =>
            store.addWeapon({
              id: crypto.randomUUID(),
              name: 'Weapon',
              attackBonus: '',
              damage: '',
              damageType: '',
              magicalBonus: 0,
              notes: '',
            })
          }
        >
          Add a weapon slot
        </BigButton>
      </LayoutSection>

      <LayoutSection store={store} tab="character" id="personality">
        <p className="text-sm italic">“{state.identity.belief}”</p>
        <p className="text-sm font-semibold">{state.identity.motto}</p>
        <Field label="Personality">
          <TextArea
            value={state.identity.personality}
            onChange={(personality) => store.patch((c) => ({ ...c, identity: { ...c.identity, personality } }))}
            rows={6}
          />
        </Field>
        <Field label="Ideals">
          <TextArea
            value={state.identity.ideals}
            onChange={(ideals) => store.patch((c) => ({ ...c, identity: { ...c.identity, ideals } }))}
          />
        </Field>
        <Field label="Bonds">
          <TextArea
            value={state.identity.bonds}
            onChange={(bonds) => store.patch((c) => ({ ...c, identity: { ...c.identity, bonds } }))}
          />
        </Field>
        <Field label="Flaws">
          <TextArea
            value={state.identity.flaws}
            onChange={(flaws) => store.patch((c) => ({ ...c, identity: { ...c.identity, flaws } }))}
          />
        </Field>
      </LayoutSection>

      <LayoutSection store={store} tab="character" id="backstory">
        <TextArea
          value={state.identity.backstory}
          onChange={(backstory) => store.patch((c) => ({ ...c, identity: { ...c.identity, backstory } }))}
          rows={8}
        />
      </LayoutSection>

      <LayoutSection store={store} tab="character" id="notes">
        <TextArea
          value={state.identity.notes}
          onChange={(notes) => store.patch((c) => ({ ...c, identity: { ...c.identity, notes } }))}
          rows={6}
        />
      </LayoutSection>

      {levelUp && preview ? (
        <Modal
          title={levelUpStep === 'choices' ? 'Outstanding choices' : `Level up to ${preview.to}`}
          onClose={() => setLevelUp(false)}
        >
          {levelUpStep === 'choices' ? (
            <div className="max-h-[70vh] space-y-3 overflow-y-auto text-sm">
              <p>
                This level is applied. Complete the required choices now, or finish later from Features. Progress is
                saved.
              </p>
              <ChoiceList
                choices={levelUpChoices}
                message={choiceMessage}
                onSelect={(featureId, optionIds) => store.selectFeatureChoice(featureId, optionIds)}
                onSelectSubclass={(subclassId) => store.selectSubclass(subclassId)}
                onMessage={setChoiceMessage}
              />
              <BigButton onClick={() => setLevelUp(false)}>
                {pending.requiredCount ? 'Finish remaining choices later' : 'Done'}
              </BigButton>
            </div>
          ) : (
          <div className="max-h-[70vh] space-y-3 overflow-y-auto text-sm">
            <p>Nothing is applied until you confirm.</p>
            <ul className="list-disc space-y-1 pl-5">
              <li>
                Hit Dice become {preview.hitDiceMax}d{preview.hitDie}
              </li>
              {preview.preparedLimit != null ? <li>Prepared spells: {preview.preparedLimit}</li> : null}
              {preview.cantrips != null ? <li>Cantrips known: {preview.cantrips}</li> : null}
              {preview.channelMax != null ? <li>Channel Divinity: {preview.channelMax}/rest</li> : null}
              {preview.flareMax != null ? <li>Warding Flare: {preview.flareMax} uses</li> : null}
              {preview.destroyUndead ? <li>Destroy Undead CR {preview.destroyUndead}</li> : null}
              {preview.spellSlots ? (
                <li>
                  Spell slots:{' '}
                  {([1, 2, 3, 4, 5, 6, 7, 8, 9] as const)
                    .filter((level) => preview.spellSlots![level].max > 0)
                    .map((level) => `L${level} ${preview.spellSlots![level].max}`)
                    .join(', ')}
                </li>
              ) : null}
              {preview.asi ? <li>Ability Score Improvement at this level</li> : null}
              {preview.features.map((feature) => (
                <li key={feature}>{feature}</li>
              ))}
            </ul>
            {preview.requiredPending.length || preview.invalidChoices.length ? (
              <p className="rounded-lg border border-[#c44532] p-2">
                {preview.requiredPending.length
                  ? `Required choice pending: ${preview.requiredPending.join('; ')}.`
                  : ''}
                {preview.invalidChoices.length
                  ? ` Invalid choice: ${preview.invalidChoices.join('; ')}.`
                  : ''}{' '}
                Resolve this on the Features tab before levelling up.
              </p>
            ) : null}
            {preview.upcomingChoices.length ? (
              <p className="rounded-lg border border-[#c9b17a] p-2">
                After this level you will need to choose: {preview.upcomingChoices.join('; ')}. Make those
                selections on the Features tab once the level is applied.
              </p>
            ) : null}
            {levelUpError ? <p className="rounded-lg border border-[#c44532] p-2">{levelUpError}</p> : null}
            <Field label={`HP gained (formula ${preview.hpFormula}; average ${preview.hpAverage})`}>
              <TextInput type="number" value={hpGained} onChange={(v) => setHpGained(Number(v) || 0)} />
            </Field>
            <p className="text-xs panel-muted">Enter the hit-die result plus your current Constitution modifier. If this level's improvement raises your Constitution modifier, the app applies the retroactive hit-point increase automatically.</p>
            {preview.asi ? (
              <div className="space-y-3 rounded-lg border border-[var(--line)] p-3">
                <h3 className="font-semibold">Ability Score Improvement</h3>
                <Field label="Choose how to use this improvement">
                  <select
                    className="w-full rounded-lg border border-[var(--line)] bg-[var(--panel)] p-2"
                    value={improvementKind}
                    onChange={(event) => setImprovementKind(event.target.value as 'increase' | 'feat')}
                  >
                    <option value="increase">Increase ability scores</option>
                    <option value="feat">Choose a feat</option>
                  </select>
                </Field>
                {improvementKind === 'increase' ? (
                  <>
                    <Field label="Ability score increase">
                      <select
                        className="w-full rounded-lg border border-[var(--line)] bg-[var(--panel)] p-2"
                        value={asiMode}
                        onChange={(event) => setAsiMode(event.target.value as 'plus-two' | 'plus-one-each')}
                      >
                        <option value="plus-two">+2 to one ability</option>
                        <option value="plus-one-each">+1 to each of two different abilities</option>
                      </select>
                    </Field>
                    <Field label="First ability">
                      <select
                        className="w-full rounded-lg border border-[var(--line)] bg-[var(--panel)] p-2"
                        value={asiAbilityOne}
                        onChange={(event) => setAsiAbilityOne(event.target.value as Ability | '')}
                      >
                        <option value="">Choose an ability</option>
                        {ABILITIES.map((ability) => (
                          <option key={ability} value={ability} disabled={state.abilities[ability] + (asiMode === 'plus-two' ? 2 : 1) > 20}>
                            {ABILITY_LABELS[ability]} ({state.abilities[ability]})
                          </option>
                        ))}
                      </select>
                    </Field>
                    {asiMode === 'plus-one-each' ? (
                      <Field label="Second ability">
                        <select
                          className="w-full rounded-lg border border-[var(--line)] bg-[var(--panel)] p-2"
                          value={asiAbilityTwo}
                          onChange={(event) => setAsiAbilityTwo(event.target.value as Ability | '')}
                        >
                          <option value="">Choose a different ability</option>
                          {ABILITIES.filter((ability) => ability !== asiAbilityOne).map((ability) => (
                            <option key={ability} value={ability} disabled={state.abilities[ability] + 1 > 20}>
                              {ABILITY_LABELS[ability]} ({state.abilities[ability]})
                            </option>
                          ))}
                        </select>
                      </Field>
                    ) : null}
                  </>
                ) : (
                  <>
                    <Field label="Feat">
                      <select
                        className="w-full rounded-lg border border-[var(--line)] bg-[var(--panel)] p-2"
                        value={selectedFeatId}
                        onChange={(event) => {
                          setSelectedFeatId(event.target.value)
                          setFeatAbility('')
                          setFeatPrerequisitesConfirmed(false)
                        }}
                      >
                        <option value="">Choose a feat</option>
                        {FEATS_2014_ALL.filter((feat) => !(state.feats ?? []).some((saved) => saved.featId === feat.id)).map((feat) => (
                          <option key={feat.id} value={feat.id}>{feat.name}</option>
                        ))}
                      </select>
                    </Field>
                    {selectedFeatId && featDefinition2014(selectedFeatId)?.manualChoicesRequired ? (
                      <p className="text-sm panel-muted">Required feat choices: {featDefinition2014(selectedFeatId)?.manualChoicesRequired}</p>
                    ) : null}
                    {selectedFeatId && featDefinition2014(selectedFeatId)?.prerequisite ? (
                      <p className="text-sm panel-muted">Prerequisite: {featDefinition2014(selectedFeatId)?.prerequisite}</p>
                    ) : null}
                    {selectedFeatId && featDefinition2014(selectedFeatId)?.abilityIncrease ? (
                      <Field label="Ability increased by this feat">
                        <select
                          className="w-full rounded-lg border border-[var(--line)] bg-[var(--panel)] p-2"
                          value={featAbility}
                          onChange={(event) => setFeatAbility(event.target.value as Ability | '')}
                        >
                          <option value="">Choose an ability</option>
                          {ABILITIES.filter((ability) => {
                            const allowed = featDefinition2014(selectedFeatId)?.abilityIncrease?.abilities
                            return allowed === 'any' || Boolean(allowed?.includes(ability))
                          }).map((ability) => (
                            <option key={ability} value={ability} disabled={state.abilities[ability] + 1 > 20}>
                              {ABILITY_LABELS[ability]} ({state.abilities[ability]})
                            </option>
                          ))}
                        </select>
                      </Field>
                    ) : null}
                    {selectedFeatId && featDefinition2014(selectedFeatId)?.manualPrerequisiteConfirmation ? (
                      <label className="flex items-start gap-2 text-sm">
                        <input
                          type="checkbox"
                          checked={featPrerequisitesConfirmed}
                          onChange={(event) => setFeatPrerequisitesConfirmed(event.target.checked)}
                        />
                        I confirm that this character meets the prerequisite shown above.
                      </label>
                    ) : null}
                  </>
                )}
                <Field label={selectedFeatId && featDefinition2014(selectedFeatId)?.manualChoicesRequired ? "Required feat choices" : "Notes / feat choices (optional)"}>
                  <TextArea value={asiNotes} onChange={setAsiNotes} rows={2} placeholder="Record any feat options or details to track manually." />
                </Field>
              </div>
            ) : null}
            {preview.additionalOrdinaryCantrips > 0 ? (
              <div className="space-y-2">
                <p className="text-sm">
                  This level grants one additional cantrip. Granted bonus cantrips do not use this slot.
                </p>
                <Field label="New cantrip this level">
                  <select
                    className="mt-1 w-full rounded-lg border border-[#c9b17a] bg-[#f7efdc] p-2"
                    value={learnCantrip}
                    onChange={(e) => setLearnCantrip(e.target.value)}
                  >
                    <option value="">Choose a cantrip</option>
                    {replacementCantrips
                      .filter((spell) => spell.id !== addCantrip)
                      .map((spell) => (
                        <option key={spell.id} value={spell.id}>
                          {spell.name}
                        </option>
                      ))}
                  </select>
                </Field>
              </div>
            ) : null}
            {preview.additionalOrdinaryKnown > 0 ? (
              <div className="space-y-2">
                <p className="text-sm">
                  This level grants {preview.additionalOrdinaryKnown} known{' '}
                  {preview.additionalOrdinaryKnown === 1 ? 'spell' : 'spells'} from the class list.
                </p>
                {learnKnown.map((value, index) => (
                  <Field key={`known-learn-${index}`} label={`New known spell ${index + 1}`}>
                    <select
                      className="mt-1 w-full rounded-lg border border-[#c9b17a] bg-[#f7efdc] p-2"
                      value={value}
                      onChange={(e) => {
                        const selectedSpell = e.currentTarget.value
                        setLearnKnown((current) => current.map((item, i) => (i === index ? selectedSpell : item)))
                      }}
                    >
                      <option value="">Choose a spell</option>
                      {replacementKnown
                        .filter(
                          (spell) =>
                            spell.id === value ||
                            (!learnKnown.includes(spell.id) && spell.id !== addKnown),
                        )
                        .map((spell) => (
                          <option key={spell.id} value={spell.id}>
                            {spell.name}
                          </option>
                        ))}
                    </select>
                  </Field>
                ))}
              </div>
            ) : null}
            {preview.additionalSpellbookSpells > 0 ? (
              <div className="space-y-2">
                <p className="text-sm">
                  This Wizard level grants {preview.additionalSpellbookSpells} spells of your choice for the spellbook.
                  These are class-learned, not found copies.
                </p>
                {learnBook.map((value, index) => (
                  <Field key={`book-learn-${index}`} label={`New spellbook spell ${index + 1}`}>
                    <select
                      className="mt-1 w-full rounded-lg border border-[#c9b17a] bg-[#f7efdc] p-2"
                      value={value}
                      onChange={(event) => {
                        const selectedSpell = event.currentTarget.value
                        setLearnBook((current) => current.map((item, i) => (i === index ? selectedSpell : item)))
                      }}
                    >
                      <option value="">Choose a spell</option>
                      {allLibrarySpells(state, caster?.listId)
                        .filter(
                          (spell) =>
                            spell.level > 0 &&
                            spell.level <= destinationPermitted &&
                            !(state.spellbookIds ?? []).includes(spell.id) &&
                            (spell.id === value || !learnBook.includes(spell.id)),
                        )
                        .map((spell) => (
                          <option key={spell.id} value={spell.id}>
                            {spell.name}
                          </option>
                        ))}
                    </select>
                  </Field>
                ))}
              </div>
            ) : null}
            {preview.replaceKnownSpellOnLevelUp && ordinaryKnown.length ? (
              <div className="space-y-2">
                <p className="text-sm">
                  You may also replace one known spell. Magical Secrets cannot be dropped this way. Leave both blank
                  to keep your current list.
                </p>
                <Field label="Known spell to replace">
                  <select
                    className="mt-1 w-full rounded-lg border border-[#c9b17a] bg-[#f7efdc] p-2"
                    value={dropKnown}
                    onChange={(e) => setDropKnown(e.target.value)}
                  >
                    <option value="">Keep current known spells</option>
                    {ordinaryKnown.map((id) => {
                      const spell = resolveSpell(state, id)
                      return (
                        <option key={id} value={id}>
                          {spell?.name ?? id}
                        </option>
                      )
                    })}
                  </select>
                </Field>
                {dropKnown ? (
                  <Field label="Replacement known spell">
                    <select
                      className="mt-1 w-full rounded-lg border border-[#c9b17a] bg-[#f7efdc] p-2"
                      value={addKnown}
                      onChange={(e) => setAddKnown(e.target.value)}
                    >
                      <option value="">Choose a spell</option>
                      {replacementKnown
                        .filter((spell) => !learnKnown.includes(spell.id))
                        .map((spell) => (
                          <option key={spell.id} value={spell.id}>
                            {spell.name}
                          </option>
                        ))}
                    </select>
                  </Field>
                ) : null}
              </div>
            ) : null}
            {preview.replaceCantripOnLevelUp && ordinaryCantrips.length ? (
              <div className="space-y-2">
                <p className="text-sm">
                  You may also replace one ordinary cantrip. Granted bonus cantrips cannot be dropped. Leave both blank
                  to keep your current cantrips.
                </p>
                <Field label="Cantrip to replace">
                  <select
                    className="mt-1 w-full rounded-lg border border-[#c9b17a] bg-[#f7efdc] p-2"
                    value={dropCantrip}
                    onChange={(e) => setDropCantrip(e.target.value)}
                  >
                    <option value="">Keep current cantrips</option>
                    {ordinaryCantrips.map((id) => {
                      const spell = resolveSpell(state, id)
                      return (
                        <option key={id} value={id}>
                          {spell?.name ?? id}
                        </option>
                      )
                    })}
                  </select>
                </Field>
                {dropCantrip ? (
                  <Field label="Replacement cantrip">
                    <select
                      className="mt-1 w-full rounded-lg border border-[#c9b17a] bg-[#f7efdc] p-2"
                      value={addCantrip}
                      onChange={(e) => setAddCantrip(e.target.value)}
                    >
                      <option value="">Choose a cantrip</option>
                      {replacementCantrips
                        .filter((spell) => spell.id !== learnCantrip)
                        .map((spell) => (
                          <option key={spell.id} value={spell.id}>
                            {spell.name}
                          </option>
                        ))}
                    </select>
                  </Field>
                ) : null}
              </div>
            ) : null}
            <Field label="Notes">
              <TextArea value={levelNotes} onChange={setLevelNotes} rows={2} />
            </Field>
            <BigButton
              disabled={preview.requiredPending.length > 0 || preview.invalidChoices.length > 0}
              onClick={() => {
                if (preview.additionalOrdinaryCantrips > 0 && !learnCantrip) {
                  setLevelUpError('Choose the additional cantrip this level grants.')
                  return
                }
                if (dropCantrip && !addCantrip) {
                  setLevelUpError('Choose a replacement cantrip, or leave the current list unchanged.')
                  return
                }
                if (preview.additionalOrdinaryKnown > 0 && learnKnown.some((id) => !id)) {
                  setLevelUpError(
                    `Choose the ${preview.additionalOrdinaryKnown} known spell${preview.additionalOrdinaryKnown === 1 ? '' : 's'} this level grants.`,
                  )
                  return
                }
                if (dropKnown && !addKnown) {
                  setLevelUpError('Choose a replacement known spell, or leave the current list unchanged.')
                  return
                }
                if (preview.additionalSpellbookSpells > 0 && learnBook.some((id) => !id)) {
                  setLevelUpError(
                    `Choose the ${preview.additionalSpellbookSpells} spellbook spell${preview.additionalSpellbookSpells === 1 ? '' : 's'} this level grants.`,
                  )
                  return
                }
                let improvement: AbilityImprovementSelection | undefined
                if (preview.asi) {
                  if (improvementKind === 'increase') {
                    if (!asiAbilityOne) {
                      setLevelUpError('Choose the ability score to increase.')
                      return
                    }
                    if (asiMode === 'plus-one-each') {
                      if (!asiAbilityTwo || asiAbilityTwo === asiAbilityOne) {
                        setLevelUpError('Choose two different abilities for the +1/+1 increase.')
                        return
                      }
                      improvement = { kind: 'increase', increases: { [asiAbilityOne]: 1, [asiAbilityTwo]: 1 } }
                    } else {
                      improvement = { kind: 'increase', increases: { [asiAbilityOne]: 2 } }
                    }
                  } else {
                    if (!selectedFeatId) {
                      setLevelUpError('Choose a feat.')
                      return
                    }
                    const definition = featDefinition2014(selectedFeatId)
                    if (definition?.abilityIncrease && !featAbility) {
                      setLevelUpError('Choose the ability increased by this feat.')
                      return
                    }
                    improvement = {
                      kind: 'feat',
                      featId: selectedFeatId,
                      ...(featAbility ? { abilityIncrease: featAbility } : {}),
                      ...(featPrerequisitesConfirmed ? { prerequisitesConfirmed: true } : {}),
                      ...(asiNotes.trim() ? { notes: asiNotes.trim() } : {}),
                    }
                  }
                }
                const result = store.confirmLevelUp({
                  hpGained,
                  asiNotes,
                  ...(improvement ? { improvement } : {}),
                  notes: levelNotes,
                  date: new Date().toISOString().slice(0, 10),
                  ...(learnCantrip ? { cantripLearn: learnCantrip } : {}),
                  ...(dropCantrip && addCantrip
                    ? { cantripReplace: { removeId: dropCantrip, addId: addCantrip } }
                    : {}),
                  ...(learnKnown.filter(Boolean).length ? { knownLearn: learnKnown.filter(Boolean) } : {}),
                  ...(learnBook.filter(Boolean).length ? { spellbookLearn: learnBook.filter(Boolean) } : {}),
                  ...(dropKnown && addKnown
                    ? { knownReplace: { removeId: dropKnown, addId: addKnown } }
                    : {}),
                })
                if (!result.ok) {
                  setLevelUpError(result.errors[0] ?? 'Could not apply this level.')
                  return
                }
                const after = pendingChoiceSummary(result.state, ruleset)
                if (after.items.some((item) => item.kind === 'required' || item.kind === 'invalid')) {
                  setLevelUpStep('choices')
                  return
                }
                setLevelUp(false)
              }}
            >
              Confirm level {preview.to}
            </BigButton>
          </div>
          )}
        </Modal>
      ) : null}
    </div>
  )
}

function AbilityEditor({ ability, store }: { ability: Ability; store: CharacterStore }) {
  const { state } = store
  const [draftScore, setDraftScore] = useState(String(state.abilities[ability]))
  useEffect(() => setDraftScore(String(state.abilities[ability])), [state.abilities[ability]])
  const calculated = abilityModifier(state.abilities[ability])
  const overridden = Boolean(state.overrides.abilityMods[ability])
  const shown = overridden && state.abilityModOverrides[ability] != null ? state.abilityModOverrides[ability] : calculated
  return (
    <div className="rounded-lg border border-[#c9b17a] bg-[#f7efdc] p-2 text-center text-[#24190f]">
      <p className="text-xs font-semibold uppercase">{ABILITY_LABELS[ability]}</p>
      <TextInput
        type="number"
        value={draftScore}
        onChange={setDraftScore}
        onBlur={() => {
          const nextScore = Number(draftScore)
          if (!Number.isInteger(nextScore) || nextScore < 1 || nextScore > 30) {
            setDraftScore(String(state.abilities[ability]))
            return
          }
          if (nextScore === state.abilities[ability]) return
          store.patch((c) => {
            const racialBonus = c.racialAbilityBonuses?.[ability] ?? 0
            const baseAbilityScores = c.baseAbilityScores
              ? { ...c.baseAbilityScores }
              : Object.fromEntries(ABILITIES.map((id) => [
                  id,
                  c.abilities[id] - (c.racialAbilityBonuses?.[id] ?? 0),
                ])) as Record<Ability, number>
            baseAbilityScores[ability] = nextScore - racialBonus
            const updated = {
              ...c,
              abilities: { ...c.abilities, [ability]: nextScore },
              baseAbilityScores,
            }
            return ability === 'con'
              ? adjustHitPointsForConstitutionChange(updated, c.abilities.con, nextScore)
              : updated
          })
        }}
      />
      <p className="mt-1 text-lg font-semibold">{formatMod(shown ?? 0)}</p>
      <OverrideBadge
        overridden={overridden}
        onReset={() =>
          store.patch((c) => ({
            ...c,
            overrides: { ...c.overrides, abilityMods: { ...c.overrides.abilityMods, [ability]: false } },
          }))
        }
      />
      <button
        type="button"
        className="mt-1 min-h-11 text-sm underline"
        onClick={() =>
          store.patch((c) => ({
            ...c,
            overrides: { ...c.overrides, abilityMods: { ...c.overrides.abilityMods, [ability]: true } },
            abilityModOverrides: { ...c.abilityModOverrides, [ability]: shown ?? calculated },
          }))
        }
      >
        Override modifier
      </button>
    </div>
  )
}
function DerivedOverride({
  label,
  overridden,
  value,
  calculated,
  onToggle,
}: {
  label: string
  overridden: boolean
  value: number
  calculated: number
  onToggle: (on: boolean, value: number) => void
}) {
  return (
    <div className="rounded-lg border border-[#c9b17a] p-3">
      <div className="flex items-center justify-between">
        <span className="text-sm font-semibold">{label}</span>
        <OverrideBadge overridden={overridden} onReset={() => onToggle(false, calculated)} />
      </div>
      <p className="text-xs panel-muted">Calculated {formatMod(calculated)}</p>
      <div className="mt-2 flex gap-2">
        <TextInput
          type="number"
          value={value}
          onChange={(v) => onToggle(true, Number(v) || 0)}
        />
      </div>
    </div>
  )
}

function EquipmentEditor({ item, store }: { item: Equipment; store: CharacterStore }) {
  const update = (patch: Partial<Equipment>) => store.updateEquipment({ ...item, ...patch })
  return (
    <details className="rounded-lg border border-[#c9b17a] bg-[#f7efdc]">
      <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between px-3">
        <span>
          {inventoryDisplayName(item)} · ×{item.quantity} {item.equipped ? '· Equipped' : '· Unequipped'}
          {itemSupportsEnhancement(item.category) ? ` · ${enhancementLabel(item.magicalBonus)}` : ''}
          {item.attuned ? ' · Attuned' : ''} · {inventoryOriginLabel(item)}
        </span>
      </summary>
      <div className="space-y-2 border-t border-[#c9b17a] p-3">
        <p className="text-sm panel-muted">{inventoryOriginLabel(item)}. Editing this row does not change the catalogue.</p>
        {item.costLabel || item.weightLabel ? (
          <p className="text-sm">
            {item.costLabel ? `Cost ${item.costLabel}. ` : ''}
            {item.weightLabel ? `Weight ${item.weightLabel}.` : ''}
          </p>
        ) : null}
        <Field label="Name">
          <TextInput value={item.name} onChange={(name) => update({ name })} />
        </Field>
        <label className="flex min-h-12 items-center gap-2">
          <input type="checkbox" checked={item.equipped} onChange={(e) => update({ equipped: e.target.checked })} />
          Equipped
        </label>
        <Field label="Category">
          <select
            className="min-h-12 w-full rounded-lg border border-[#c9b17a] bg-[#fff8ea]"
            value={item.category}
            onChange={(e) => update({ category: e.target.value as Equipment['category'] })}
          >
            <option value="weapon">Weapon</option>
            <option value="armor">Armor</option>
            <option value="shield">Shield</option>
            <option value="wondrous">Wondrous / magical</option>
            <option value="consumable">Consumable</option>
            <option value="treasure">Treasure</option>
            <option value="other">Other</option>
          </select>
        </Field>
        <div className="grid grid-cols-3 gap-2">
          <Field label="Quantity">
            <TextInput type="number" value={item.quantity} onChange={(v) => update({ quantity: Math.max(0, Number(v) || 0) })} />
          </Field>
          <Field label="Charges">
            <TextInput type="number" value={item.charges} onChange={(v) => update({ charges: Math.max(0, Number(v) || 0) })} />
          </Field>
          <Field label="Max charges">
            <TextInput type="number" value={item.maxCharges} onChange={(v) => update({ maxCharges: Math.max(0, Number(v) || 0) })} />
          </Field>
        </div>
        <label className="flex min-h-12 items-center gap-2">
          <input
            type="checkbox"
            checked={item.attunementRequired}
            onChange={(e) => update({ attunementRequired: e.target.checked })}
          />
          Requires attunement
        </label>
        <label className="flex min-h-12 items-center gap-2">
          <input type="checkbox" checked={item.attuned} onChange={(e) => update({ attuned: e.target.checked })} />
          Currently attuned
        </label>
        <Field
          label="Enhancement modifier"
          hint={
            itemSupportsEnhancement(item.category)
              ? 'Normal is 0. This value belongs to this inventory copy and is used by the item’s own calculations.'
              : 'This item has no enhancement calculation. Leave this at 0 unless you are recording a special case.'
          }
        >
          <TextInput
            type="number"
            value={item.magicalBonus}
            onChange={(v) => update({ magicalBonus: Number(v) || 0 })}
          />
        </Field>
        {itemSupportsEnhancement(item.category) ? (
          <p className="text-sm">Modifier: {enhancementLabel(item.magicalBonus)}</p>
        ) : null}
        {item.category === 'weapon' ? (
          <>
            <Field label="Weapon range">
              <select
                className="min-h-12 w-full rounded-lg border border-[#c9b17a] bg-[#fff8ea]"
                value={item.weaponRange ?? ''}
                onChange={(e) =>
                  update({ weaponRange: e.target.value === 'melee' || e.target.value === 'ranged' ? e.target.value : null })
                }
              >
                <option value="">Not recorded</option>
                <option value="melee">Melee</option>
                <option value="ranged">Ranged</option>
              </select>
            </Field>
            <Field label="Finesse">
              <select
                className="min-h-12 w-full rounded-lg border border-[#c9b17a] bg-[#fff8ea]"
                value={item.weaponFinesse == null ? '' : item.weaponFinesse ? 'yes' : 'no'}
                onChange={(e) =>
                  update({
                    weaponFinesse: e.target.value === 'yes' ? true : e.target.value === 'no' ? false : null,
                  })
                }
              >
                <option value="">Not recorded</option>
                <option value="no">No</option>
                <option value="yes">Yes</option>
              </select>
            </Field>
            <Field label="Weapon training">
              <select
                className="min-h-12 w-full rounded-lg border border-[#c9b17a] bg-[#fff8ea]"
                value={item.weaponTraining ?? ''}
                onChange={(e) =>
                  update({
                    weaponTraining: e.target.value === 'simple' || e.target.value === 'martial' ? e.target.value : null,
                  })
                }
              >
                <option value="">Not recorded</option>
                <option value="simple">Simple</option>
                <option value="martial">Martial</option>
              </select>
            </Field>
            <Field label="Specific proficiency id">
              <TextInput
                value={item.weaponProficiencyId ?? ''}
                onChange={(weaponProficiencyId) => update({ weaponProficiencyId: weaponProficiencyId.trim() || null })}
              />
            </Field>
            <p className="text-sm panel-muted">
              Attack and damage use these properties. Thrown, reach, versatile, and two-handed use are not stored.
            </p>
          </>
        ) : null}
        <Field label="Damage">
          <TextInput value={item.damage} onChange={(damage) => update({ damage })} />
        </Field>
        <Field label="Damage type">
          <TextInput value={item.damageType} onChange={(damageType) => update({ damageType })} />
        </Field>
        <Field label="Description">
          <TextArea value={item.description} onChange={(description) => update({ description })} />
        </Field>
        <Field label="Notes">
          <TextArea value={item.notes} onChange={(notes) => update({ notes })} rows={2} />
        </Field>
        <BigButton tone="danger" onClick={() => store.removeEquipment(item.id)}>
          Remove
        </BigButton>
      </div>
    </details>
  )
}

function ResourceEditor({ resource, store }: { resource: CustomResource; store: CharacterStore }) {
  const left = resource.max - resource.used
  const update = (patch: Partial<CustomResource>) => store.updateResource({ ...resource, ...patch })
  return (
    <details className="rounded-lg border border-[#c9b17a] bg-[#f7efdc]">
      <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between px-3">
        <span>
          {resource.name} · {left}/{resource.max} · {resource.recharge}
        </span>
      </summary>
      <div className="space-y-2 border-t border-[#c9b17a] p-3">
        <Field label="Name">
          <TextInput value={resource.name} onChange={(name) => update({ name })} />
        </Field>
        <div className="grid grid-cols-2 gap-2">
          <Field label="Maximum">
            <TextInput type="number" value={resource.max} onChange={(v) => update({ max: Math.max(0, Number(v) || 0) })} />
          </Field>
          <Field label="Used">
            <TextInput type="number" value={resource.used} onChange={(v) => update({ used: Math.max(0, Number(v) || 0) })} />
          </Field>
        </div>
        <Field label="Recharge">
          <select
            className="min-h-12 w-full rounded-lg border border-[#c9b17a] bg-[#fff8ea]"
            value={resource.recharge}
            onChange={(e) => update({ recharge: e.target.value as ResourceRecharge })}
          >
            <option value="short">Short rest</option>
            <option value="long">Long rest</option>
            <option value="dawn">Dawn</option>
            <option value="manual">Manual only</option>
          </select>
        </Field>
        <Field label="Notes">
          <TextArea value={resource.notes} onChange={(notes) => update({ notes })} rows={2} />
        </Field>
        <div className="grid grid-cols-2 gap-2">
          <BigButton
            tone="ember"
            disabled={left <= 0}
            onClick={() => update({ used: Math.min(resource.max, resource.used + 1) })}
          >
            Spend
          </BigButton>
          <BigButton tone="ink" disabled={resource.used <= 0} onClick={() => update({ used: Math.max(0, resource.used - 1) })}>
            Restore one
          </BigButton>
        </div>
        <BigButton tone="danger" onClick={() => store.removeResource(resource.id)}>
          Remove tracker
        </BigButton>
      </div>
    </details>
  )
}

function WeaponEditor({ weapon, store }: { weapon: ExtraWeapon; store: CharacterStore }) {
  const update = (patch: Partial<ExtraWeapon>) => store.updateWeapon({ ...weapon, ...patch })
  return (
    <div className="space-y-2 rounded-lg border border-[#c9b17a] p-3">
      <Field label="Name">
        <TextInput value={weapon.name} onChange={(name) => update({ name })} />
      </Field>
      <Field label="Attack bonus">
        <TextInput value={weapon.attackBonus} onChange={(attackBonus) => update({ attackBonus })} />
      </Field>
      <div className="grid grid-cols-2 gap-2">
        <Field label="Damage">
          <TextInput value={weapon.damage} onChange={(damage) => update({ damage })} />
        </Field>
        <Field label="Type">
          <TextInput value={weapon.damageType} onChange={(damageType) => update({ damageType })} />
        </Field>
      </div>
      <Field label="Magical bonus">
        <TextInput
          type="number"
          value={weapon.magicalBonus}
          onChange={(v) => update({ magicalBonus: Number(v) || 0 })}
        />
      </Field>
      <Field label="Notes">
        <TextArea value={weapon.notes} onChange={(notes) => update({ notes })} rows={2} />
      </Field>
      <BigButton tone="danger" onClick={() => store.removeWeapon(weapon.id)}>
        Remove weapon
      </BigButton>
    </div>
  )
}
