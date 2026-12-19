import { useState } from 'react'
import type { CharacterStore } from '../hooks/useCharacter.ts'
import { CreaturePicker } from './CreaturePicker.tsx'
import { CREATURE_LIBRARY_ADAPTATION, CREATURE_LIBRARY_ATTRIBUTION, isPactChainExtraForm } from '../logic/creatureLibrary.ts'
import {
  bondReplacementBeastMaster,
  canCastFindFamiliar,
  commandBeastCompanion,
  commandFamiliarAttack,
  companionAttackOptions,
  companionBenefits,
  createBeastMasterCompanion,
  createFindFamiliar,
  createHomebrewCompanion,
  createPactChainFamiliar,
  dismissFamiliar,
  dismissFamiliarForever,
  hasPactOfTheChain,
  isBeastMaster,
  recallFamiliar,
  recastFindFamiliar,
  resummonHomebrew,
  setHomebrewCompanionsPermitted,
  setManagedCompanionHp,
  toggleCompanionCondition,
  updateCompanionDetails,
} from '../logic/classEngine/companionRules.ts'
import { CONDITIONS, type CompanionAttack, type CompanionRecord, type FamiliarSpiritType } from '../types.ts'
import { BigButton, Field, Panel, Select, TextArea, TextInput } from './ui.tsx'

const SPIRITS: FamiliarSpiritType[] = ['celestial', 'fey', 'fiend']
const COMMANDS = ['Attack', 'Dash', 'Disengage', 'Help'] as const

function CompanionAttackSelection({
  attacks,
  recordLabel,
  rule,
  onRecord,
}: {
  attacks: CompanionAttack[]
  recordLabel: string
  rule: string
  onRecord: (attackName: string) => void
}) {
  const [selected, setSelected] = useState('')
  const attack = attacks.find((row) => row.name === selected) ?? null
  return (
    <div className="space-y-2 rounded-lg border border-[#c9b17a] p-3">
      <p className="text-sm font-semibold">Select an attack</p>
      <p className="text-sm panel-muted">{rule}</p>
      {attacks.length === 0 ? <p className="text-sm panel-muted">No attacks are stored on this companion.</p> : null}
      <div className="grid gap-2">
        {attacks.map((row) => (
          <button
            key={row.name}
            type="button"
            className={`min-h-12 rounded-lg border px-3 text-left text-sm ${
              selected === row.name ? 'border-[#a07d2c] bg-[#d4b45a]' : 'border-[#c9b17a]'
            }`}
            onClick={() => setSelected(row.name)}
          >
            {row.name}: {row.attackBonus >= 0 ? '+' : ''}
            {row.attackBonus} to hit, {row.damage} {row.damageType}
          </button>
        ))}
      </div>
      {attack ? (
        <div className="space-y-1 text-sm">
          <p>
            <span className="font-semibold">Attack name: </span>
            {attack.name}
          </p>
          <p>
            <span className="font-semibold">Attack bonus: </span>
            {attack.attackBonus >= 0 ? '+' : ''}
            {attack.attackBonus}
          </p>
          <p>
            <span className="font-semibold">Damage: </span>
            {attack.damage} {attack.damageType}
          </p>
          <p>
            <span className="font-semibold">Special effects: </span>
            {attack.notes.trim() ? attack.notes : 'None recorded.'}
          </p>
        </div>
      ) : (
        <p className="text-sm panel-muted">Choose an attack to see its bonus, damage, and effects.</p>
      )}
      <BigButton disabled={!attack} onClick={() => attack && onRecord(attack.name)}>
        {recordLabel}
      </BigButton>
    </div>
  )
}

function originLabel(row: CompanionRecord): string {
  if (row.origin === 'find-familiar') return 'Find Familiar'
  if (row.origin === 'pact-of-the-chain') return 'Pact of the Chain'
  if (row.origin === 'beast-master') return 'Beast Master companion'
  if (row.origin === 'homebrew') return 'HOMEbrew'
  return 'Tracker record'
}

