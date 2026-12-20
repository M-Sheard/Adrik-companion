/**
 * Complete 2014 PHB feat names, prerequisites and ability increases.
 * SRD entries retain CC BY 4.0 metadata; Actor is represented by an original short summary.
 * Feat rules text and live effects are not reproduced or automated here.
 */
import type { Ability } from '../types.ts'

export type Feat2014 = {
  id: string
  name: string
  prerequisite: string | null
  abilityMinimum?: Partial<Record<Ability, number>>
  abilityIncrease?: { amount: 1; abilities: Ability[] | 'any' }
  abilityAnyMinimum?: { abilities: Ability[]; minimum: number }
  manualPrerequisiteConfirmation?: boolean
  manualChoicesRequired?: string
  source?: string
  license?: string
}

const spellcasting = 'Ability to cast at least one spell'
const feat = (
  id: string,
  name: string,
  prerequisite: string | null = null,
  extra: Partial<Feat2014> = {},
): Feat2014 => ({ id, name, prerequisite, source: 'SRD 5.1', license: 'CC BY 4.0', ...extra })

export const FEATS_2014_SRD: Feat2014[] = [
  feat('alert', 'Alert'),
  feat('athlete', 'Athlete', null, { abilityIncrease: { amount: 1, abilities: ['str', 'dex'] } }),
  feat('charger', 'Charger'),
  feat('crossbow-expert', 'Crossbow Expert'),
  feat('defensive-duelist', 'Defensive Duelist', 'Dexterity 13 or higher', { abilityMinimum: { dex: 13 } }),
  feat('dual-wielder', 'Dual Wielder'),
  feat('dungeon-delver', 'Dungeon Delver'),
  feat('durable', 'Durable', null, { abilityIncrease: { amount: 1, abilities: ['con'] } }),
  feat('elemental-adept', 'Elemental Adept', spellcasting, { manualPrerequisiteConfirmation: true, manualChoicesRequired: 'Record the chosen damage type.' }),
  feat('grappler', 'Grappler', 'Strength 13 or higher', { abilityMinimum: { str: 13 } }),
  feat('great-weapon-master', 'Great Weapon Master'),
  feat('healer', 'Healer'),
  feat('heavily-armored', 'Heavily Armored', 'Medium armour proficiency', { manualPrerequisiteConfirmation: true, abilityIncrease: { amount: 1, abilities: ['str'] } }),
  feat('heavy-armor-master', 'Heavy Armor Master', 'Heavy armour proficiency', { manualPrerequisiteConfirmation: true, abilityIncrease: { amount: 1, abilities: ['str'] } }),
  feat('inspiring-leader', 'Inspiring Leader', 'Charisma 13 or higher', { abilityMinimum: { cha: 13 } }),
  feat('keen-mind', 'Keen Mind', null, { abilityIncrease: { amount: 1, abilities: ['int'] } }),
  feat('lightly-armored', 'Lightly Armored', null, { abilityIncrease: { amount: 1, abilities: ['str', 'dex'] } }),
  feat('linguist', 'Linguist', null, { abilityIncrease: { amount: 1, abilities: ['int'] }, manualChoicesRequired: 'Record the three additional languages you learn.' }),
  feat('lucky', 'Lucky'),
  feat('mage-slayer', 'Mage Slayer'),
  feat('magic-initiate', 'Magic Initiate', null, { manualChoicesRequired: 'Record the chosen class, two cantrips and one 1st-level spell.' }),
  feat('martial-adept', 'Martial Adept', null, { manualChoicesRequired: 'Record the two manoeuvres selected.' }),
  feat('medium-armor-master', 'Medium Armor Master', 'Medium armour proficiency', { manualPrerequisiteConfirmation: true }),
  feat('mobile', 'Mobile'),
  feat('moderately-armored', 'Moderately Armored', 'Light armour proficiency', { manualPrerequisiteConfirmation: true, abilityIncrease: { amount: 1, abilities: ['str', 'dex'] } }),
  feat('mounted-combatant', 'Mounted Combatant'),
  feat('observant', 'Observant', null, { abilityIncrease: { amount: 1, abilities: ['int', 'wis'] } }),
  feat('polearm-master', 'Polearm Master'),
  feat('resilient', 'Resilient', null, { abilityIncrease: { amount: 1, abilities: 'any' } }),
  feat('ritual-caster', 'Ritual Caster', 'Intelligence or Wisdom 13 or higher', { abilityAnyMinimum: { abilities: ['int', 'wis'], minimum: 13 }, manualChoicesRequired: 'Record the chosen class and two 1st-level ritual spells.' }),
  feat('savage-attacker', 'Savage Attacker'),
  feat('sentinel', 'Sentinel'),
  feat('sharpshooter', 'Sharpshooter'),
  feat('shield-master', 'Shield Master'),
  feat('skilled', 'Skilled', null, { manualChoicesRequired: 'Record the three skill or tool proficiencies selected.' }),
  feat('skulker', 'Skulker'),
  feat('spell-sniper', 'Spell Sniper', spellcasting, { manualPrerequisiteConfirmation: true, manualChoicesRequired: 'Record the cantrip selected.' }),
  feat('tavern-brawler', 'Tavern Brawler', null, { abilityIncrease: { amount: 1, abilities: ['str', 'con'] } }),
  feat('tough', 'Tough'),
  feat('war-caster', 'War Caster', spellcasting, { manualPrerequisiteConfirmation: true }),
  feat('weapon-master', 'Weapon Master', null, { abilityIncrease: { amount: 1, abilities: ['str', 'dex'] }, manualChoicesRequired: 'Record the four weapon proficiencies selected.' }),
]

export const PHB_ONLY_FEATS_2014: Feat2014[] = [
  feat('actor', 'Actor', null, {
    abilityIncrease: { amount: 1, abilities: ['cha'] },
    source: "Player's Handbook (2014)",
    license: 'Original short summary; no verbatim PHB text reproduced',
  }),
]

export const FEATS_2014_ALL = [...FEATS_2014_SRD, ...PHB_ONLY_FEATS_2014]

export function featDefinition2014(id: string): Feat2014 | null {
  return FEATS_2014_ALL.find((item) => item.id === id.trim().toLowerCase()) ?? null
}
