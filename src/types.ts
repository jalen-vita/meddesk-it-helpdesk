export type TicketCategory =
  | 'Hardware/EUD'
  | 'Network/Comm Lines'
  | 'Domain Accounts'
  | 'Software/Install'

export type TicketPriority = 'P1' | 'P2' | 'P3' | 'P4'

export type TicketStatus = 'Open' | 'Investigating' | 'Resolved'

export type PhiKind = 'SSN' | 'MRN' | 'DOB' | 'PHONE' | 'EMAIL'

export interface PhiMatch {
  kind: PhiKind
  value: string
  start: number
  end: number
  replacement: string
}

export interface RedactionResult {
  original: string
  redacted: string
  matches: PhiMatch[]
  hadPhi: boolean
}

export interface TicketNote {
  id: string
  author: string
  createdAt: string
  body: string
  redacted: boolean
  phiKinds: PhiKind[]
}

export interface Ticket {
  id: string
  title: string
  category: TicketCategory
  priority: TicketPriority
  status: TicketStatus
  requester: string
  clinic: string
  workstation: string
  openedAt: string
  slaHours: number
  summary: string
  rootCause: string
  resolution: string
  customerUpdate: string
  notes: TicketNote[]
}

export type AccountRole =
  | 'Nursing Staff'
  | 'Clinic Admin'
  | 'Radiology Tech'
  | 'IT Support'

export type AccountStatus = 'Active' | 'Locked' | 'Disabled'

export interface DomainAccount {
  id: string
  firstName: string
  lastName: string
  displayName: string
  samAccountName: string
  upn: string
  role: AccountRole
  department: string
  ou: string
  groups: string[]
  status: AccountStatus
  passwordLastSet: string
  lastLogon: string | null
  createdAt: string
}

export type AuditAction =
  | 'PROVISION'
  | 'PASSWORD_RESET'
  | 'LOCK'
  | 'UNLOCK'
  | 'OFFBOARD'
  | 'GROUP_CHANGE'

export interface AuditEntry {
  id: string
  timestamp: string
  actor: string
  action: AuditAction
  target: string
  detail: string
  powershell: string
}

export interface RoleTemplate {
  role: AccountRole
  ou: string
  groups: string[]
  description: string
  mailbox: boolean
}

export interface DiagnosticFinding {
  id: string
  severity: 'critical' | 'warning' | 'info' | 'ok'
  title: string
  evidence: string
  rootCause: string
  steps: string[]
  commands: string[]
}

export interface AnalyzerResult {
  logType: string
  summary: string
  findings: DiagnosticFinding[]
}

export interface DecisionNode {
  id: string
  prompt: string
  detail?: string
  yes?: string
  no?: string
  outcome?: {
    title: string
    cause: string
    actions: string[]
    customerScript: string
  }
}

export interface DecisionTree {
  id: string
  title: string
  symptom: string
  startId: string
  nodes: Record<string, DecisionNode>
}

export interface GuideArticle {
  id: string
  title: string
  audience: string
  minutes: number
  summary: string
  steps: string[]
  tips: string[]
}
