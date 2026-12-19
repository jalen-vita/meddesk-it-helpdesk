import type {
  AccountRole,
  AuditAction,
  AuditEntry,
  DomainAccount,
  RoleTemplate,
} from '../types'

export const ROLE_TEMPLATES: RoleTemplate[] = [
  {
    role: 'Nursing Staff',
    ou: 'OU=Nursing,OU=Clinical,DC=med,DC=local',
    groups: ['GG-EHR-Nursing', 'GG-Clinic-Print', 'GG-VPN-Clinical', 'GG-MFA-Required'],
    description: 'Charting, clinic printers, and VPN. No admin rights.',
    mailbox: true,
  },
  {
    role: 'Clinic Admin',
    ou: 'OU=Admin,OU=Clinical,DC=med,DC=local',
    groups: ['GG-EHR-FrontDesk', 'GG-Clinic-Print', 'GG-Scheduling', 'GG-MFA-Required'],
    description: 'Scheduling and front-desk EHR. No radiology or admin tools.',
    mailbox: true,
  },
  {
    role: 'Radiology Tech',
    ou: 'OU=Radiology,OU=Clinical,DC=med,DC=local',
    groups: ['GG-PACS-Tech', 'GG-EHR-Read', 'GG-Clinic-Print', 'GG-MFA-Required'],
    description: 'PACS modality workstations and read-only EHR.',
    mailbox: true,
  },
  {
    role: 'IT Support',
    ou: 'OU=HelpDesk,OU=IT,DC=med,DC=local',
    groups: ['GG-HelpDesk-Tier1', 'GG-EUD-Remote', 'GG-VPN-IT', 'GG-MFA-Required'],
    description: 'Help desk tools and remote support. Separate from daily user account.',
    mailbox: true,
  },
]

export function getRoleTemplate(role: AccountRole): RoleTemplate {
  const template = ROLE_TEMPLATES.find((item) => item.role === role)
  if (!template) {
    throw new Error(`Unknown role template: ${role}`)
  }
  return template
}

export function buildSamAccountName(firstName: string, lastName: string): string {
  const first = firstName.trim().charAt(0).toLowerCase()
  const last = lastName.trim().toLowerCase().replace(/[^a-z]/g, '')
  return `${first}${last}`.slice(0, 20)
}

export function buildUpn(samAccountName: string): string {
  return `${samAccountName}@med.local`
}

export function generateTempPassword(seed = Date.now()): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%'
  let value = seed
  let password = 'Med-'
  for (let i = 0; i < 10; i += 1) {
    value = (value * 1664525 + 1013904223) >>> 0
    password += alphabet[value % alphabet.length]
  }
  return password
}

function psQuote(value: string): string {
  return `'${value.replace(/'/g, "''")}'`
}

export function previewProvisionCommand(account: DomainAccount): string {
  const groups = account.groups.map((group) => psQuote(group)).join(', ')
  return [
    `# Dry-run preview — least-privilege clinic onboarding`,
    `New-ADUser -Name ${psQuote(account.displayName)} \``,
    `  -GivenName ${psQuote(account.firstName)} -Surname ${psQuote(account.lastName)} \``,
    `  -SamAccountName ${psQuote(account.samAccountName)} -UserPrincipalName ${psQuote(account.upn)} \``,
    `  -Path ${psQuote(account.ou)} -Enabled $true -ChangePasswordAtLogon $true \``,
    `  -AccountPassword (Read-Host -AsSecureString 'Temporary password')`,
    `foreach ($group in @(${groups})) {`,
    `  Add-ADGroupMember -Identity $group -Members ${psQuote(account.samAccountName)}`,
    `}`,
  ].join('\n')
}

export function previewPasswordResetCommand(samAccountName: string): string {
  return [
    `Unlock-ADAccount -Identity ${psQuote(samAccountName)}`,
    `Set-ADAccountPassword -Identity ${psQuote(samAccountName)} -Reset \``,
    `  -NewPassword (Read-Host -AsSecureString 'Temporary password')`,
    `Set-ADUser -Identity ${psQuote(samAccountName)} -ChangePasswordAtLogon $true`,
  ].join('\n')
}