export function CompanionManager({ store }: { store: CharacterStore }) {
  const state = store.state
  const managed = (state.companions ?? []).filter((row) => row.origin && row.origin !== 'legacy')
  const [message, setMessage] = useState<string | null>(null)
  const [openId, setOpenId] = useState<string | null>(managed[0]?.id ?? null)
  const [category, setCategory] = useState<'find-familiar' | 'pact-of-the-chain' | 'beast-master' | 'homebrew'>(
    'find-familiar',
  )
  const chain = hasPactOfTheChain(state)
  const familiarReady = canCastFindFamiliar(state)
  const beastReady = isBeastMaster(state)
  const deadBeast = (state.companions ?? []).some((row) => row.origin === 'beast-master' && row.status === 'dead')

  function apply(result: ReturnType<typeof createFindFamiliar>, okText: string) {
    const saved = store.applyCompanionResult(result)
    setMessage(saved.ok ? okText : saved.errors.join(' '))
    if (saved.ok && saved.companionId) setOpenId(saved.companionId)
  }

  return (
    <Panel>
      <h2 className="text-2xl">Companions</h2>
      <p className="text-sm panel-muted">
        Official companions follow 2014 rules. HOMEbrew companions are separate and never receive Find Familiar
        benefits unless you configure them.
      </p>
      <p className="mt-1 text-sm panel-muted">{CREATURE_LIBRARY_ATTRIBUTION}</p>
      <p className="text-sm panel-muted">{CREATURE_LIBRARY_ADAPTATION}</p>
      {message ? <p className="mt-2 text-sm">{message}</p> : null}

      {managed.length === 0 ? (
        <p className="mt-3 text-sm">No managed companions on this sheet yet.</p>
      ) : (
        <ul className="mt-3 space-y-2">
          {managed.map((row) => (
            <li key={row.id}>
              <button
                type="button"
                className="flex min-h-12 w-full items-center justify-between rounded-lg border border-[#c9b17a] px-3 text-left"
                onClick={() => setOpenId(openId === row.id ? null : row.id)}
              >
                <span>
                  <span className="font-semibold">{row.name || 'Unnamed'}</span>
                  <span className="block text-sm panel-muted">
                    {originLabel(row)} · AC {row.ac} · HP {row.currentHp}/{row.maxHp}
                    {row.status && row.status !== 'active' ? ` · ${row.status}` : ''}
                  </span>
                </span>
                <span className="text-sm">{openId === row.id ? 'Hide' : 'Open'}</span>
              </button>
              {openId === row.id ? <CompanionEditor store={store} companion={row} onMessage={setMessage} /> : null}
            </li>
          ))}
        </ul>
      )}

      <div className="mt-4 space-y-4">
        <Field label="Companion category">
          <Select value={category} onChange={(value) => setCategory(value as typeof category)}>
            <option value="find-familiar">Find Familiar</option>
            <option value="pact-of-the-chain">Pact of the Chain</option>
            <option value="beast-master">Beast Master</option>
            <option value="homebrew">HOMEbrew</option>
          </Select>
        </Field>
        {category === 'find-familiar' ? (
          <FamiliarCreate
            title="Find Familiar"
            enabled={familiarReady && !chain}
            reason={
              chain
                ? 'This Warlock uses Pact of the Chain for Find Familiar.'
                : familiarReady
                  ? 'Casting consumes 10 gp of charcoal, incense, and herbs. The familiar cannot attack.'
                  : 'Add Find Familiar to the spellbook, known or prepared list, Magical Secrets, or Book of Ancient Secrets.'
            }
            category="find-familiar"
            onCreate={(formId, name, spiritType) =>
              apply(createFindFamiliar(state, { formId, name, spiritType }), 'Familiar recorded.')
            }
          />
        ) : null}
        {category === 'pact-of-the-chain' ? (
          <FamiliarCreate
            title="Pact of the Chain"
            enabled={chain}
            reason={
              chain
                ? 'Includes the normal familiar forms, plus imp, pseudodragon, quasit, and sprite. The familiar can attack if you forgo one attack.'
                : 'Requires a Warlock of 3rd level or higher with Pact of the Chain.'
            }
            category="pact-of-the-chain"
            onCreate={(formId, name, spiritType) =>
              apply(createPactChainFamiliar(state, { formId, name, spiritType }), 'Pact familiar recorded.')
            }
          />
        ) : null}
        {category === 'beast-master' ? (
          <BeastCreate
            enabled={beastReady && !deadBeast}
            dead={deadBeast}
            reason={
              beastReady
                ? '2014 Beast Master: a beast, Medium or smaller, CR 1/4 or lower, not a swarm. A fly speed is allowed. AC, attacks, damage, and proficient saves and skills include proficiency.'
                : 'Requires a Ranger of 3rd level or higher with the Beast Master subclass.'
            }
            onCreate={(formId, name, size, cr, ac, maxHp, speed) => {
              const input = formId
                ? { formId, name }
                : { name, size, cr, custom: { baseAc: ac, baseMaxHp: maxHp, ac, maxHp, speed, creatureType: 'beast' } }
              apply(
                deadBeast ? bondReplacementBeastMaster(state, input) : createBeastMasterCompanion(state, input),
                deadBeast ? 'New companion bonded after the previous one died.' : 'Beast companion recorded.',
              )
            }}
          />
        ) : null}
        {category === 'homebrew' ? (
          <HomebrewCreate
            permitted={Boolean(state.homebrewCompanionsPermitted)}
            onPermit={(permitted) => {
              store.patch((current) => setHomebrewCompanionsPermitted(current, permitted), true)
              setMessage(permitted ? 'DM permission recorded for HOMEbrew companions.' : 'HOMEbrew companions are off.')
            }}
            onCreate={(input) => apply(createHomebrewCompanion(state, input), 'HOMEbrew companion recorded.')}
          />
        ) : null}
      </div>
    </Panel>
  )
}

