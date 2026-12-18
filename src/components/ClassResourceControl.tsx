import { useState } from 'react'
import type { CharacterStore } from '../hooks/useCharacter.ts'
import type { ClassResourceView } from '../logic/classAutomation.ts'
import { BigButton, Pip } from './ui.tsx'
import { ArcaneRecoveryModal, NaturalRecoveryModal } from './NaturalRecoveryModal.tsx'

function rechargeLabel(resource: ClassResourceView): string {
  const short = resource.recharge.short
  const long = resource.recharge.long
  if (short === 'all' && long === 'all') return 'Restores on a short or long rest'
  if (short === 'none' && long === 'all') return 'Restores on a long rest'
  if (short === 'all') return 'Restores on a short rest'
  if (long === 'all') return 'Restores on a long rest'
  if (short === 'one') return 'Regains one use on a short rest'
  return 'Does not restore automatically'
}

export function ClassResourceControl({
  store,
  resource,
  compact = false,
  onWhatItDoes,
}: {
  store: CharacterStore
  resource: ClassResourceView
  compact?: boolean
  onWhatItDoes?: () => void
}) {
  const [poolSpend, setPoolSpend] = useState(1)
  const [recoveryOpen, setRecoveryOpen] = useState(false)
  const isPool = resource.presentation === 'pool'
  const windowOpen =
    Boolean(resource.slotRecoveryWindow) && store.state.slotRecoveryWindow === resource.slotRecoveryWindow
  const isRecovery = Boolean(resource.slotRecoveryWindow)

  if (resource.unlimited) {
    return (
      <div>
        <p className={compact ? 'text-lg font-semibold' : 'text-2xl font-semibold'}>
          {resource.name} Unlimited
        </p>
        <p className="text-sm panel-muted">No use limit at this level</p>
        <p className="mt-2 text-sm">You can use this freely. The app does not spend a numbered use.</p>
      </div>
    )
  }

  return (
    <div>
      <p className={compact ? 'text-lg font-semibold' : 'text-2xl font-semibold'}>
        {resource.name} {resource.remaining}/{resource.max}
        {isPool ? ' hp' : ' uses left'}
      </p>
      <p className="text-sm panel-muted">{rechargeLabel(resource)}.</p>
      {isPool ? (
        <div className="mt-3 grid gap-2">
          <label className="text-sm">
            Spend
            <input
              type="number"
              min={1}
              max={resource.remaining}
              className="mt-1 min-h-12 w-full rounded-lg border border-[#c9b17a] bg-[#f7efdc] px-3"
              value={poolSpend}
              onChange={(event) => setPoolSpend(Math.max(1, Number(event.target.value) || 1))}
            />
          </label>
          <div className="grid grid-cols-2 gap-2">
            <BigButton
              tone="ember"
              disabled={resource.remaining <= 0}
              onClick={() => store.spendClassResource(resource.id, Math.min(poolSpend, resource.remaining))}
            >
              Spend
            </BigButton>
            <BigButton
              tone="ink"
              disabled={resource.used <= 0}
              onClick={() => store.restoreClassResource(resource.id, Math.min(poolSpend, resource.used))}
            >
              Restore
            </BigButton>
          </div>
        </div>
      ) : isRecovery ? (
        <div className="mt-3 grid gap-2">
          <p className="text-sm">
            {resource.slotRecoveryWindow === 'during-short-rest'
              ? 'Use this during a short rest, before the rest finishes. Open Short rest on this tab.'
              : 'Use this after you finish a short rest. Take a short rest first; this control is not available during the rest.'}
          </p>
          <div className="grid grid-cols-2 gap-2">
            <BigButton tone="ember" disabled={!windowOpen || resource.remaining <= 0} onClick={() => setRecoveryOpen(true)}>
              Recover slots
            </BigButton>
            {onWhatItDoes ? (
              <BigButton tone="ink" onClick={onWhatItDoes}>
                What it does
              </BigButton>
            ) : (
              <BigButton tone="ink" disabled>
                Restores after a long rest
              </BigButton>
            )}
          </div>
          {recoveryOpen && windowOpen ? (
            resource.slotRecoveryWindow === 'during-short-rest' ? (
              <NaturalRecoveryModal store={store} onClose={() => setRecoveryOpen(false)} />
            ) : (
              <ArcaneRecoveryModal store={store} onClose={() => setRecoveryOpen(false)} />
            )
          ) : null}
        </div>
      ) : (
        <>
          <div className="mt-3 flex flex-wrap gap-2">
            {Array.from({ length: resource.max }, (_, i) => (
              <Pip
                key={i}
                filled={i < resource.remaining}
                label={i < resource.remaining ? `Expend ${resource.name}` : `Restore ${resource.name}`}
                onClick={() => {
                  if (i < resource.remaining) store.spendClassResource(resource.id)
                  else store.restoreClassResource(resource.id)
                }}
              />
            ))}
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <BigButton
              tone="ember"
              disabled={resource.remaining <= 0}
              onClick={() => store.spendClassResource(resource.id)}
            >
              Use
            </BigButton>
            {onWhatItDoes ? (
              <BigButton tone="ink" onClick={onWhatItDoes}>
                What it does
              </BigButton>
            ) : (
              <BigButton tone="ink" disabled={resource.used <= 0} onClick={() => store.restoreClassResource(resource.id)}>
                Restore one
              </BigButton>
            )}
          </div>
        </>
      )}
    </div>
  )
}
