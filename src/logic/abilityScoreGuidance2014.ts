import type { Ability } from '../types.ts'

export type AbilityGuidance2014 = {
  primary: Ability[]
  explanation: string
}

const CLASS_GUIDANCE: Record<string, AbilityGuidance2014> = {
  barbarian: { primary: ['str', 'con', 'dex'], explanation: 'Strength supports your attacks; Constitution supports durability. Dexterity is a useful next priority.' },
  bard: { primary: ['cha', 'dex', 'con'], explanation: 'Charisma supports your spellcasting and social features. Dexterity and Constitution help with defence and resilience.' },
  cleric: { primary: ['wis', 'con', 'str'], explanation: 'Wisdom supports your cleric spellcasting. Constitution helps maintain concentration; Strength can matter for some armour and weapon choices.' },
  druid: { primary: ['wis', 'con', 'dex'], explanation: 'Wisdom supports your druid spellcasting. Constitution helps maintain concentration, while Dexterity supports defence.' },
  fighter: { primary: ['str', 'con', 'dex'], explanation: 'Strength or Dexterity usually supports your chosen fighting style. Constitution is a strong durability choice.' },
  monk: { primary: ['dex', 'wis', 'con'], explanation: 'Dexterity and Wisdom support key monk features and defence. Constitution adds durability.' },
  paladin: { primary: ['str', 'cha', 'con'], explanation: 'Strength commonly supports attacks and armour; Charisma supports paladin spellcasting and features. Constitution adds durability.' },
  ranger: { primary: ['dex', 'wis', 'con'], explanation: 'Dexterity commonly supports attacks and defence; Wisdom supports ranger spellcasting. Constitution adds durability.' },
  rogue: { primary: ['dex', 'con', 'int'], explanation: 'Dexterity is central to many rogue abilities. Constitution adds durability; Intelligence can support investigation and some archetypes.' },
  sorcerer: { primary: ['cha', 'con', 'dex'], explanation: 'Charisma supports sorcerer spellcasting. Constitution helps maintain concentration; Dexterity supports defence.' },
  warlock: { primary: ['cha', 'con', 'dex'], explanation: 'Charisma supports warlock spellcasting and key features. Constitution helps maintain concentration; Dexterity supports defence.' },
  wizard: { primary: ['int', 'con', 'dex'], explanation: 'Intelligence supports wizard spellcasting. Constitution helps maintain concentration; Dexterity supports defence.' },
}

export function recommendedAbilities2014(className: string): AbilityGuidance2014 | null {
  return CLASS_GUIDANCE[className.trim().toLowerCase()] ?? null
}

export function abilityModifier2014(score: number): number {
  return Math.floor((score - 10) / 2)
}

/** Roll six 4d6-drop-lowest ability scores. random is injectable for deterministic tests. */
export function rollAbilityScores2014(random: () => number = Math.random): number[] {
  return Array.from({ length: 6 }, () => {
    const dice = Array.from({ length: 4 }, () => Math.floor(random() * 6) + 1)
    return dice.reduce((total, die) => total + die, 0) - Math.min(...dice)
  })
}
