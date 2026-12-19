import { useMemo, useState } from 'react'
import { SEED_ACCOUNTS, SEED_AUDIT } from '../data/accounts'
import {
  buildSamAccountName,
  createAuditEntry,
  getRoleTemplate,
  offboardAccount,
  previewLockCommand,
  previewOffboardCommand,
  previewPasswordResetCommand,
  previewProvisionCommand,
  provisionAccount,
  resetPassword,
  ROLE_TEMPLATES,
  searchAccounts,
  setLocked,
} from '../lib/accounts'
import { loadJson, saveJson, STORAGE_KEYS } from '../lib/storage'
import type { AccountRole, AuditEntry, DomainAccount } from '../types'

export function AccountsPage() {
  const [accounts, setAccounts] = useState<DomainAccount[]>(() =>
    loadJson(STORAGE_KEYS.accounts, SEED_ACCOUNTS),
  )
  const [audit, setAudit] = useState<AuditEntry[]>(() =>
    loadJson(STORAGE_KEYS.audit, SEED_AUDIT),
  )
  const [query, setQuery] = useState('')
  const [selectedSam, setSelectedSam] = useState(accounts[0]?.samAccountName ?? '')
  const [firstName, setFirstName] = useState('Taylor')
  const [lastName, setLastName] = useState('Brooks')
  const [role, setRole] = useState<AccountRole>('Nursing Staff')
  const [department, setDepartment] = useState('Primary Care Clinic 4')
  const [actionPreview, setActionPreview] = useState<string | null>(null)
  const [message, setMessage] = useState('')

  const visible = useMemo(() => searchAccounts(accounts, query), [accounts, query])
  const selected = accounts.find((account) => account.samAccountName === selectedSam) ?? visible[0]
  const template = getRoleTemplate(role)
  const formPreview = useMemo(() => {
    try {
      const draft = provisionAccount({
        firstName,
        lastName,
        role,
        department,
        existing: accounts,
      })
      return previewProvisionCommand(draft)
    } catch {
      return '# Enter a first and last name to preview the New-ADUser command.'
    }
  }, [firstName, lastName, role, department, accounts])
  const preview = actionPreview ?? formPreview

  function commit(nextAccounts: DomainAccount[], entry: AuditEntry, nextPreview: string) {
    const nextAudit = [...audit, entry]
    setAccounts(nextAccounts)
    setAudit(nextAudit)
    saveJson(STORAGE_KEYS.accounts, nextAccounts)
    saveJson(STORAGE_KEYS.audit, nextAudit)
    setActionPreview(nextPreview)
    setMessage(entry.detail)
  }

  function handleProvision() {
    try {
      const account = provisionAccount({
        firstName,
        lastName,
        role,
        department,
        existing: accounts,
      })
      const command = previewProvisionCommand(account)
      const baseSam = buildSamAccountName(firstName, lastName)
      const collisionNote =
        account.samAccountName === baseSam
          ? ''
          : ` Base SAM ${baseSam} was already taken, so ${account.samAccountName} was assigned.`
      const entry = createAuditEntry({
        actor: 'jboyd',
        action: 'PROVISION',
        target: account.samAccountName,
        detail: `Provisioned ${account.displayName} as ${account.role} with least-privilege groups.${collisionNote}`,
        powershell: command,
        sequence: audit.length + 1,
      })
      commit([...accounts, account], entry, command)
      setSelectedSam(account.samAccountName)
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Provision failed.')
    }
  }

  function updateSelected(
    mutator: (account: DomainAccount) => DomainAccount,
    action: AuditEntry['action'],
    detail: string,
    command: string,
  ) {
    if (!selected) return
    try {
      const next = mutator(selected)
      commit(
        accounts.map((account) =>
          account.samAccountName === selected.samAccountName ? next : account,
        ),
        createAuditEntry({
          actor: 'jboyd',
          action,
          target: selected.samAccountName,
          detail,
          powershell: command,
          sequence: audit.length + 1,
        }),
        command,
      )
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Account action failed.')
    }
  }

  return (
    <>
      <div className="page-head">
        <div>
          <p className="eyebrow">Simulated Active Directory</p>
          <h2>Domain account manager</h2>
        </div>
        <p className="muted">Role templates enforce least privilege. Every action writes an audit row.</p>
      </div>

      {message ? <div className="alert ok">{message}</div> : null}

      <section className="grid-2">
        <article className="card stack">
          <h3>Provision a clinic user</h3>
          <label className="field">
            First name
            <input
              value={firstName}
              onChange={(event) => {
                setFirstName(event.target.value)
                setActionPreview(null)
              }}
            />
          </label>
          <label className="field">
            Last name
            <input
              value={lastName}
              onChange={(event) => {
                setLastName(event.target.value)
                setActionPreview(null)
              }}
            />
          </label>
          <label className="field">
            Role template
            <select
              value={role}
              onChange={(event) => {
                setRole(event.target.value as AccountRole)
                setActionPreview(null)
              }}
            >
              {ROLE_TEMPLATES.map((item) => (
                <option key={item.role}>{item.role}</option>
              ))}
            </select>
          </label>
          <label className="field">
            Department
            <input
              value={department}
              onChange={(event) => {
                setDepartment(event.target.value)
                setActionPreview(null)
              }}
            />
          </label>
          <p className="muted">{template.description}</p>
          <p>
            <strong>OU:</strong> {template.ou}
          </p>
          <p>
            <strong>Groups:</strong> {template.groups.join(', ')}
          </p>
          <button className="btn teal" onClick={handleProvision}>
            Provision account
          </button>
        </article>

        <article className="card stack">
          <h3>Directory</h3>
          <input
            aria-label="Search accounts"
            placeholder="Search name, SAM, role, or status"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
          <div className="ticket-list">
            {visible.length === 0 ? (
              <p className="muted">No directory users match that search.</p>
            ) : null}
            {visible.map((account) => (
              <button
                key={account.id}
                className={
                  account.samAccountName === selected?.samAccountName
                    ? 'ticket-row selected'
                    : 'ticket-row'
                }
                onClick={() => setSelectedSam(account.samAccountName)}
              >
                <div className="ticket-meta">
                  <strong>{account.displayName}</strong>
                  <span className={`badge ${account.status}`}>{account.status}</span>
                </div>
                <div className="muted">
                  {account.samAccountName} · {account.role} · {account.department}
                </div>
              </button>
            ))}
          </div>
        </article>
      </section>

      {selected ? (
        <section className="card stack">
          <h3>
            {selected.displayName} ({selected.upn})
          </h3>
          <p className="muted">
            {selected.ou} · groups: {selected.groups.join(', ') || 'none'}
          </p>
          <div className="actions">
            <button
              className="btn"
              onClick={() =>
                updateSelected(
                  (account) => resetPassword(account),
                  'PASSWORD_RESET',
                  `Password reset for ${selected.samAccountName}. Temporary secret delivered out of band; change required at next logon.`,
                  previewPasswordResetCommand(selected.samAccountName),
                )
              }
            >
              Reset password
            </button>
            <button
              className="btn secondary"
              onClick={() =>
                updateSelected(
                  (account) => setLocked(account, true),
                  'LOCK',
                  `Locked ${selected.samAccountName} pending identity or security review.`,
                  previewLockCommand(selected.samAccountName, true),
                )
              }
            >
              Lock
            </button>
            <button
              className="btn secondary"
              onClick={() =>
                updateSelected(
                  (account) => setLocked(account, false),
                  'UNLOCK',
                  `Unlocked ${selected.samAccountName} after identity proofing.`,
                  previewLockCommand(selected.samAccountName, false),
                )
              }
            >
              Unlock
            </button>
            <button
              className="btn danger"
              onClick={() =>
                updateSelected(
                  (account) => offboardAccount(account),
                  'OFFBOARD',
                  `Offboarded ${selected.samAccountName}: disabled, groups removed, moved to Disabled OU.`,
                  previewOffboardCommand(selected),
                )
              }
            >
              Offboard
            </button>
          </div>
        </section>
      ) : null}

      <section className="grid-2">
        <article className="card">
          <h3>PowerShell preview</h3>
          <pre>{preview}</pre>
        </article>
        <article className="card">
          <h3>Immutable audit log</h3>
          <p className="muted">Entries append only. This demo does not offer edit or delete.</p>
          <table className="audit-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Action</th>
                <th>Target</th>
                <th>Detail</th>
              </tr>
            </thead>
            <tbody>
              {audit.map((entry) => (
                <tr key={entry.id}>
                  <td>{entry.id}</td>
                  <td>{entry.action}</td>
                  <td>{entry.target}</td>
                  <td>{entry.detail}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </article>
      </section>
    </>
  )
}
