export {
  LEGACY_RESOURCE_IDS,
  dedicatedResource,
  isLegacyResourceId,
  legacyDedicatedViews,
} from './compatibility.ts'
export { completeProgression, engineIsReady, primaryClassLevel } from './definition.ts'
export {
  ALL_ARCHITECTURE_FIXTURES,
  FIXTURE_BARBARIAN,
  FIXTURE_CLERIC,
  FIXTURE_CLERIC_2014,
  FIXTURE_FIGHTER,
  FIXTURE_ROGUE,
  FIXTURE_UNIMPLEMENTED,
  FIXTURE_WARLOCK,
  FIXTURE_WIZARD,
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
  applyResourceRest,
  listClassResources,
  resourceMaximum,
  restoreClassResource,
  spendClassResource,
} from './resources.ts'
export {
  inspectFeatureMechanics,
  invalidChoices,
  requiredPendingChoices,
  resolveChoices,
  resolveFeatures,
  selectChoice,
  selectSubclass,
} from './resolve.ts'
export { spellcastingDelta, spellcastingSnapshot } from './spellcasting.ts'
export type {
  ClassEngineDefinition,
  ClassResourceView,
  EngineProgressionPreview,
  MechanicInspection,
} from './types.ts'
export { SUBCLASS_CHOICE_ID } from './types.ts'