export function previewLockCommand(samAccountName: string, lock: boolean): string {
  return lock
    ? [
        `# Administrative hold. Automatic lockouts are cleared with Unlock-ADAccount.`,
        `Disable-ADAccount -Identity ${psQuote(samAccountName)}`,
      ].join('\n')
    : `Enable-ADAccount -Identity ${psQuote(samAccountName)}\nUnlock-ADAccount -Identity ${psQuote(samAccountName)}`
}

export function previewOffboardCommand(account: DomainAccount): string {
  return [
    `Disable-ADAccount -Identity ${psQuote(account.samAccountName)}`,
    `Get-ADUser ${psQuote(account.samAccountName)} -Properties MemberOf |`,
    `  Select-Object -ExpandProperty MemberOf |`,
    `  ForEach-Object { Remove-ADGroupMember -Identity $_ -Members ${psQuote(account.samAccountName)} -Confirm:$false }`,
    `Move-ADObject -Identity (Get-ADUser ${psQuote(account.samAccountName)}).DistinguishedName \``,
    `  -TargetPath 'OU=Disabled,OU=IT,DC=med,DC=local'`,
  ].join('\n')
}

export function createAuditEntry(input: {
  actor: string
  action: AuditAction
  target: string
  detail: string
  powershell: string
  timestamp?: string
  sequence: number
}): AuditEntry {
  return {
    id: `AUD-${String(input.sequence).padStart(4, '0')}`,
    timestamp: input.timestamp ?? new Date().toISOString(),
    actor: input.actor,
    action: input.action,
    target: input.target,
    detail: input.detail,
    powershell: input.powershell,
  }
}

export function provisionAccount(input: {
  firstName: string
  lastName: string
  role: AccountRole
  department: string
  existing: DomainAccount[]
  now?: string
}): DomainAccount {
  const firstName = input.firstName.trim()
  const lastName = input.lastName.trim()
  if (!firstName || !lastName) {
    throw new Error('First and last name are required.')
  }

  const template = getRoleTemplate(input.role)
  let sam = buildSamAccountName(firstName, lastName)
  let suffix = 1
  const taken = new Set(input.existing.map((account) => account.samAccountName))
  while (taken.has(sam)) {
    sam = `${buildSamAccountName(firstName, lastName).slice(0, 18)}${suffix}`
    suffix += 1
  }

  const now = input.now ?? new Date().toISOString()
  return {
    id: `USR-${sam.toUpperCase()}`,
    firstName,
    lastName,
    displayName: `${lastName}, ${firstName}`,
    samAccountName: sam,
    upn: buildUpn(sam),
    role: input.role,
    department: input.department.trim() || template.role,
    ou: template.ou,
    groups: [...template.groups],
    status: 'Active',
    passwordLastSet: now,
    lastLogon: null,
    createdAt: now,
  }
}

export function resetPassword(account: DomainAccount, now = new Date().toISOString()): DomainAccount {
  if (account.status === 'Disabled') {
    throw new Error('Cannot reset a password on an offboarded account.')
  }
  return {
    ...account,
    status: account.status === 'Locked' ? 'Active' : account.status,
    passwordLastSet: now,
  }
}

export function setLocked(account: DomainAccount, locked: boolean): DomainAccount {
  if (account.status === 'Disabled') {
    throw new Error('Offboarded accounts stay disabled.')
  }
  return { ...account, status: locked ? 'Locked' : 'Active' }
}

export function offboardAccount(account: DomainAccount): DomainAccount {
  return {
    ...account,
    status: 'Disabled',
    groups: [],
    ou: 'OU=Disabled,OU=IT,DC=med,DC=local',
  }
}

export function searchAccounts(accounts: DomainAccount[], query: string): DomainAccount[] {
  const needle = query.trim().toLowerCase()
  if (!needle) return accounts
  return accounts.filter((account) =>
    [
      account.displayName,
      account.samAccountName,
      account.upn,
      account.role,
      account.department,
      account.status,
    ]
      .join(' ')
      .toLowerCase()
      .includes(needle),
  )
}
