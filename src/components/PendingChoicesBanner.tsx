import { BigButton, Panel } from './ui.tsx'
import {
  pendingChoiceLabel,
  type PendingChoiceSummary,
} from '../logic/choiceCompletion.ts'

export function PendingChoicesBanner({
  summary,
  onOpenFeatures,
  onOpenSpells,
}: {
  summary: PendingChoiceSummary
  onOpenFeatures: () => void
  onOpenSpells: () => void
}) {
  const label = pendingChoiceLabel(summary)
  if (!label) return null
  const needsFeatures = summary.items.some((item) => item.route === 'features')
  const needsSpells = summary.items.some((item) => item.route === 'spells')
  return (
    <Panel>
      <p className="text-sm font-semibold">Pending choices · {summary.outstandingCount || summary.optionalCount}</p>
      <p className="mt-1 text-sm">{label}</p>
      <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
        {summary.items.map((item) => (
          <li key={item.id}>
            <strong>{item.prompt}</strong>
            {item.kind === 'required'
              ? ' — required'
              : item.kind === 'invalid'
                ? ' — invalid'
                : item.kind === 'spell'
                  ? ' — spell selection'
                  : ' — optional'}
            . {item.detail}
          </li>
        ))}
      </ul>
      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        {needsFeatures ? (
          <BigButton onClick={onOpenFeatures}>Open choices on Features</BigButton>
        ) : null}
        {needsSpells ? (
          <BigButton tone="ink" onClick={onOpenSpells}>
            Open spell selections
          </BigButton>
        ) : null}
      </div>
    </Panel>
  )
}
