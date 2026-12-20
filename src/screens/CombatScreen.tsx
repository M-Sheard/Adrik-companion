import { useState, type ReactNode } from 'react'
import { ClassResourceControl } from '../components/ClassResourceControl.tsx'
import { parseAttackBonus } from '../logic/dice.ts'
import { useDiceSession } from '../components/useDiceSession.ts'
import { SpellDetail } from '../components/SpellDetail.tsx'
import { LayoutSection } from '../components/LayoutSection.tsx'
import { BigButton, Modal, OverrideBadge, Panel, Pip, TextInput } from '../components/ui.tsx'
import { resolveSpell } from '../data/spellLibrary.ts'
import type { CharacterStore } from '../hooks/useCharacter.ts'
import {
  concentrationSaveDc,
  effectiveAbilityMod,
  effectiveInitiative,
  effectiveMaxHp,
  effectiveProficiency,
  effectiveSpellAttack,
  effectiveSpellSaveDc,
  effectiveSpeed,
  formatMod,
  lightbringerAttackBonus,
  lightbringerDamageBonus,
  passivePerception,
  preparedSpellLimit,
} from '../logic/calculations.ts'
import { interpretDeathSave, type RollResult } from '../logic/dice.ts'
import { remainingSlots } from '../logic/resources.ts'
import { createdUnusedSlots } from '../logic/classEngine/sorcererFont.ts'
import {
  characterEffectiveAc,
  characterSavingThrowBonus,
  characterSavingThrowProficient,
  engineFeatures,
  engineSpellcastingView,
  listCharacterResources,
} from '../logic/classAutomation.ts'
import { isLightDomain, isSpellcaster } from '../logic/identity.ts'
import { cantripCount, cantripLimit, domainSpells, preparedCount } from '../logic/spellbook.ts'
import type { Ability, ActionEconomy, LibrarySpell } from '../types.ts'
import { ABILITIES, ABILITY_LABELS, CONDITIONS, EXHAUSTION_EFFECTS, SPELL_SLOT_LEVELS } from '../types.ts'

const ACTION_KEYS: { key: keyof ActionEconomy; label: string }[] = [
  { key: 'action', label: 'Action' },
  { key: 'bonusAction', label: 'Bonus' },
  { key: 'reaction', label: 'Reaction' },
  { key: 'movement', label: 'Move' },
  { key: 'objectInteraction', label: 'Object' },
]