function FamiliarCreate({
  title,
  enabled,
  reason,
  category,
  onCreate,
}: {
  title: string
  enabled: boolean
  reason: string
  category: 'find-familiar' | 'pact-of-the-chain'
  onCreate: (formId: string, name: string, spiritType: FamiliarSpiritType) => void
}) {
  const [formId, setFormId] = useState('')
  const [name, setName] = useState('')
  const [spiritType, setSpiritType] = useState<FamiliarSpiritType>('fey')
  const special = isPactChainExtraForm(formId)
  return (
    <div className="space-y-2 rounded-lg border border-[#c9b17a] p-3">
      <p className="font-semibold">{title}</p>
      <p className="text-sm panel-muted">{reason}</p>
      <CreaturePicker category={category} value={formId} onChange={setFormId} disabled={!enabled} />
      <Field label="Name">
        <TextInput value={name} onChange={setName} />
      </Field>
      {special ? null : (
        <Field label="Spirit type">
          <Select value={spiritType} onChange={(value) => setSpiritType(value as FamiliarSpiritType)} disabled={!enabled}>
            {SPIRITS.map((row) => (
              <option key={row} value={row}>
                {row}
              </option>
            ))}
          </Select>
        </Field>
      )}
      <BigButton disabled={!enabled || !formId} onClick={() => onCreate(formId, name, spiritType)}>
        Record {title}
      </BigButton>
    </div>
  )
}

function BeastCreate({
  enabled,
  dead,
  reason,
  onCreate,
}: {
  enabled: boolean
  dead: boolean
  reason: string
  onCreate: (formId: string, name: string, size: string, cr: string, ac: number, maxHp: number, speed: string) => void
}) {
  const [formId, setFormId] = useState('')
  const [name, setName] = useState('')
  const [size, setSize] = useState('Medium')
  const [cr, setCr] = useState('1/4')
  const [ac, setAc] = useState(10)
  const [maxHp, setMaxHp] = useState(1)
  const [speed, setSpeed] = useState('')
  const custom = formId === 'custom'
  return (
    <div className="space-y-2 rounded-lg border border-[#c9b17a] p-3">
      <p className="font-semibold">Beast Master</p>
      <p className="text-sm panel-muted">{reason}</p>
      {dead ? <p className="text-sm">The previous companion is dead. Bond a replacement after 8 hours.</p> : null}
      <CreaturePicker
        category="beast-master"
        value={formId === 'custom' ? '' : formId}
        onChange={setFormId}
        disabled={!enabled && !dead}
      />
      <BigButton tone="ink" disabled={!enabled && !dead} onClick={() => setFormId('custom')}>
        Enter another legal beast
      </BigButton>
      <Field label="Name">
        <TextInput value={name} onChange={setName} />
      </Field>
      {custom ? (
        <div className="grid grid-cols-2 gap-2">
          <Field label="Size">
            <TextInput value={size} onChange={setSize} />
          </Field>
          <Field label="CR">
            <TextInput value={cr} onChange={setCr} />
          </Field>
          <Field label="Base AC">
            <TextInput type="number" value={ac} onChange={(value) => setAc(Number(value) || 0)} />
          </Field>
          <Field label="Base HP">
            <TextInput type="number" value={maxHp} onChange={(value) => setMaxHp(Number(value) || 1)} />
          </Field>
          <Field label="Speed">
            <TextInput value={speed} onChange={setSpeed} />
          </Field>
        </div>
      ) : null}
      <BigButton
        disabled={(!enabled && !dead) || (!custom && !formId)}
        onClick={() => onCreate(custom ? '' : formId, name, size, cr, ac, maxHp, speed)}
      >
        {dead ? 'Bond replacement companion' : 'Record Beast Master companion'}
      </BigButton>
    </div>
  )
}

