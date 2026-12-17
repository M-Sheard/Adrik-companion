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
} from './api.ts'
export { matchEngineSubject, matchLegacyClericResources } from './context.ts'
export type { EngineListResult, EngineMutateResult } from './api.ts'
export { completeProgression, engineIsReady, engineReadiness, primaryClassLevel } from './definition.ts'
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
export { spellcastingDelta, spellcastingSnapshot } from './spellcasting.ts'
export type {
  ClassEngineDefinition,
  ClassResourceView,
  EngineProgressionPreview,
  EngineSubject,
  MechanicInspection,
} from './types.ts'
export { SUBCLASS_CHOICE_ID } from './types.ts'
export {
  LEGACY_RESOURCE_IDS,
  dedicatedResource,
  isLegacyResourceId,
  legacyDedicatedViews,
} from './compatibility.ts'
