#!/usr/bin/env node
/**
 * One-shot generator for SRD Paladin and Druid spell JSON.
 * Reuses existing Cleric SRD objects when ids match so overlapping text stays identical.
 */
import { writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const API = 'https://www.dnd5eapi.co/api/2014'
const EXTRA_GRANT_IDS = [
  'slow',
  'mirror-image',
  'misty-step',
  'blur',
  'spider-climb',
  'invisibility',
  'haste',
  'lightning-bolt',
  'darkness',
  'acid-arrow',
  'web',
  'gaseous-form',
  'stinking-cloud',
  'greater-invisibility',
  'cloudkill',
  'meld-into-stone',
  'silence',
  'sanctuary',
  'beacon-of-hope',
  'guardian-of-faith',
  'commune',
  'flame-strike',
]

const cleric = JSON.parse(
  await import('node:fs/promises').then((fs) => fs.readFile(join(root, 'src/data/srdClericSpells.json'), 'utf8')),
)
const clericById = new Map(cleric.map((spell) => [spell.id, spell]))

async function fetchJson(path) {
  const res = await fetch(`${API}${path}`)
  if (!res.ok) throw new Error(`${path} ${res.status}`)
  return res.json()
}

function emptySpell(id, name) {
  return {
    id,
    name,
    level: 1,
    school: '',
    castingTime: '',
    range: '',
    components: [],
    material: '',
    duration: '',
    concentration: false,
    ritual: false,
    description: '',
    higherLevel: '',
    damageType: '',
    attackType: '',
    savingThrow: '',
    saveEffect: '',
    area: '',
    healAtSlot: {},
    damageAtSlot: {},
    damageAtCharacterLevel: {},
  }
}

function fromApi(raw) {
  const existing = clericById.get(raw.index)
  if (existing) return existing
  const damage = Array.isArray(raw.damage) ? raw.damage[0] : null
  const damageAtSlot = damage?.damage_at_slot_level ?? {}
  const damageAtCharacterLevel = damage?.damage_at_character_level ?? {}
  const healAtSlot = raw.heal_at_slot_level
    ? Object.fromEntries(Object.entries(raw.heal_at_slot_level).map(([k, v]) => [k, String(v).replace(' + MOD', '')]))
    : {}
  const area = raw.area_of_effect
    ? `${raw.area_of_effect.size} ft ${raw.area_of_effect.type}`
    : ''
  const save = raw.dc?.dc_type?.name ?? ''
  const saveEffect = raw.dc?.dc_success === 'half' ? 'half' : raw.dc ? 'none' : ''
  return {
    ...emptySpell(raw.index, raw.name),
    level: raw.level,
    school: raw.school?.name ?? '',
    castingTime: raw.casting_time ?? '',
    range: raw.range ?? '',
    components: raw.components ?? [],
    material: raw.material ?? '',
    duration: raw.duration ?? '',
    concentration: Boolean(raw.concentration),
    ritual: Boolean(raw.ritual),
    description: (raw.desc ?? []).join('\n\n'),
    higherLevel: (raw.higher_level ?? []).join('\n\n'),
    damageType: damage?.damage_type?.name ?? '',
    attackType: raw.attack_type ?? '',
    savingThrow: save,
    saveEffect,
    area,
    healAtSlot,
    damageAtSlot,
    damageAtCharacterLevel,
  }
}

async function classList(classId) {
  const listing = await fetchJson(`/classes/${classId}/spells`)
  const spells = []
  for (const row of listing.results) {
    const raw = await fetchJson(`/spells/${row.index}`)
    spells.push(fromApi(raw))
  }
  spells.sort((a, b) => a.level - b.level || a.name.localeCompare(b.name))
  return spells
}

async function grants(neededIds) {
  const spells = []
  for (const id of neededIds) {
    if (clericById.has(id)) {
      spells.push(clericById.get(id))
      continue
    }
    const raw = await fetchJson(`/spells/${id}`)
    spells.push(fromApi(raw))
  }
  spells.sort((a, b) => a.level - b.level || a.name.localeCompare(b.name))
  return spells
}

const paladin = await classList('paladin')
const druid = await classList('druid')
const paladinIds = new Set(paladin.map((s) => s.id))
const druidIds = new Set(druid.map((s) => s.id))
const grantNeeded = EXTRA_GRANT_IDS.filter((id) => !paladinIds.has(id) && !druidIds.has(id) && !clericById.has(id))
const grantSpells = await grants(grantNeeded)

writeFileSync(join(root, 'src/data/srdPaladinSpells.json'), `${JSON.stringify(paladin)}\n`)
writeFileSync(join(root, 'src/data/srdDruidSpells.json'), `${JSON.stringify(druid)}\n`)
writeFileSync(join(root, 'src/data/srdGrantSpells.json'), `${JSON.stringify(grantSpells)}\n`)
console.log(
  JSON.stringify(
    {
      paladin: paladin.length,
      druid: druid.length,
      grants: grantSpells.map((s) => s.id),
    },
    null,
    2,
  ),
)
