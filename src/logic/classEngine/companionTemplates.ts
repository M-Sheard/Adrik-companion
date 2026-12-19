/**
 * Companion creation still imports these names. The creature library is the
 * source of the templates. Lookups return copies.
 */

export {
  beastMasterEligibility,
  beastMasterForm,
  beastMasterForms,
  challengeRatingValue,
  creatureEligibleFor,
  findFamiliarForm,
  findFamiliarForms,
  formatSpeeds,
  getCreatureTemplate,
  homebrewTemplate,
  pactChainForm,
  pactChainForms,
  searchCreatureTemplates,
  sizeRank,
  type CreatureTemplate as CompanionTemplate,
} from '../creatureLibrary.ts'

import { beastMasterForms, findFamiliarForms, pactChainForms } from '../creatureLibrary.ts'

export const FIND_FAMILIAR_FORMS = findFamiliarForms()
export const PACT_CHAIN_FORMS = pactChainForms()
export const BEAST_MASTER_FORMS = beastMasterForms()
