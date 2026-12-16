import { describe, expect, it } from 'vitest'
import { createDefaultAdrik } from '../data/defaults.ts'
import { toBackup, validateBackup } from './validate.ts'

describe('backup import', () => {
  it('accepts a valid export', () => {
    const backup = toBackup(createDefaultAdrik(), new Date().toISOString())
    const result = validateBackup(backup)
    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.character.identity.name).toBe('Adrik Frostbeard')
      expect(result.character.ac).toBe(18)
    }
  })

  it('rejects invalid JSON shapes', () => {
    expect(validateBackup(null).ok).toBe(false)
    expect(validateBackup('adrik').ok).toBe(false)
    expect(validateBackup({ app: 'other-app', character: 3 }).ok).toBe(false)
  })

  it('rejects spells that are not a list', () => {
    const backup = toBackup(createDefaultAdrik(), new Date().toISOString())
    const broken = { ...backup, character: { ...backup.character, spells: 'fireball' } }
    const result = validateBackup(broken)
    expect(result.ok).toBe(false)
  })

  it('keeps Light Domain spells locked after import', () => {
    const backup = toBackup(createDefaultAdrik(), new Date().toISOString())
    backup.character.spells = backup.character.spells.filter((s) => s.kind !== 'domain')
    const result = validateBackup(backup)
    expect(result.ok).toBe(true)
    if (result.ok) {
      const domain = result.character.spells.filter((s) => s.kind === 'domain')
      expect(domain).toHaveLength(6)
      expect(domain.every((s) => s.locked)).toBe(true)
    }
  })
})
