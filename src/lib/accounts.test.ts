import { describe, expect, it } from 'vitest'
import { SEED_ACCOUNTS } from '../data/accounts'
import {
  buildSamAccountName,
  createAuditEntry,
  getRoleTemplate,
  offboardAccount,
  previewProvisionCommand,
  provisionAccount,
  resetPassword,
  searchAccounts,
  setLocked,
} from './accounts'

describe('domain account manager', () => {
  it('builds a SAM name and applies the Nursing least-privilege template', () => {
    expect(buildSamAccountName('Alicia', 'Nguyen')).toBe('anguyen')
    const account = provisionAccount({
      firstName: 'Taylor',
      lastName: 'Brooks',
      role: 'Nursing Staff',
      department: 'Clinic 4',
      existing: SEED_ACCOUNTS,
      now: '2026-12-19T17:00:00.000Z',
    })
    const template = getRoleTemplate('Nursing Staff')
    expect(account.samAccountName).toBe('tbrooks')
    expect(account.ou).toBe(template.ou)
    expect(account.groups).toEqual(template.groups)
    expect(account.groups).not.toContain('Domain Admins')
    expect(previewProvisionCommand(account)).toContain('Add-ADGroupMember')
  })

  it('avoids SAM collisions and can search the directory', () => {
    const clone = provisionAccount({
      firstName: 'Jordan',
      lastName: 'Chen',
      role: 'Nursing Staff',
      department: 'Clinic 2',
      existing: SEED_ACCOUNTS,
    })
    expect(clone.samAccountName).not.toBe('jchen')
    expect(searchAccounts(SEED_ACCOUNTS, 'radiology')).toHaveLength(1)
  })

  it('resets, unlocks, and offboards with guardrails', () => {
    const locked = SEED_ACCOUNTS.find((account) => account.samAccountName === 'jchen')!
    const reset = resetPassword(locked, '2026-12-19T17:05:00.000Z')
    expect(reset.status).toBe('Active')
    expect(setLocked(reset, true).status).toBe('Locked')

    const disabled = SEED_ACCOUNTS.find((account) => account.status === 'Disabled')!
    expect(() => resetPassword(disabled)).toThrow(/offboarded/)
    expect(() => setLocked(disabled, false)).toThrow(/Offboarded/)

    const offboarded = offboardAccount(reset)
    expect(offboarded.status).toBe('Disabled')
    expect(offboarded.groups).toEqual([])
    expect(offboarded.ou).toContain('OU=Disabled')
  })

  it('writes sequential immutable audit ids', () => {
    const entry = createAuditEntry({
      actor: 'jboyd',
      action: 'PASSWORD_RESET',
      target: 'jchen',
      detail: 'Identity verified at Clinic 2 desk.',
      powershell: "Unlock-ADAccount -Identity 'jchen'",
      timestamp: '2026-12-19T17:06:00.000Z',
      sequence: 3,
    })
    expect(entry.id).toBe('AUD-0003')
    expect(entry.action).toBe('PASSWORD_RESET')
  })
})
