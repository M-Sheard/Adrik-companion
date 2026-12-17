import { BigButton } from './ui.tsx'
import { SUBCLASS_CHOICE_ID, type ChoiceStatus } from '../logic/classEngine/index.ts'

function nextChoiceSelection(choice: ChoiceStatus, optionId: string): string[] | null {
  if (choice.selected.includes(optionId)) {
    return choice.selected.filter((id) => id !== optionId)
  }
  if (choice.pick === 1) return [optionId]
  if (choice.selected.length >= choice.pick) return null
  return [...choice.selected, optionId]
}

export function ChoiceList({
  choices,
  message,
  onSelect,
  onSelectSubclass,
  onMessage,
}: {
  choices: ChoiceStatus[]
  message?: string | null
  onSelect: (featureId: string, optionIds: string[]) => { ok: true } | { ok: false; errors: string[] }
  onSelectSubclass?: (subclassId: string) => { ok: true } | { ok: false; errors: string[] }
  onMessage?: (message: string | null) => void
}) {
  if (!choices.length) return null

  function report(result: { ok: true } | { ok: false; errors: string[] }, fallback: string) {
    onMessage?.(result.ok ? null : result.errors[0] ?? fallback)
  }

  return (
    <div>
      {message ? (
        <p className="mb-2 rounded-lg border border-[#c44532] p-2 text-sm">{message}</p>
      ) : null}
      <ul className="space-y-3 text-sm">
        {choices.map((choice) => (
          <li key={`${choice.featureId}:${choice.choiceId}`} id={`choice-${choice.featureId}`}>
            <p className="font-semibold">{choice.prompt}</p>
            <p className="panel-muted">
              {choice.kind === 'completed'
                ? 'Complete'
                : choice.kind === 'required-pending'
                  ? 'Required — not yet chosen'
                  : choice.kind === 'invalid'
                    ? 'Invalid selection'
                    : 'Optional'}
              {choice.selected.length ? ` · selected: ${choice.selected.join(', ')}` : ''}
            </p>
            {choice.choiceId === SUBCLASS_CHOICE_ID ? (
              choice.kind !== 'completed' ? (
                <div className="mt-2 grid gap-2">
                  {choice.options.map((option) => (
                    <BigButton
                      key={option.id}
                      tone={option.id === choice.selected[0] ? 'gold' : 'ink'}
                      onClick={() => {
                        const result = onSelectSubclass
                          ? onSelectSubclass(option.id)
                          : { ok: false as const, errors: ['Subclass selection is not available here.'] }
                        report(result, 'Could not select that subclass.')
                      }}
                    >
                      {option.name}
                      {option.description ? ` — ${option.description}` : ''}
                    </BigButton>
                  ))}
                </div>
              ) : null
            ) : (
              <div className="mt-2 grid gap-2">
                <p className="panel-muted">
                  {choice.selected.length}/{choice.pick} selected
                  {choice.prerequisite.message ? ` · ${choice.prerequisite.message}` : ''}
                  {!choice.prerequisite.message && choice.eligibleOptionIds.length === 0
                    ? ' · no eligible options yet (meet the listed requirements first)'
                    : ''}
                </p>
                {choice.prerequisite.sourceFeatureIds[0] ? (
                  <a className="text-sm underline" href={`#choice-${choice.prerequisite.sourceFeatureIds[0]}`}>
                    Go to {choice.prerequisite.message.replace(/^Complete /, '').replace(/ first\.$/, '')}
                  </a>
                ) : null}
                {choice.options.map((option) => {
                  const selected = choice.selected.includes(option.id)
                  const eligible = choice.eligibleOptionIds.includes(option.id)
                  return (
                    <div key={option.id}>
                      <BigButton
                        tone={selected ? 'gold' : 'ink'}
                        disabled={!selected && !eligible}
                        onClick={() => {
                          const next = nextChoiceSelection(choice, option.id)
                          if (!next) {
                            onMessage?.(`Deselect one option before choosing another (${choice.pick} allowed).`)
                            return
                          }
                          report(onSelect(choice.featureId, next), 'Could not save that choice.')
                        }}
                      >
                        {option.name}
                        {selected ? ' · selected' : ''}
                        {!eligible && !selected ? ' · not eligible' : ''}
                      </BigButton>
                      {option.description ? <p className="mt-1 text-xs panel-muted">{option.description}</p> : null}
                    </div>
                  )
                })}
              </div>
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}