function HomebrewCreate({
  permitted,
  onPermit,
  onCreate,
}: {
  permitted: boolean
  onPermit: (permitted: boolean) => void
  onCreate: (input: {
    name: string
    source: 'template' | 'custom'
    templateId?: string
    config?: { telepathy: boolean; sharedSenses: boolean; resummon: boolean; canAttack: boolean; behaviour: string }
    custom?: Partial<CompanionRecord>
  }) => void
}) {
  const [name, setName] = useState('')
  const [source, setSource] = useState<'template' | 'custom'>('custom')
  const [templateId, setTemplateId] = useState('')
  const [creatureType, setCreatureType] = useState('')
  const [size, setSize] = useState('')
  const [cr, setCr] = useState('')
  const [maxHp, setMaxHp] = useState(1)
  const [ac, setAc] = useState(10)
  const [speed, setSpeed] = useState('')
  const [abilities, setAbilities] = useState('')
  const [features, setFeatures] = useState('')
  const [telepathy, setTelepathy] = useState(false)
  const [sharedSenses, setSharedSenses] = useState(false)
  const [resummon, setResummon] = useState(false)
  const [canAttack, setCanAttack] = useState(true)
  const [behaviour, setBehaviour] = useState('')

  return (
    <div className="space-y-2 rounded-lg border border-[#c9b17a] p-3">
      <p className="font-semibold">HOMEbrew companion</p>
      <p className="text-sm panel-muted">
        Available to any character when the DM permits. This does not cast Find Familiar and does not grant telepathy,
        shared senses, or resummoning unless those boxes are ticked.
      </p>
      <label className="flex min-h-12 items-center gap-2 text-sm">
        <input type="checkbox" checked={permitted} onChange={(event) => onPermit(event.target.checked)} />
        DM permits HOMEbrew companions on this character
      </label>
      <Field label="Name">
        <TextInput value={name} onChange={setName} />
      </Field>
      <Field label="Source">
        <Select value={source} onChange={(value) => setSource(value as 'template' | 'custom')}>
          <option value="custom">Completely custom creature</option>
          <option value="template">Creature template</option>
        </Select>
      </Field>
      {source === 'template' ? (
        <CreaturePicker category="homebrew" value={templateId} onChange={setTemplateId} disabled={!permitted} />
      ) : (
        <>
          <Field label="Creature type">
            <TextInput value={creatureType} onChange={setCreatureType} />
          </Field>
          <div className="grid grid-cols-2 gap-2">
            <Field label="Size">
              <TextInput value={size} onChange={setSize} />
            </Field>
            <Field label="CR">
              <TextInput value={cr} onChange={setCr} />
            </Field>
            <Field label="Max HP">
              <TextInput type="number" value={maxHp} onChange={(value) => setMaxHp(Number(value) || 1)} />
            </Field>
            <Field label="AC">
              <TextInput type="number" value={ac} onChange={(value) => setAc(Number(value) || 0)} />
            </Field>
          </div>
          <Field label="Speed">
            <TextInput value={speed} onChange={setSpeed} />
          </Field>
          <Field label="Abilities">
            <TextInput value={abilities} onChange={setAbilities} />
          </Field>
          <Field label="Special features">
            <TextInput value={features} onChange={setFeatures} />
          </Field>
        </>
      )}
      <label className="flex min-h-12 items-center gap-2 text-sm">
        <input type="checkbox" checked={telepathy} onChange={(event) => setTelepathy(event.target.checked)} />
        HOMEbrew telepathy
      </label>
      <label className="flex min-h-12 items-center gap-2 text-sm">
        <input type="checkbox" checked={sharedSenses} onChange={(event) => setSharedSenses(event.target.checked)} />
        HOMEbrew shared senses
      </label>
      <label className="flex min-h-12 items-center gap-2 text-sm">
        <input type="checkbox" checked={resummon} onChange={(event) => setResummon(event.target.checked)} />
        HOMEbrew resummoning
      </label>
      <label className="flex min-h-12 items-center gap-2 text-sm">
        <input type="checkbox" checked={canAttack} onChange={(event) => setCanAttack(event.target.checked)} />
        This companion can attack
      </label>
      <Field label="Behaviour">
        <TextArea value={behaviour} onChange={setBehaviour} rows={2} />
      </Field>
      <BigButton
        disabled={!permitted || (source === 'template' && !templateId)}
        onClick={() =>
          onCreate({
            name,
            source,
            templateId,
            config: { telepathy, sharedSenses, resummon, canAttack, behaviour },
            custom: { creatureType, size, cr, maxHp, ac, speed, abilities, features },
          })
        }
      >
        Record HOMEbrew companion
      </BigButton>
    </div>
  )
}

