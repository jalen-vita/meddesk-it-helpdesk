import type {
  Ticket,
  TicketCategory,
  TicketNote,
  TicketPriority,
  TicketStatus,
} from '../types'
import { redactPhi, summarizePhiKinds } from './phiRedactor'

export const TICKET_CATEGORIES: TicketCategory[] = [
  'Hardware/EUD',
  'Network/Comm Lines',
  'Domain Accounts',
  'Software/Install',
]

export const TICKET_PRIORITIES: TicketPriority[] = ['P1', 'P2', 'P3', 'P4']

export const TICKET_STATUSES: TicketStatus[] = [
  'Open',
  'Investigating',
  'Resolved',
]

export const SLA_HOURS: Record<TicketPriority, number> = {
  P1: 1,
  P2: 4,
  P3: 8,
  P4: 24,
}

const STATUS_FLOW: Record<TicketStatus, TicketStatus[]> = {
  Open: ['Investigating'],
  Investigating: ['Resolved'],
  Resolved: ['Investigating'],
}

export interface TicketFilters {
  query: string
  category: TicketCategory | 'All'
  priority: TicketPriority | 'All'
  status: TicketStatus | 'All'
}

export function slaDueAt(ticket: Ticket): Date {
  return new Date(new Date(ticket.openedAt).getTime() + ticket.slaHours * 3600_000)
}

export function slaState(
  ticket: Ticket,
  now = new Date(),
): 'ok' | 'due-soon' | 'breached' | 'met' {
  if (ticket.status === 'Resolved') return 'met'
  const due = slaDueAt(ticket).getTime()
  const remaining = due - now.getTime()
  if (remaining < 0) return 'breached'
  if (remaining <= ticket.slaHours * 3600_000 * 0.25) return 'due-soon'
  return 'ok'
}

export function canTransition(from: TicketStatus, to: TicketStatus): boolean {
  return STATUS_FLOW[from].includes(to)
}

export function transitionTicket(ticket: Ticket, to: TicketStatus): Ticket {
  if (!canTransition(ticket.status, to)) {
    throw new Error(`Cannot move ${ticket.id} from ${ticket.status} to ${to}`)
  }
  return { ...ticket, status: to }
}

export function filterTickets(tickets: Ticket[], filters: TicketFilters): Ticket[] {
  const query = filters.query.trim().toLowerCase()
  return tickets.filter((ticket) => {
    if (filters.category !== 'All' && ticket.category !== filters.category) {
      return false
    }
    if (filters.priority !== 'All' && ticket.priority !== filters.priority) {
      return false
    }
    if (filters.status !== 'All' && ticket.status !== filters.status) {
      return false
    }
    if (!query) return true
    const haystack = [
      ticket.id,
      ticket.title,
      ticket.requester,
      ticket.clinic,
      ticket.workstation,
      ticket.summary,
      ticket.category,
    ]
      .join(' ')
      .toLowerCase()
    return haystack.includes(query)
  })
}

export function addTicketNote(
  ticket: Ticket,
  author: string,
  body: string,
  createdAt = new Date().toISOString(),
): { ticket: Ticket; note: TicketNote } {
  const scan = redactPhi(body)
  const note: TicketNote = {
    id: `${ticket.id}-N${ticket.notes.length + 1}`,
    author,
    createdAt,
    body: scan.redacted,
    redacted: scan.hadPhi,
    phiKinds: summarizePhiKinds(scan.matches),
  }
  return { ticket: { ...ticket, notes: [...ticket.notes, note] }, note }
}

export function updateResolution(
  ticket: Ticket,
  fields: Pick<Ticket, 'rootCause' | 'resolution' | 'customerUpdate'>,
): Ticket {
  return {
    ...ticket,
    rootCause: redactPhi(fields.rootCause).redacted,
    resolution: redactPhi(fields.resolution).redacted,
    customerUpdate: redactPhi(fields.customerUpdate).redacted,
  }
}

export function customerTemplate(ticket: Ticket): string {
  const first = ticket.requester.split(' ')[0] ?? ticket.requester
  switch (ticket.category) {
    case 'Hardware/EUD':
      return `Hi ${first}, this is the MedDesk IT help desk. I have ticket ${ticket.id} for the workstation issue in ${ticket.clinic}. I will check the device, keep you posted, and confirm when you can log back in. Please save any open work if the computer is still responding.`
    case 'Network/Comm Lines':
      return `Hi ${first}, I am working ticket ${ticket.id} for the network connection on ${ticket.workstation} in ${ticket.clinic}. I will test the cable, address, and clinic switch path, then call you with a plain-language update. You do not need to change any network settings yourself.`
    case 'Domain Accounts':
      return `Hi ${first}, I received ticket ${ticket.id} about your domain account. I will verify your identity, restore the least access you need for clinic work, and stay on the line while you sign in. Please do not share your password or CAC PIN with anyone, including IT.`
    case 'Software/Install':
      return `Hi ${first}, ticket ${ticket.id} is open for the software request in ${ticket.clinic}. I will confirm the approved package, install it on ${ticket.workstation}, and walk you through the first launch. If a restart is required I will schedule it around patient care.`
  }
}

export function queueStats(tickets: Ticket[], now = new Date()) {
  return {
    total: tickets.length,
    open: tickets.filter((ticket) => ticket.status === 'Open').length,
    investigating: tickets.filter((ticket) => ticket.status === 'Investigating')
      .length,
    resolved: tickets.filter((ticket) => ticket.status === 'Resolved').length,
    breached: tickets.filter((ticket) => slaState(ticket, now) === 'breached')
      .length,
    p1: tickets.filter(
      (ticket) => ticket.priority === 'P1' && ticket.status !== 'Resolved',
    ).length,
  }
}
