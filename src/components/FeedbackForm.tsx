import { useState, type FormEvent } from 'react'
import { Capacitor } from '@capacitor/core'
import packageJson from '../../package.json'
import { BigButton, Field, Panel, TextArea, TextInput } from './ui.tsx'

type ReportType = 'bug' | 'suggestion'

// The publishable key is designed for client-side use. Database tables remain
// private behind RLS; all writes go through the validated Edge Function.
const endpoint = import.meta.env.VITE_FEEDBACK_ENDPOINT?.trim()
  || 'https://fzqtjjmjdttyiyhtyaqe.supabase.co/functions/v1/submit-feedback'
const publishableKey = 'sb_publishable_DXi49nFEqKSp7pSgD-Yh8Q_x7PmFr92'

export function FeedbackForm() {
  const [type, setType] = useState<ReportType>('bug')
  const [description, setDescription] = useState('')
  const [steps, setSteps] = useState('')
  const [email, setEmail] = useState('')
  const [consent, setConsent] = useState(false)
  const [sending, setSending] = useState(false)
  const [message, setMessage] = useState<string | null>(null)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!consent || description.trim().length < 10 || sending) return
    setSending(true)
    setMessage(null)
    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          apikey: publishableKey,
          authorization: `Bearer ${publishableKey}`,
        },
        body: JSON.stringify({
          type,
          description: description.trim(),
          steps: steps.trim(),
          email: email.trim(),
          platform: Capacitor.isNativePlatform() ? Capacitor.getPlatform() : 'web',
          appVersion: packageJson.version,
          userAgent: navigator.userAgent,
          website: '',
        }),
      })
      const result = await response.json() as { reference?: string; error?: string }
      if (!response.ok || !result.reference) throw new Error(result.error ?? 'The report could not be sent.')
      setMessage(`Report received. Reference: ${result.reference}`)
      setDescription('')
      setSteps('')
      setEmail('')
      setConsent(false)
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'The report could not be sent. Please try again.')
    } finally {
      setSending(false)
    }
  }

  return (
    <Panel>
      <h2 className="text-2xl">Send feedback</h2>
      <p className="text-sm panel-muted">
        Report a problem or suggest an improvement. Reports are stored privately and are separate from your character data.
      </p>
      <form className="mt-3 space-y-3" onSubmit={(event) => void submit(event)}>
        <Field label="Report type">
          <select value={type} onChange={(event) => setType(event.target.value as ReportType)}
            className="min-h-12 w-full rounded-lg border border-[#c9b17a] bg-[#f7efdc] px-3 text-base text-[#24190f]">
            <option value="bug">Report a problem</option>
            <option value="suggestion">Suggest an improvement</option>
          </select>
        </Field>
        <Field label="What happened?">
          <TextArea value={description} onChange={setDescription} rows={5}
            placeholder="Describe the problem or idea (at least 10 characters)." />
        </Field>
        <Field label="Steps / extra details" hint="Optional. For a bug, include what you did and what you expected to happen.">
          <TextArea value={steps} onChange={setSteps} rows={3} placeholder="Steps to reproduce, expected result, actual result…" />
        </Field>
        <Field label="Email address" hint="Optional. Include this only if you would like us to contact you about the report.">
          <TextInput value={email} onChange={setEmail} type="email" placeholder="you@example.com" />
        </Field>
        <label className="flex items-start gap-3 text-sm">
          <input type="checkbox" checked={consent} onChange={(event) => setConsent(event.target.checked)} className="mt-1" />
          <span>I agree to send this report, app version, platform and basic browser/device user-agent information to help investigate it. I have not included passwords or private character/campaign information.</span>
        </label>
        <BigButton type="submit" disabled={!consent || description.trim().length < 10 || sending}>
          {sending ? 'Sending…' : 'Submit report'}
        </BigButton>
      </form>
      {message ? <p role="status" aria-live="polite" className="mt-3 rounded-lg border border-[var(--line)] p-3 text-sm">{message}</p> : null}
      <p className="mt-3 text-xs panel-muted">
        No character sheets, campaign notes, backups or screenshots are attached. Contact email is optional.
      </p>
    </Panel>
  )
}
