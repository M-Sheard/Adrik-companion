import { describe, expect, it } from 'vitest'
import { isNativeApp } from './nativeShell.ts'

describe('native shell on web', () => {
  it('does not treat the Vitest/jsdom environment as a Capacitor app', () => {
    expect(isNativeApp()).toBe(false)
  })
})
