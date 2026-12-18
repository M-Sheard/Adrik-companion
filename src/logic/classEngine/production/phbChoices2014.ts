/**
 * Shared 2014 PHB choice lists used by more than one class or subclass.
 * Combat resolution stays player-facing; these options only record the pick.
 */

import type { ChoiceOption } from '../types.ts'

export const PHB_LANGUAGES: ChoiceOption[] = [
  { id: 'common', name: 'Common' },
  { id: 'dwarvish', name: 'Dwarvish' },
  { id: 'elvish', name: 'Elvish' },
  { id: 'giant', name: 'Giant' },
  { id: 'gnomish', name: 'Gnomish' },
  { id: 'goblin', name: 'Goblin' },
  { id: 'halfling', name: 'Halfling' },
  { id: 'orc', name: 'Orc' },
  { id: 'abyssal', name: 'Abyssal' },
  { id: 'celestial', name: 'Celestial' },
  { id: 'draconic', name: 'Draconic' },
  { id: 'deep-speech', name: 'Deep Speech' },
  { id: 'infernal', name: 'Infernal' },
  { id: 'primordial', name: 'Primordial' },
  { id: 'sylvan', name: 'Sylvan' },
  { id: 'undercommon', name: 'Undercommon' },
]

export const PHB_MUSICAL_INSTRUMENTS: ChoiceOption[] = [
  { id: 'bagpipes', name: 'Bagpipes' },
  { id: 'drum', name: 'Drum' },
  { id: 'dulcimer', name: 'Dulcimer' },
  { id: 'flute', name: 'Flute' },
  { id: 'lute', name: 'Lute' },
  { id: 'lyre', name: 'Lyre' },
  { id: 'horn', name: 'Horn' },
  { id: 'pan-flute', name: 'Pan flute' },
  { id: 'shawm', name: 'Shawm' },
  { id: 'viol', name: 'Viol' },
]

export const PHB_ARTISAN_TOOLS: ChoiceOption[] = [
  { id: 'alchemists-supplies', name: "Alchemist's supplies" },
  { id: 'brewers-supplies', name: "Brewer's supplies" },
  { id: 'calligraphers-supplies', name: "Calligrapher's supplies" },
  { id: 'carpenters-tools', name: "Carpenter's tools" },
  { id: 'cartographers-tools', name: "Cartographer's tools" },
  { id: 'cobblers-tools', name: "Cobbler's tools" },
  { id: 'cooks-utensils', name: "Cook's utensils" },
  { id: 'glassblowers-tools', name: "Glassblower's tools" },
  { id: 'jewelers-tools', name: "Jeweler's tools" },
  { id: 'leatherworkers-tools', name: "Leatherworker's tools" },
  { id: 'masons-tools', name: "Mason's tools" },
  { id: 'painters-supplies', name: "Painter's supplies" },
  { id: 'potters-tools', name: "Potter's tools" },
  { id: 'smiths-tools', name: "Smith's tools" },
  { id: 'tinkerers-tools', name: "Tinker's tools" },
  { id: 'weavers-tools', name: "Weaver's tools" },
  { id: 'woodcarvers-tools', name: "Woodcarver's tools" },
]

export const PHB_HUMANOID_RACES: ChoiceOption[] = [
  { id: 'humans', name: 'Humans' },
  { id: 'dwarves', name: 'Dwarves' },
  { id: 'elves', name: 'Elves' },
  { id: 'halflings', name: 'Halflings' },
  { id: 'gnomes', name: 'Gnomes' },
  { id: 'dragonborn', name: 'Dragonborn' },
  { id: 'tieflings', name: 'Tieflings' },
  { id: 'orcs', name: 'Orcs' },
  { id: 'goblins', name: 'Goblins' },
  { id: 'hobgoblins', name: 'Hobgoblins' },
  { id: 'bugbears', name: 'Bugbears' },
  { id: 'gnolls', name: 'Gnolls' },
  { id: 'kobolds', name: 'Kobolds' },
  { id: 'lizardfolk', name: 'Lizardfolk' },
  { id: 'merfolk', name: 'Merfolk' },
  { id: 'yuan-ti', name: 'Yuan-ti' },
]

