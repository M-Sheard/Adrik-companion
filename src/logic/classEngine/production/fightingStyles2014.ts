import type { ChoiceOption } from '../types.ts'

export const FIGHTING_STYLES_2014: ChoiceOption[] = [
  {
    id: 'archery',
    name: 'Archery',
    description: 'You gain a +2 bonus to attack rolls you make with ranged weapons.',
  },
  {
    id: 'defense',
    name: 'Defense',
    description: 'While you are wearing armor, you gain a +1 bonus to AC. Add this on the Character tab if you use it.',
  },
  {
    id: 'dueling',
    name: 'Dueling',
    description:
      'When you are wielding a melee weapon in one hand and no other weapons, you gain a +2 bonus to damage rolls with that weapon.',
  },
  {
    id: 'great-weapon-fighting',
    name: 'Great Weapon Fighting',
    description:
      'When you roll a 1 or 2 on a damage die for an attack you make with a melee weapon you are wielding with two hands, you can reroll the die and must use the new roll. The weapon must have the two-handed or versatile property.',
  },
  {
    id: 'protection',
    name: 'Protection',
    description:
      'When a creature you can see attacks a target other than you that is within 5 feet of you, you can use your reaction to impose disadvantage on the attack roll. You must be wielding a shield.',
  },
  {
    id: 'two-weapon-fighting',
    name: 'Two-Weapon Fighting',
    description: 'When you engage in two-weapon fighting, you can add your ability modifier to the damage of the second attack.',
  },
]

export const PALADIN_FIGHTING_STYLE_IDS = [
  'defense',
  'dueling',
  'great-weapon-fighting',
  'protection',
] as const

export function paladinFightingStyles2014(): ChoiceOption[] {
  return FIGHTING_STYLES_2014.filter((row) =>
    (PALADIN_FIGHTING_STYLE_IDS as readonly string[]).includes(row.id),
  )
}

export const RANGER_FIGHTING_STYLE_IDS = [
  'archery',
  'defense',
  'dueling',
  'two-weapon-fighting',
] as const

export function rangerFightingStyles2014(): ChoiceOption[] {
  return FIGHTING_STYLES_2014.filter((row) =>
    (RANGER_FIGHTING_STYLE_IDS as readonly string[]).includes(row.id),
  )
}
