import { SKILLS } from '../../../types.ts'
import type { ChoiceOption, FeatureDefinition } from '../types.ts'

export function skillChoiceOptions(ids: readonly string[], countLabel: string): ChoiceOption[] {
  return ids.map((id) => {
    const skill = SKILLS.find((row) => row.id === id)
    return {
      id,
      name: skill?.name ?? id,
      description: `Class skill. Counts toward the ${countLabel}.`,
      grantsSkillProficiency: true,
    }
  })
}

export function classSkillFeature(
  featureId: string,
  pick: number,
  skillIds: readonly string[],
  prompt: string,
): FeatureDefinition {
  return {
    id: featureId,
    name: 'Skills',
    level: 1,
    source: 'class',
    grant: 'choice',
    description: `${prompt}.`,
    choice: {
      id: 'class-skills',
      prompt,
      pick,
      deferrable: false,
      options: skillChoiceOptions(skillIds, prompt),
    },
  }
}