function CompanionEditor({
  store,
  companion,
  onMessage,
}: {
  store: CharacterStore
  companion: CompanionRecord
  onMessage: (message: string) => void
}) {
  const benefits = companionBenefits(store.state, companion)
  const official = companion.origin === 'find-familiar' || companion.origin === 'pact-of-the-chain'
  const beast = companion.origin === 'beast-master'

  function save(patch: Partial<CompanionRecord>) {
    const result = store.applyCompanionResult(updateCompanionDetails(store.state, companion.id, patch))
    if (!result.ok) onMessage(result.errors.join(' '))
  }

  return (
    <div className="mt-2 space-y-2 rounded-lg border border-[#c9b17a] p-3">
      <p className="text-sm">
        {originLabel(companion)}
        {companion.origin === 'homebrew' ? ' · not an official familiar' : ''}
      </p>
      {companion.templateId ? (
        <p className="text-sm panel-muted">
          Copied from library template {companion.templateId}. Editing this companion does not change the library.
        </p>
      ) : null}
      {benefits.notes.map((note) => (
        <p key={note} className="text-sm panel-muted">
          {note}
        </p>
      ))}
      {companion.portraitDataUrl ? (
        <img src={companion.portraitDataUrl} alt="" className="max-h-40 rounded-lg" />
      ) : null}
      <Field label="Name">
        <TextInput value={companion.name} onChange={(name) => save({ name })} />
      </Field>
      <Field label="Creature type">
        <TextInput
          value={companion.creatureType}
          onChange={(creatureType) => save({ creatureType })}
        />
      </Field>
      <Field label="Description">
        <TextArea value={companion.description ?? ''} onChange={(description) => save({ description })} rows={2} />
      </Field>
      <Field label="Appearance">
        <TextArea value={companion.appearance ?? ''} onChange={(appearance) => save({ appearance })} rows={2} />
      </Field>
      <Field label="Portrait" hint="Optional. Large images are left out of the backup.">
        <input
          type="file"
          accept="image/*"
          className="block w-full text-sm"
          onChange={(event) => {
            const file = event.target.files?.[0]
            if (!file) return
            const reader = new FileReader()
            reader.onload = () => {
              const portraitDataUrl = typeof reader.result === 'string' ? reader.result : ''
              if (portraitDataUrl.length > 80_000) {
                onMessage('That portrait is too large to store with the character.')
                return
              }
              save({ portraitDataUrl })
            }
            reader.readAsDataURL(file)
          }}
        />
      </Field>
      <div className="grid grid-cols-2 gap-2">
        <Field label={beast ? 'Base AC' : 'AC'}>
          <TextInput
            type="number"
            value={beast ? (companion.baseAc ?? companion.ac) : companion.ac}
            onChange={(value) => {
              if (beast) save({ baseAc: Number(value) || 0 })
              else if (!official) save({ ac: Number(value) || 0 })
            }}
          />
        </Field>
        {beast ? (
          <Field label="Effective AC">
            <p className="flex min-h-12 items-center text-base">{companion.ac}</p>
          </Field>
        ) : null}
        <Field label="Current HP">
          <TextInput
            type="number"
            value={companion.currentHp}
            onChange={(value) => {
              const result = store.applyCompanionResult(
                setManagedCompanionHp(store.state, companion.id, Number(value) || 0),
              )
              if (!result.ok) onMessage(result.errors.join(' '))
            }}
          />
        </Field>
        <Field label={beast ? 'Base max HP' : 'Max HP'}>
          <TextInput
            type="number"
            value={beast ? (companion.baseMaxHp ?? companion.maxHp) : companion.maxHp}
            onChange={(value) => {
              if (beast) save({ baseMaxHp: Number(value) || 0 })
              else if (!official) save({ maxHp: Number(value) || 0, currentHp: Math.min(companion.currentHp, Number(value) || 0) })
            }}
          />
        </Field>
        <Field label="Effective max HP">
          <p className="flex min-h-12 items-center text-base">{companion.maxHp}</p>
        </Field>
      </div>
      {beast ? (
        <div className="text-sm panel-muted">
          <p>
            Base AC {companion.baseAc ?? companion.ac} plus proficiency {benefits.proficiencyBonus}. Effective AC is
            stored from those numbers.
          </p>
          {(companion.proficientSkills ?? []).length ? (
            <p>Proficient skills already include proficiency: {(companion.proficientSkills ?? []).join(', ')}.</p>
          ) : null}
          {(companion.proficientSaves ?? []).length ? (
            <p>Proficient saves already include proficiency: {(companion.proficientSaves ?? []).join(', ')}.</p>
          ) : (
            <p>This beast has no proficient saving throws on its stat block. Ability modifiers are unchanged.</p>
          )}
        </div>
      ) : null}
      <Field label="Speed">
        <TextInput value={companion.speed} onChange={(speed) => save({ speed })} />
      </Field>
      <div>
        <p className="text-sm font-semibold">Attacks</p>
        {(companion.attacks ?? []).length === 0 ? <p className="text-sm panel-muted">No attacks recorded.</p> : null}
        {(companion.attacks ?? []).map((attack) => (
          <p key={attack.name} className="text-sm">
            {attack.name}: {attack.attackBonus >= 0 ? '+' : ''}
            {attack.attackBonus} to hit, {attack.damage} {attack.damageType}
            {attack.notes ? ` · ${attack.notes}` : ''}
          </p>
        ))}
      </div>
      <Field label="Abilities and senses">
        <TextArea value={companion.abilities ?? ''} onChange={(abilities) => save({ abilities })} rows={2} />
      </Field>
      <Field label="Special features">
        <TextArea value={companion.features ?? ''} onChange={(features) => save({ features })} rows={2} />
      </Field>
      {companion.origin === 'homebrew' ? (
        <Field label="Behaviour">
          <TextArea
            value={companion.homebrew?.behaviour ?? ''}
            onChange={(behaviour) => save({ homebrew: { ...(companion.homebrew!), behaviour } })}
            rows={2}
          />
        </Field>
      ) : null}
      <div>
        <p className="text-sm font-semibold">Conditions</p>
        <div className="mt-1 flex flex-wrap gap-2">
          {CONDITIONS.map((condition) => {
            const on = (companion.conditions ?? []).includes(condition)
            return (
              <button
                key={condition}
                type="button"
                className={`min-h-10 rounded-lg border px-2 text-sm ${on ? 'border-[#a07d2c] bg-[#d4b45a]' : 'border-[#c9b17a]'}`}
                onClick={() => {
                  const result = store.applyCompanionResult(toggleCompanionCondition(store.state, companion.id, condition))
                  if (!result.ok) onMessage(result.errors.join(' '))
                }}
              >
                {condition}
              </button>
            )
          })}
        </div>
      </div>
      <Field label="Notes">
        <TextArea value={companion.notes} onChange={(notes) => save({ notes })} rows={2} />
      </Field>
      {companion.lastCommand ? <p className="text-sm">{companion.lastCommand}</p> : null}

      {official ? (
        <div className="grid gap-2">
          {companion.status === 'dismissed' ? (
            <BigButton
              onClick={() => {
                const result = store.applyCompanionResult(recallFamiliar(store.state, companion.id))
                onMessage(result.ok ? 'The familiar reappears.' : result.errors.join(' '))
              }}
            >
              Recall familiar
            </BigButton>
          ) : (
            <BigButton
              tone="ink"
              onClick={() => {
                const result = store.applyCompanionResult(dismissFamiliar(store.state, companion.id))
                onMessage(result.ok ? 'Familiar dismissed to its pocket dimension.' : result.errors.join(' '))
              }}
            >
              Dismiss familiar
            </BigButton>
          )}
          <BigButton
            onClick={() => {
              const result = store.applyCompanionResult(
                recastFindFamiliar(store.state, companion.id, {
                  formId: companion.formId ?? 'owl',
                  name: companion.name,
                  spiritType: companion.spiritType ?? 'fey',
                }),
              )
              onMessage(result.ok ? 'Find Familiar cast again. 10 gp consumed.' : result.errors.join(' '))
            }}
          >
            Cast Find Familiar again
          </BigButton>
          {benefits.canAttack ? (
            <CompanionAttackSelection
              attacks={companionAttackOptions(companion)}
              recordLabel="Record selected attack"
              rule="You forgo one attack. The familiar makes one attack with its reaction. Nothing is rolled here."
              onRecord={(attackName) => {
                const result = store.applyCompanionResult(commandFamiliarAttack(store.state, companion.id, attackName))
                onMessage(result.ok ? 'Selected attack recorded.' : result.errors.join(' '))
              }}
            />
          ) : (
            <p className="text-sm panel-muted">This familiar cannot attack.</p>
          )}
          <BigButton
            tone="danger"
            onClick={() => {
              const result = store.applyCompanionResult(dismissFamiliarForever(store.state, companion.id))
              onMessage(result.ok ? 'Familiar dismissed forever.' : result.errors.join(' '))
            }}
          >
            Dismiss forever
          </BigButton>
        </div>
      ) : null}

      {beast && companion.status !== 'dead' ? (
        <div className="grid grid-cols-2 gap-2">
          <p className="col-span-2 text-sm panel-muted">
            Command it to Attack, Dash, Disengage, or Help. If you issue no command, the beast takes the Dodge action.
          </p>
          {COMMANDS.map((command) => (
            <BigButton
              key={command}
              tone="ink"
              onClick={() => {
                const result = store.applyCompanionResult(commandBeastCompanion(store.state, companion.id, command))
                onMessage(result.ok ? `${command} recorded.` : result.errors.join(' '))
              }}
            >
              {command}
            </BigButton>
          ))}
          {benefits.exceptionalTraining
            ? COMMANDS.filter((command) => command !== 'Attack').map((command) => (
                <BigButton
                  key={`bonus-${command}`}
                  onClick={() => {
                    const result = store.applyCompanionResult(
                      commandBeastCompanion(store.state, companion.id, command, true),
                    )
                    onMessage(result.ok ? `Bonus action ${command} recorded.` : result.errors.join(' '))
                  }}
                >
                  Bonus {command}
                </BigButton>
              ))
            : null}
        </div>
      ) : null}

      {companion.origin === 'homebrew' ? (
        <div className="grid gap-2">
          {benefits.canAttack ? (
            <CompanionAttackSelection
              attacks={companionAttackOptions(companion)}
              recordLabel="Record selected attack"
              rule="This records the chosen HOMEbrew attack. Nothing is rolled here."
              onRecord={(attackName) => {
                const result = store.applyCompanionResult(commandFamiliarAttack(store.state, companion.id, attackName))
                onMessage(result.ok ? 'Selected attack recorded.' : result.errors.join(' '))
              }}
            />
          ) : null}
          {benefits.resummon ? (
            <BigButton
              onClick={() => {
                const result = store.applyCompanionResult(resummonHomebrew(store.state, companion.id))
                onMessage(result.ok ? 'HOMEbrew companion resummoned.' : result.errors.join(' '))
              }}
            >
              Resummon
            </BigButton>
          ) : null}
        </div>
      ) : null}

      {!official ? (
        <BigButton
          tone="danger"
          onClick={() => {
            store.removeCompanion(companion.id)
            onMessage('Companion removed.')
          }}
        >
          Remove companion
        </BigButton>
      ) : null}
    </div>
  )
}
