import { describe, expect, it } from 'vitest'
import app from '../App.tsx?raw'

const labels = ['Combat', 'Spells', 'Features', 'Journal', 'Character']

describe('bottom navigation labels', () => {
  it('keeps all five full labels on one line with a usable touch target', () => {
    for (const label of labels) expect(app).toContain(`label: '${label}'`)
    expect(app).not.toContain('Char.')
    expect(app).toContain('whitespace-nowrap')
    expect(app).toContain('nav-btn')
    expect(app).toContain('data-bottom-nav="true"')
    expect(app).toContain('env(safe-area-inset-bottom)')
  })
})
