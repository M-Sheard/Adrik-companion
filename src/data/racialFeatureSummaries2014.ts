/**
 * Concise, original summaries for the 2014 racial traits stored by the builder.
 * This catalogue is for sheet presentation; it does not reproduce PHB feature text.
 */
export type RacialFeatureTracking2014 = 'applied' | 'recorded' | 'manual'

export type RacialFeatureSummary2014 = {
  id: string
  name: string
  summary: string
  tracking: RacialFeatureTracking2014
}

export const RACIAL_FEATURE_SUMMARIES_2014: RacialFeatureSummary2014[] = [
  { id: 'variant-human-feat', name: 'Variant Human Feat', summary: 'You gain one feat of your choice at 1st level. The selected feat and its ability increase, where applicable, are recorded on the character.', tracking: 'recorded' },
  { id: 'darkvision-120', name: 'Darkvision (120 ft.)', summary: 'In darkness, you see as if in dim light; in dim light, you see as if in bright light. Colours are not distinguished in darkness.', tracking: 'recorded' },
  { id: 'drow-weapon-training', name: 'Drow Weapon Training', summary: 'Proficiency with rapiers, shortswords and hand crossbows.', tracking: 'manual' },
  { id: 'sunlight-sensitivity', name: 'Sunlight Sensitivity', summary: 'Direct sunlight hinders your sight-based Perception checks and attacks that rely on sight.', tracking: 'manual' },
  { id: 'drow-magic', name: 'Drow Magic', summary: 'You know Dancing Lights; Faerie Fire is available from 3rd level and Darkness from 5th level, each once per long rest.', tracking: 'recorded' },
  { id: 'darkvision-60', name: 'Darkvision (60 ft.)', summary: 'In darkness, you see as if in dim light; in dim light, you see as if in bright light. Colours are not distinguished in darkness.', tracking: 'recorded' },
  { id: 'dwarven-resilience', name: 'Dwarven Resilience', summary: 'You have advantage on saving throws against poison and resistance to poison damage.', tracking: 'manual' },
  { id: 'dwarven-combat-training', name: 'Dwarven Combat Training', summary: 'Proficiency with battleaxes, handaxes, light hammers and warhammers.', tracking: 'manual' },
  { id: 'stonecunning', name: 'Stonecunning', summary: 'Double your proficiency bonus on History checks about the origin of stonework.', tracking: 'manual' },
  { id: 'dwarven-toughness', name: 'Dwarven Toughness', summary: 'Your maximum hit points increase by 1 for every character level.', tracking: 'applied' },
  { id: 'dwarven-armor-training', name: 'Dwarven Armour Training', summary: 'Proficiency with light and medium armour.', tracking: 'manual' },
  { id: 'keen-senses', name: 'Keen Senses', summary: 'You gain proficiency in Perception.', tracking: 'applied' },
  { id: 'fey-ancestry', name: 'Fey Ancestry', summary: 'You have advantage on saves against being charmed, and magic cannot put you to sleep.', tracking: 'manual' },
  { id: 'trance', name: 'Trance', summary: 'You meditate for 4 hours instead of sleeping for 8.', tracking: 'manual' },
  { id: 'elf-weapon-training', name: 'Elf Weapon Training', summary: 'Proficiency with longswords, shortswords, longbows and shortbows.', tracking: 'manual' },
  { id: 'fleet-of-foot', name: 'Fleet of Foot', summary: 'Your walking speed is 35 feet.', tracking: 'applied' },
  { id: 'mask-of-the-wild', name: 'Mask of the Wild', summary: 'You can attempt to hide when natural phenomena lightly obscure you.', tracking: 'manual' },
  { id: 'lucky', name: 'Lucky', summary: 'When an attack roll, ability check or saving throw shows a natural 1, you can reroll the d20 and must use the new result.', tracking: 'manual' },
  { id: 'brave', name: 'Brave', summary: 'You have advantage on saving throws against being frightened.', tracking: 'manual' },
  { id: 'halfling-nimbleness', name: 'Halfling Nimbleness', summary: 'You can move through the space of a creature at least one size larger than you.', tracking: 'manual' },
  { id: 'naturally-stealthy', name: 'Naturally Stealthy', summary: 'You can attempt to hide behind a creature at least one size larger than you.', tracking: 'manual' },
  { id: 'stout-resilience', name: 'Stout Resilience', summary: 'You have advantage on saving throws against poison and resistance to poison damage.', tracking: 'manual' },
  { id: 'draconic-ancestry', name: 'Draconic Ancestry', summary: 'Your chosen ancestry determines your breath weapon and damage resistance.', tracking: 'recorded' },
  { id: 'breath-weapon', name: 'Breath Weapon', summary: 'You exhale energy in the shape and damage type set by your ancestry. The sheet calculates its damage dice and save DC and tracks its short-rest use; roll damage separately.', tracking: 'applied' },
  { id: 'damage-resistance', name: 'Damage Resistance', summary: 'You have resistance to the damage type associated with your ancestry.', tracking: 'recorded' },
  { id: 'gnome-cunning', name: 'Gnome Cunning', summary: 'You have advantage on Intelligence, Wisdom and Charisma saving throws against magic.', tracking: 'manual' },
  { id: 'natural-illusionist', name: 'Natural Illusionist', summary: 'You know the Minor Illusion cantrip.', tracking: 'recorded' },
  { id: 'speak-with-small-beasts', name: 'Speak with Small Beasts', summary: 'You can communicate simple ideas with Small or smaller beasts.', tracking: 'manual' },
  { id: 'artificers-lore', name: 'Artificer’s Lore', summary: 'Double your proficiency bonus on History checks about magic, alchemy or technology.', tracking: 'manual' },
  { id: 'tinker', name: 'Tinker', summary: "You have tinkers tools proficiency and can make small clockwork devices with them.", tracking: 'manual' },
  { id: 'skill-versatility', name: 'Skill Versatility', summary: 'You gain proficiency in two skills of your choice.', tracking: 'applied' },
  { id: 'menacing', name: 'Menacing', summary: 'You gain proficiency in Intimidation.', tracking: 'applied' },
  { id: 'relentless-endurance', name: 'Relentless Endurance', summary: 'Once per long rest, when damage would reduce you to 0 hit points but not kill you outright, you can use the sheet control to restore yourself to 1 hit point.', tracking: 'applied' },
  { id: 'savage-attacks', name: 'Savage Attacks', summary: 'When you score a critical hit with a melee weapon attack, add one extra weapon damage die.', tracking: 'manual' },
  { id: 'hellish-resistance', name: 'Hellish Resistance', summary: 'You have resistance to fire damage.', tracking: 'recorded' },
  { id: 'infernal-legacy', name: 'Infernal Legacy', summary: 'You know Thaumaturgy; Hellish Rebuke is available from 3rd level and Darkness from 5th level, each once per long rest.', tracking: 'recorded' },
]

export function racialFeatureSummary2014(id: string): RacialFeatureSummary2014 | null {
  return RACIAL_FEATURE_SUMMARIES_2014.find((feature) => feature.id === id) ?? null
}