export const PHB_DAMAGE_TYPES: ChoiceOption[] = [
  { id: 'acid', name: 'Acid' },
  { id: 'bludgeoning', name: 'Bludgeoning' },
  { id: 'cold', name: 'Cold' },
  { id: 'fire', name: 'Fire' },
  { id: 'force', name: 'Force' },
  { id: 'lightning', name: 'Lightning' },
  { id: 'necrotic', name: 'Necrotic' },
  { id: 'piercing', name: 'Piercing' },
  { id: 'poison', name: 'Poison' },
  { id: 'psychic', name: 'Psychic' },
  { id: 'radiant', name: 'Radiant' },
  { id: 'slashing', name: 'Slashing' },
  { id: 'thunder', name: 'Thunder' },
]

export function withToolGrant(options: ChoiceOption[]): ChoiceOption[] {
  return options.map((option) => ({ ...option, grantsToolProficiency: true }))
}

/** 2014 PHB Warlock Mystic Arcanum lists (complete eligible spells at each level). */
export const MYSTIC_ARCANUM_BY_LEVEL: Record<6 | 7 | 8 | 9, ChoiceOption[]> = {
  6: [
    { id: 'arcane-gate', name: 'Arcane Gate' },
    { id: 'circle-of-death', name: 'Circle of Death' },
    { id: 'conjure-fey', name: 'Conjure Fey' },
    { id: 'create-undead', name: 'Create Undead' },
    { id: 'eyebite', name: 'Eyebite' },
    { id: 'flesh-to-stone', name: 'Flesh to Stone' },
    { id: 'mass-suggestion', name: 'Mass Suggestion' },
    { id: 'true-seeing', name: 'True Seeing' },
  ],
  7: [
    { id: 'finger-of-death', name: 'Finger of Death' },
    { id: 'forcecage', name: 'Forcecage' },
    { id: 'plane-shift', name: 'Plane Shift' },
  ],
  8: [
    { id: 'demiplane', name: 'Demiplane' },
    { id: 'dominate-monster', name: 'Dominate Monster' },
    { id: 'feeblemind', name: 'Feeblemind' },
    { id: 'glibness', name: 'Glibness' },
    { id: 'power-word-stun', name: 'Power Word Stun' },
  ],
  9: [
    { id: 'astral-projection', name: 'Astral Projection' },
    { id: 'foresight', name: 'Foresight' },
    { id: 'imprisonment', name: 'Imprisonment' },
    { id: 'power-word-kill', name: 'Power Word Kill' },
    { id: 'true-polymorph', name: 'True Polymorph' },
  ],
}

export const FIEND_EXPANDED_SPELLS: { spellId: string; minClassLevel: number }[] = [
  { spellId: 'burning-hands', minClassLevel: 1 },
  { spellId: 'command', minClassLevel: 1 },
  { spellId: 'blindness-deafness', minClassLevel: 3 },
  { spellId: 'scorching-ray', minClassLevel: 3 },
  { spellId: 'fireball', minClassLevel: 5 },
  { spellId: 'stinking-cloud', minClassLevel: 5 },
  { spellId: 'fire-shield', minClassLevel: 7 },
  { spellId: 'wall-of-fire', minClassLevel: 7 },
  { spellId: 'flame-strike', minClassLevel: 9 },
  { spellId: 'insect-plague', minClassLevel: 9 },
]

export const ARCHFEY_EXPANDED_SPELLS: { spellId: string; minClassLevel: number }[] = [
  { spellId: 'faerie-fire', minClassLevel: 1 },
  { spellId: 'sleep', minClassLevel: 1 },
  { spellId: 'calm-emotions', minClassLevel: 3 },
  { spellId: 'phantasmal-force', minClassLevel: 3 },
  { spellId: 'blink', minClassLevel: 5 },
  { spellId: 'plant-growth', minClassLevel: 5 },
  { spellId: 'dominate-beast', minClassLevel: 7 },
  { spellId: 'greater-invisibility', minClassLevel: 7 },
  { spellId: 'dominate-person', minClassLevel: 9 },
  { spellId: 'seeming', minClassLevel: 9 },
]

export const GREAT_OLD_ONE_EXPANDED_SPELLS: { spellId: string; minClassLevel: number }[] = [
  { spellId: 'dissonant-whispers', minClassLevel: 1 },
  { spellId: 'hideous-laughter', minClassLevel: 1 },
  { spellId: 'detect-thoughts', minClassLevel: 3 },
  { spellId: 'phantasmal-force', minClassLevel: 3 },
  { spellId: 'clairvoyance', minClassLevel: 5 },
  { spellId: 'sending', minClassLevel: 5 },
  { spellId: 'dominate-beast', minClassLevel: 7 },
  { spellId: 'black-tentacles', minClassLevel: 7 },
  { spellId: 'dominate-person', minClassLevel: 9 },
  { spellId: 'telekinesis', minClassLevel: 9 },
]