export function CombatScreen({ store }: { store: CharacterStore }) {
  const { state, ruleset, rulesetLabel, rulesetLimitation } = store
  const dice = useDiceSession()
  const [amount, setAmount] = useState(1)
  const [tempAmount, setTempAmount] = useState(5)
  const lastRoll = dice.history[0] ?? null
  const [effectName, setEffectName] = useState('')
  const [openSpell, setOpenSpell] = useState<LibrarySpell | null>(null)
  const [abilityModal, setAbilityModal] = useState<Ability | null>(null)
  const [feature, setFeature] = useState<string | null>(null)
  const [criticalHit, setCriticalHit] = useState(false)
  const [tempChoice, setTempChoice] = useState(false)
  const maxHp = effectiveMaxHp(state, ruleset)
  const hpRatio = maxHp > 0 ? state.currentHp / maxHp : 0
  const bar = hpRatio <= 0.25 ? 'hp-low' : hpRatio <= 0.5 ? 'hp-mid' : 'hp-ok'
  const lightbringer = state.equipment.find((e) => e.id === 'lightbringer')
  const dragonguard = state.equipment.find((e) => e.id === 'dragonguard')
  const shield = state.equipment.find((e) => e.id === 'shield')
  const dying = state.currentHp <= 0
  const prof = effectiveProficiency(state)
  const classResources = listCharacterResources(state, ruleset)
  const engineView = engineSpellcastingView(state, ruleset)
  const caster = engineView?.kind === 'caster' ? engineView : null
  const grantedCantripIds = engineView?.grantedCantripIds ?? []
  const engineFeatureList = engineFeatures(state, ruleset)
  const isKnownCaster = caster?.collection.kind === 'known'
  const preparedIds = isKnownCaster
    ? [...(caster?.ordinaryKnownIds ?? []), ...(caster?.magicalSecretsIds ?? [])]
    : (caster?.ordinaryPreparedIds ?? state.preparedSpellIds)
  const prepared = preparedIds
    .map((id) => resolveSpell(state, id))
    .filter((spell): spell is LibrarySpell => Boolean(spell))
  const domain = (caster?.alwaysPreparedIds ?? domainSpells(state, ruleset).map((spell) => spell.id))
    .map((id) => resolveSpell(state, id))
    .filter((spell): spell is LibrarySpell => Boolean(spell))
  const cantripIds = [...new Set([...(state.knownCantripIds ?? []), ...grantedCantripIds])]
  const cantrips = cantripIds
    .map((id) => resolveSpell(state, id))
    .filter((spell): spell is LibrarySpell => Boolean(spell))
  const preparedCap = isKnownCaster
    ? (caster?.ordinaryKnownLimit ?? 0)
    : (caster?.preparedLimit ?? preparedSpellLimit(state, ruleset))
  const preparedUsed = isKnownCaster
    ? (caster?.ordinaryKnownCount ?? 0)
    : (caster?.ordinaryPreparedCount ?? preparedCount(state, ruleset))
  const cantripCap = caster?.cantripLimit ?? cantripLimit(state, ruleset)
  const cantripUsed = caster
    ? (state.knownCantripIds ?? []).filter((id) => !(caster.grantedCantripIds ?? []).includes(id)).length
    : cantripCount(state)
  const showSpellShortcuts =
    cantrips.length || domain.length || prepared.length || Boolean(caster) || isLightDomain(state, ruleset)

  return (
    <div className="flex flex-col gap-4">
      <header className="px-1">
        <h1 className="text-3xl text-[var(--ink)]">{state.identity.name}</h1>
        <p className="text-[var(--muted)]">
          {state.identity.race} · Level {state.identity.level} {state.identity.className}
          {state.identity.subclass ? ` · ${state.identity.subclass}` : ''} · {rulesetLabel}
        </p>
        <p className="text-sm text-[var(--gold)]">Proficiency {formatMod(prof)}</p>
      </header>

      <LayoutSection store={store} tab="combat" id="vitals">
      <Panel>
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-[#6a563d]">Hit points</p>
            <p className="font-[Palatino,Georgia,serif] text-5xl leading-none">
              {state.currentHp}
              <span className="text-2xl text-[#6a563d]">/{maxHp}</span>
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
        {state.currentHp === 0 || hpRatio <= 0.25 ? (
          <p className="mt-2 text-sm font-semibold text-[#8a2420]">
            {state.currentHp === 0
              ? `${state.identity.name} is at 0 hit points.`
              : 'Hit points are low.'}
          </p>
        ) : null}
        <div className="mt-3 grid grid-cols-3 gap-2">
          <Stat label="AC" value={String(characterEffectiveAc(state, ruleset))} note={<OverrideBadge overridden={state.overrides.ac} />} />
          <Stat label="Speed" value={`${effectiveSpeed(state)} ft`} />
          <Stat label="Initiative" value={formatMod(effectiveInitiative(state))} />
        </div>
        {state.overrides.ac ? (
          <p className="mt-2 text-sm panel-muted">
            Confirmed AC {state.ac}. Gear calculates as {store.acInfo.total} ({store.acInfo.breakdown.join(', ')}).
          </p>
        ) : null}

        <p className="mt-3 text-xs font-semibold uppercase tracking-wide text-[#6a563d]">Damage or heal amount</p>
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
            Concentration save DC {concentrationSaveDc(amount)} if this damage is taken (2014: DC 10 or half damage).
          </p>
        ) : null}
        {dying ? (
          <label className="mt-2 flex min-h-12 items-center gap-2 text-sm">
            <input type="checkbox" checked={criticalHit} onChange={(e) => setCriticalHit(e.target.checked)} />
            Critical hit (two failed death saves at 0 HP)
          </label>
        ) : null}
        <div className="mt-3 grid grid-cols-2 gap-2">
          <BigButton
            tone="danger"
            disabled={amount <= 0}
            onClick={() => {
              store.damage(amount, { critical: dying && criticalHit })
              setCriticalHit(false)
            }}
          >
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
        <p className="text-sm panel-muted">2014: temporary HP do not stack. Keep the current amount or replace it.</p>
        <TextInput type="number" value={tempAmount} onChange={(v) => setTempAmount(Number(v) || 0)} />
        <div className="mt-2">
          <BigButton
            tone="ink"
            disabled={tempAmount <= 0}
            onClick={() => {
              if (state.tempHp > 0) setTempChoice(true)
              else store.addTempHp(tempAmount, 'replace')
            }}
          >
            Gain temporary HP
          </BigButton>
        </div>
      </Panel>
      </LayoutSection>
      {tempChoice ? (
        <Modal title="Temporary hit points" onClose={() => setTempChoice(false)}>
          <p className="text-sm">Current temporary HP: {state.tempHp}. Incoming: {tempAmount}.</p>
          <div className="mt-3 grid gap-2">
            <BigButton
              onClick={() => {
                store.addTempHp(tempAmount, 'replace')
                setTempChoice(false)
              }}
            >
              Replace with {tempAmount}
            </BigButton>
            <BigButton
              tone="ink"
              onClick={() => {
                store.addTempHp(tempAmount, 'keep')
                setTempChoice(false)
              }}
            >
              Keep {state.tempHp}
            </BigButton>
          </div>
        </Modal>
      ) : null}

      {dying ? (
        <LayoutSection store={store} tab="combat" id="deathSaves">
          <DeathSavesPanel store={store} />
        </LayoutSection>
      ) : null}

      {rulesetLimitation ? (
        <p className="rounded-xl border border-[#a07d2c] bg-[#2a231c] p-3 text-sm">{rulesetLimitation}</p>
      ) : null}

      {state.pactMagicUsage ? (
      <LayoutSection store={store} tab="combat" id="pactMagic">
      <Panel>
        <div className="flex items-center justify-between gap-2">
          <span className="text-sm">
            {state.pactMagicUsage.max - state.pactMagicUsage.used}/{state.pactMagicUsage.max} · level{' '}
            {state.pactMagicUsage.slotLevel}
          </span>
        </div>
        <p className="mt-2 text-sm panel-muted">
          These slots are independent of the 1st–9th-level table. They return when you finish a short or long rest.
        </p>
        {classResources.find((r) => r.id === 'warlock-eldritch-master') ? (
          <div className="mt-2">
            <BigButton
              tone="gold"
              disabled={
                (classResources.find((r) => r.id === 'warlock-eldritch-master')?.remaining ?? 0) <= 0 ||
                state.pactMagicUsage.used <= 0
              }
              onClick={() => store.useEldritchMaster()}
            >
              Eldritch Master (1 min · regain all Pact slots)
            </BigButton>
          </div>
        ) : null}
        <div className="mt-3 flex flex-wrap gap-2">
          {Array.from({ length: state.pactMagicUsage.max }, (_, i) => {
            const remaining = state.pactMagicUsage!.max - state.pactMagicUsage!.used
            return (
              <Pip
                key={i}
                filled={i < remaining}
                label={i < remaining ? 'Spend a Pact Magic slot' : 'Restore a Pact Magic slot'}
                onClick={() => (i < remaining ? store.spendPact() : store.restorePact())}
              />
            )
          })}
        </div>
      </Panel>
      </LayoutSection>
      ) : null}

      {isSpellcaster(state, ruleset) ||
      SPELL_SLOT_LEVELS.some((level) => state.spellSlots[level].max > 0 || createdUnusedSlots(state, level) > 0) ? (
      <LayoutSection store={store} tab="combat" id="spellSlots">
      <Panel>
        <div className="flex items-center justify-end gap-2">
          <span className="text-sm">
            {isKnownCaster ? 'Known' : 'Prepared'} {preparedUsed}/{preparedCap ?? 0}
          </span>
        </div>
        <div className="mt-3 space-y-3">
          {SPELL_SLOT_LEVELS.filter(
            (level) => state.spellSlots[level].max > 0 || createdUnusedSlots(state, level) > 0,
          ).map((level) => {
            const remaining = remainingSlots(state.spellSlots, level)
            const created = createdUnusedSlots(state, level)
            const row = state.spellSlots[level]
            return (
              <div key={level}>
                <div className="mb-1 flex justify-between text-sm">
                  <span>Level {level}</span>
                  <span>
                    {remaining}/{row.max}
                    {created > 0 ? ` + ${created} created` : ''}
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {Array.from({ length: row.max }, (_, i) => (
                    <Pip
                      key={i}
                      filled={i < remaining}
                      label={i < remaining ? `Spend a level ${level} slot` : `Restore a level ${level} slot`}
                      onClick={() => (i < remaining ? store.spendSlot(level, 'ordinary') : store.restoreSlot(level))}
                    />
                  ))}
                  {Array.from({ length: created }, (_, i) => (
                    <Pip
                      key={`created-${i}`}
                      filled
                      label={`Spend a created level ${level} slot`}
                      onClick={() => store.spendSlot(level, 'created')}
                    />
                  ))}
                </div>
              </div>
            )
          })}
        </div>
      </Panel>
      </LayoutSection>
      ) : null}

      <LayoutSection store={store} tab="combat" id="abilities">
      <Panel>
        <div className="mt-2 grid grid-cols-3 gap-2">
          {ABILITIES.map((ability) => {
            const score = state.abilities[ability]
            const mod = effectiveAbilityMod(state, ability)
            return (
              <button
                key={ability}
                type="button"
                onClick={() => setAbilityModal(ability)}
                className="panel min-h-20 p-2 text-center"
              >
                <p className="text-[11px] font-semibold uppercase tracking-wide text-[#6a563d]">{ABILITY_LABELS[ability]}</p>
                <p className="text-xl">{score}</p>
                <p className="text-sm">{formatMod(mod)}</p>
              </button>
            )
          })}
        </div>
      </Panel>
      </LayoutSection>

      <LayoutSection store={store} tab="combat" id="saves">
      <Panel>
        <div className="mt-2 grid grid-cols-2 gap-2">
          {ABILITIES.map((ability) => {
            const bonus = characterSavingThrowBonus(state, ruleset, ability)
            const proficient = characterSavingThrowProficient(state, ruleset, ability)
            return (
              <BigButton
                key={ability}
                tone={proficient ? 'gold' : 'ink'}
                onClick={() =>
                  dice.requestRoll({
                    requesterId: `save-${ability}`,
                    category: 'saving-throw',
                    count: 1,
                    sides: 20,
                    modifier: bonus,
                    label: `${ABILITY_LABELS[ability]} save`,
                    context: 'This shows the save total. It does not decide the save’s effect.',
                  })
                }
              >
                {ABILITY_LABELS[ability]} {formatMod(bonus)}
                {proficient ? ' · Prof' : ''}
              </BigButton>
            )
          })}
        </div>
      </Panel>
      </LayoutSection>

      <LayoutSection store={store} tab="combat" id="combatStats">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        <Stat label="Proficiency" value={formatMod(prof)} />
        {isSpellcaster(state, ruleset) ? (
          <Stat label="Spell save DC" value={String(effectiveSpellSaveDc(state, ruleset))} />
        ) : null}
        {isSpellcaster(state, ruleset) ? (
          <Stat label="Spell attack" value={formatMod(effectiveSpellAttack(state, ruleset))} />
        ) : null}
        <Stat label="Passive Perception" value={String(passivePerception(state))} />
        {lightbringer ? (
          <Stat
            label={lightbringer.name}
            value={`${formatMod(lightbringerAttackBonus(state))} / ${lightbringer.damage}${formatMod(lightbringerDamageBonus(state))}`}
          />
        ) : null}
      </div>
      <p className="px-1 text-xs panel-muted">
        Passive Perception is 10 + Wisdom modifier
        {state.skillProficiency.perception ? ' + proficiency' : ' (Perception proficiency unconfirmed)'}.
      </p>
      {lastRoll ? (
        <p className="panel p-3 font-[Palatino,Georgia,serif] text-3xl">
          {lastRoll.total}
          <span className="block text-sm font-sans font-normal panel-muted">          {lastRoll.detail}</span>
        </p>
      ) : null}
      </LayoutSection>

      {classResources.length ? (
      <LayoutSection store={store} tab="combat" id="classResources">
      <Panel>
        <div className="mt-3 grid gap-3">
          {classResources.map((resource) => (
          <div key={resource.id} className="rounded-lg border border-[#c9b17a] p-3">
            <ClassResourceControl
              store={store}
              resource={resource}
              compact
              onWhatItDoes={() => setFeature(resource.id)}
            />
          </div>
          ))}
        </div>
      </Panel>
      </LayoutSection>
      ) : null}

      <LayoutSection store={store} tab="combat" id="concentration">
      <Panel>
        {state.concentration.active ? (
          <>
            <p className="text-lg font-semibold">{state.concentration.spellName || 'Concentrating'}</p>
            <p className="text-sm">If damaged, Constitution save DC 10 or half the damage, whichever is higher.</p>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <BigButton
                tone="gold"
                onClick={() =>
                  dice.requestRoll({
                    requesterId: 'concentration-save',
                    category: 'saving-throw',
                    count: 1,
                    sides: 20,
                    modifier: characterSavingThrowBonus(state, ruleset, 'con'),
                    label: 'Constitution (concentration)',
                    context: 'Constitution save, DC 10 or half the damage, whichever is higher. The roller does not drop concentration.',
                  })
                }
              >
                Roll concentration save
              </BigButton>
              <BigButton tone="danger" onClick={store.dropConcentration}>
                Drop concentration
              </BigButton>
            </div>
          </>
        ) : (
          <p className="text-sm panel-muted">Not concentrating.</p>
        )}
        {state.effects.length ? (
          <ul className="mt-3 list-disc space-y-1 pl-5 text-sm">
            {state.effects.map((effect) => (
              <li key={effect.id}>
                {effect.name}
                {effect.expired ? ' (expired)' : ''}
                {effect.remainingTurns != null ? ` · ${effect.remainingTurns} turns` : ''}
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-sm panel-muted">No extra tracked effects.</p>
        )}
        {state.conditions.length ? (
          <p className="mt-2 text-sm">Conditions: {state.conditions.join(', ')}</p>
        ) : (
          <p className="mt-2 text-sm panel-muted">No conditions.</p>
        )}
      </Panel>
      </LayoutSection>

      <LayoutSection store={store} tab="combat" id="attacks">
      <Panel>
        {lightbringer ? (
          <>
            <h3 className="mt-1 text-2xl">{lightbringer.name}</h3>
            <p className="text-sm">
              Attack {formatMod(lightbringerAttackBonus(state))} · Damage {lightbringer.damage}
              {formatMod(lightbringerDamageBonus(state))} {lightbringer.damageType} · Magical +{lightbringer.magicalBonus}
            </p>
            <p className="mt-2 text-sm">{lightbringer.description}</p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <BigButton
                tone="ember"
                onClick={() =>
                  dice.requestRoll({
                    requesterId: 'lightbringer-attack',
                    category: 'attack',
                    count: 1,
                    sides: 20,
                    modifier: lightbringerAttackBonus(state),
                    label: lightbringer.name,
                    context: 'This rolls the attack. It does not decide a hit or roll damage.',
                  })
                }
              >
                Roll attack
              </BigButton>
              {caster || isLightDomain(state, ruleset) ? (
                <BigButton
                  tone="ink"
                  onClick={() =>
                    dice.requestRoll({
                      requesterId: 'spell-attack',
                      category: 'attack',
                      count: 1,
                      sides: 20,
                      modifier: effectiveSpellAttack(state, ruleset),
                      label: 'Spell attack',
                      context: 'This rolls the spell attack. It does not decide a hit or roll damage.',
                    })
                  }
                >
                  Spell attack
                </BigButton>
              ) : null}
            </div>
          </>
        ) : null}
        {state.extraWeapons.map((weapon) => {
          const bonus = parseAttackBonus(weapon.attackBonus)
          return (
            <div key={weapon.id} className="mt-3">
              <h3 className="text-xl">{weapon.name}</h3>
              <p className="text-sm">
                Attack {weapon.attackBonus} · {weapon.damage} {weapon.damageType}
              </p>
              {bonus == null ? (
                <p className="mt-1 text-sm panel-muted">
                  The stored attack bonus is not a whole number, so this attack stays manual.
                </p>
              ) : (
                <div className="mt-2">
                  <BigButton
                    tone="ember"
                    onClick={() =>
                      dice.requestRoll({
                        requesterId: `weapon-${weapon.id}`,
                        category: 'attack',
                        count: 1,
                        sides: 20,
                        modifier: bonus,
                        label: weapon.name,
                        context: 'This rolls the attack. It does not decide a hit or roll damage.',
                      })
                    }
                  >
                    Roll attack
                  </BigButton>
                </div>
              )}
            </div>
          )
        })}
        {!lightbringer && state.extraWeapons.length === 0 ? (
          <p className="text-sm panel-muted">No weapons on this sheet yet. Add them on the Character tab.</p>
        ) : null}
        {dragonguard ? (
          <p className="mt-3 text-sm">
            <strong>{dragonguard.name}</strong> {dragonguard.equipped ? '(equipped)' : '(unequipped)'}. {dragonguard.description}
          </p>
        ) : null}
        {shield ? (
          <p className="mt-2 text-sm">
            <strong>{shield.name}</strong> {shield.equipped ? '(equipped)' : '(unequipped)'}. {shield.description}
          </p>
        ) : null}
      </Panel>
      </LayoutSection>

      {showSpellShortcuts ? (
      <LayoutSection store={store} tab="combat" id="spellShortcuts">
      <Panel>
        <p className="text-sm panel-muted">
          {isKnownCaster ? 'Known' : 'Prepared'} {preparedUsed}/{preparedCap ?? 0} · Cantrips {cantripUsed}/{cantripCap}
          {isKnownCaster && caster && caster.magicalSecretsLimit > 0
            ? ` · Magical Secrets ${caster.magicalSecretsIds.length}/${caster.magicalSecretsLimit}`
            : ''}
        </p>
        <div className="mt-2 flex flex-wrap gap-2">
          {[...cantrips, ...domain, ...prepared].map((spell) => (
            <button
              key={spell.id}
              type="button"
              onClick={() => setOpenSpell(spell)}
              className="min-h-11 rounded-full border border-[#c9b17a] bg-[#f7efdc] px-3 text-sm"
            >
              {spell.name}
              {spell.concentration ? ' · C' : ''}
            </button>
          ))}
        </div>
        {prepared.length === 0 && (Boolean(caster) || isLightDomain(state, ruleset)) ? (
          <p className="mt-2 text-sm panel-muted">
            {isKnownCaster
              ? 'No ordinary known spells yet. Choose them on the Spells tab.'
              : 'No ordinary prepared spells yet. Choose them on the Spells tab.'}
          </p>
        ) : null}
      </Panel>
      </LayoutSection>
      ) : null}

      <LayoutSection store={store} tab="combat" id="turn">
        <BigButton tone="gold" onClick={store.newTurn}>
          New turn
        </BigButton>
        <p className="text-sm panel-muted">Restores action, bonus action, reaction, movement and object interaction.</p>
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
      </LayoutSection>

      <LayoutSection store={store} tab="combat" id="conditions">
        <div className="flex flex-wrap gap-2">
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
      </LayoutSection>

      <LayoutSection store={store} tab="combat" id="effects" badge={String(state.effects.length)}>
        {state.effects.map((effect) => (
          <div key={effect.id} className="rounded-lg border border-[#c9b17a] p-3">
            <p className="font-semibold">{effect.name}{effect.expired ? ' · expired' : ''}</p>
            <BigButton tone="danger" onClick={() => store.removeEffect(effect.id)}>
              Remove
            </BigButton>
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
      </LayoutSection>

      <LayoutSection store={store} tab="combat" id="exhaustion" badge={`${state.exhaustion}/6`}>
        {ruleset === 'dnd-5e-2014' ? (
          <p className="text-sm">{EXHAUSTION_EFFECTS[state.exhaustion]}</p>
        ) : (
          <p className="text-sm">
            2024 exhaustion (a −1 penalty per level on d20 tests) is not automated. The tracker still stores a 0–6
            count.
          </p>
        )}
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
      </LayoutSection>

      <LayoutSection store={store} tab="combat" id="dice">
        <p className="text-sm panel-muted">
          Ability checks, saving throws, skill checks, and ordinary rolls use the dice button in the top bar. A Combat
          action opens that same roller with the roll already filled in. Nothing is applied until you roll or enter the
          physical dice.
        </p>
        <div className="mt-3">
          <BigButton tone="ink" onClick={() => dice.openRoller()}>
            Open dice
          </BigButton>
        </div>
        {dice.pending.length ? (
          <p className="mt-2 text-sm">
            {dice.pending.length === 1
              ? `Waiting: ${dice.pending[0]?.label}`
              : `${dice.pending.length} rolls are waiting.`}
          </p>
        ) : null}
      </LayoutSection>

      {openSpell ? <SpellDetail spell={openSpell} store={store} onClose={() => setOpenSpell(null)} /> : null}

      {abilityModal ? (
        <Modal title={ABILITY_LABELS[abilityModal]} onClose={() => setAbilityModal(null)}>
          <p className="mb-3 text-sm">
            Score {state.abilities[abilityModal]} ({formatMod(effectiveAbilityMod(state, abilityModal))}).
            Save {formatMod(characterSavingThrowBonus(state, ruleset, abilityModal))}
            {characterSavingThrowProficient(state, ruleset, abilityModal) ? ' (proficient)' : ''}.
          </p>
          <div className="grid gap-2">
            <BigButton
              onClick={() => {
                dice.requestRoll({
                  requesterId: `ability-${abilityModal}`,
                  category: 'ability-check',
                  count: 1,
                  sides: 20,
                  modifier: effectiveAbilityMod(state, abilityModal),
                  label: `${ABILITY_LABELS[abilityModal]} check`,
                  context: 'This shows the check total. It does not decide success.',
                })
                setAbilityModal(null)
              }}
            >
              Ability check
            </BigButton>
            <BigButton
              tone="ink"
              onClick={() => {
                dice.requestRoll({
                  requesterId: `save-${abilityModal}`,
                  category: 'saving-throw',
                  count: 1,
                  sides: 20,
                  modifier: characterSavingThrowBonus(state, ruleset, abilityModal),
                  label: `${ABILITY_LABELS[abilityModal]} save`,
                  context: 'This shows the save total. It does not decide the save’s effect.',
                })
                setAbilityModal(null)
              }}
            >
              Saving throw
            </BigButton>
          </div>
        </Modal>
      ) : null}

      {feature ? (
        <Modal
          title={classResources.find((row) => row.id === feature)?.name ?? 'Class feature'}
          onClose={() => setFeature(null)}
        >
          <p className="text-sm">
            {engineFeatureList.find(
              (row) => row.name === classResources.find((item) => item.id === feature)?.name,
            )?.description ??
              'This resource is tracked here. Feature text is on the Features tab. Opening this does not spend a use.'}
          </p>
        </Modal>
      ) : null}
    </div>
  )
}

function DeathSavesPanel({ store }: { store: CharacterStore }) {
  const { state } = store
  const dice = useDiceSession()
  return (
    <Panel>
      {state.deathSaves.failures >= 3 ? (
        <p className="text-sm font-semibold text-[#8a2420]">
          Three failures — {state.identity.name} is dead unless something changes this.
        </p>
      ) : state.deathSaves.stable ? (
        <p className="text-sm font-semibold">Stable at 0 hit points.</p>
      ) : (
        <p className="text-sm">Three successes to stabilize. A natural 1 is two failures; a 20 returns 1 HP.</p>
      )}
      <div className="mt-3 grid grid-cols-2 gap-3 text-center">
        <div>
          <p className="text-xs uppercase tracking-wide">Successes</p>
          <p className="text-3xl">{state.deathSaves.successes}/3</p>
        </div>
        <div>
          <p className="text-xs uppercase tracking-wide">Failures</p>
          <p className="text-3xl">{state.deathSaves.failures}/3</p>
        </div>
      </div>
      <div className="mt-2 grid grid-cols-2 gap-2">
        <BigButton
          onClick={() => {
            dice.requestRoll(
              {
                requesterId: 'death-save',
                category: 'saving-throw',
                count: 1,
                sides: 20,
                modifier: 0,
                label: 'Death save',
                context: 'A natural 1 is two failures. A natural 20 returns 1 HP. The save is recorded only after you roll.',
              },
              (result: RollResult) => {
                const face = result.total - result.modifier
                const outcome = interpretDeathSave(
                  result.dice.map((die) => die.value),
                  face,
                )
                store.recordDeathSave(outcome)
              },
            )
          }}
        >
          Roll death save
        </BigButton>
        <BigButton tone="ink" onClick={store.resetDeathSaves}>
          Reset
        </BigButton>
      </div>
    </Panel>
  )
}

function Stat({ label, value, note }: { label: string; value: string; note?: ReactNode }) {
  return (
    <div className="panel p-3 text-center">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-[#6a563d]">{label}</p>
      <p className="font-[Palatino,Georgia,serif] text-2xl leading-tight">{value}</p>
      {note}
    </div>
  )
}
