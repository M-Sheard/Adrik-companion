export {
  applyResourceRest,
  inspectFeatureMechanics,
  invalidChoices,
  listClassResources,
  requiredPendingChoices,
  resolveChoicesFor as resolveChoices,
  resolveFeatures,
  resourceMaximum,
  restoreClassResource,
  selectChoice,
  selectSubclass,
  spendClassResource,
  spellcastingView,
} from './api.ts'
export {
  selectCantrip,
  selectPrepared,
  replaceKnownCantrip,
  learnKnownCantrip,
  highestPermittedSpellLevel,
} from './prepare.ts'
export { matchEngineSubject, matchLegacyClericResources } from './context.ts'
export type { EngineListResult, EngineMutateResult } from './api.ts'
export { completeProgression, engineIsReady, engineReadiness, primaryClassLevel } from './definition.ts'
export {
  ALL_ARCHITECTURE_FIXTURES,
  FIXTURE_BARBARIAN,
  FIXTURE_BARD_2014,
  FIXTURE_BARD_2024,
  FIXTURE_CLERIC,
  FIXTURE_CLERIC_2014,
  FIXTURE_DRUID_2014,
  FIXTURE_FIGHTER,
  FIXTURE_PALADIN_2014,
  FIXTURE_PALADIN_2024,
  FIXTURE_RANGER_2014,
  FIXTURE_RANGER_2024,
  FIXTURE_ROGUE,
  FIXTURE_SORCERER_2014,
  FIXTURE_SORCERER_2024,
  FIXTURE_THIRD_CASTER,
  FIXTURE_UNIMPLEMENTED,
  FIXTURE_UNSUPPORTED_SPELLCASTING,
  FIXTURE_WARLOCK,
  FIXTURE_WARLOCK_2024,
  FIXTURE_WIZARD,
  FIXTURE_WIZARD_2024,
  asSubject,
  sheetForFixture,
} from './fixtures.ts'
export {
  REGISTERED_MECHANIC_IDS,
  inspectMechanic,
  inspectMechanics,
  isRegisteredMechanic,
  mechanicsFromFeatures,
} from './mechanics.ts'
export { applyEngineProgression, previewEngineProgression } from './progression.ts'
export {
  alwaysPreparedIdsFor,
  grantedCantripIdsFor,
  cantripProgressionFromSpec,
  preparationLimitFor,
  projectSlotUsage,
  spellcastingDelta,
  spellcastingSnapshot,
} from './spellcasting.ts'
export {
  CLERIC_2014,
  CLERIC_CHANNEL_DIVINITY_ID,
  CLERIC_LIGHT_WARDING_FLARE_ID,
  LIGHT_DOMAIN_2014,
  destroyUndeadCrAt,
  engineDefinitionFor,
  productionClassDefinitions,
} from './production/index.ts'
export {
  ordinarySlotsAt,
  padSlotMaxes,
  pactSlotsAt,
  pactTableEntry,
  slotTableEntry,
  validatePactTable,
  validateRegisteredTables,
  validateSlotTable,
} from './slotTables.ts'
export type {
  ChoiceStatus,
  ClassEngineDefinition,
  ClassResourceView,
  EngineProgressionPreview,
  EngineSubject,
  CantripProgression,
  MechanicInspection,
  PreparationChange,
  PreparationLimit,
  ResolvedFeature,
  SpellCollection,
  SpellcastingView,
} from './types.ts'
export { SUBCLASS_CHOICE_ID } from './types.ts'
export {
  LEGACY_RESOURCE_IDS,
  dedicatedResource,
  isLegacyResourceId,
  legacyDedicatedViews,
} from './compatibility.ts'
