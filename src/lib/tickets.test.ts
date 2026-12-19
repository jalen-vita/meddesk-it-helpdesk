import { describe, expect, it } from 'vitest'
import { SEED_TICKETS } from '../data/tickets'
import {
  addTicketNote,
  canTransition,
  customerTemplate,
  filterTickets,
  queueStats,
  slaState,
  transitionTicket,
  updateResolution,
} from './tickets'

describe('ticket workflow', () => {
  it('filters by category, priority, status, and search text', () => {
    const radiology = filterTickets(SEED_TICKETS, {
      query: 'radiology',
      category: 'Network/Comm Lines',
      priority: 'P1',
      status: 'Investigating',
    })
    expect(radiology).toHaveLength(1)
    expect(radiology[0]?.id).toBe('MD-1042')
  })

  it('enforces Open to Investigating to Resolved', () => {
    const open = SEED_TICKETS.find((ticket) => ticket.id === 'MD-1043')
    expect(open).toBeDefined()
    expect(canTransition('Open', 'Resolved')).toBe(false)
    expect(() => transitionTicket(open!, 'Resolved')).toThrow(/Cannot move/)
    const investigating = transitionTicket(open!, 'Investigating')
    const resolved = transitionTicket(investigating, 'Resolved')
    expect(resolved.status).toBe('Resolved')
  })

  it('redacts PHI before a note is stored', () => {
    const ticket = SEED_TICKETS[0]!
    const { note } = addTicketNote(
      ticket,
      'Jalen Boyd',
      'User mentioned MRN 998877 and email patient.demo@example.mil',
    )
    expect(note.redacted).toBe(true)
    expect(note.body).toContain('[REDACTED-MRN]')
    expect(note.body).toContain('[REDACTED-EMAIL]')
    expect(note.body).not.toContain('998877')
  })

  it('redacts resolution fields and builds a customer template', () => {
    const ticket = SEED_TICKETS[1]!
    const updated = updateResolution(ticket, {
      rootCause: 'Lockout after bad PIN. Caller phone 719-555-0199.',
      resolution: 'Unlocked after identity proofing.',
      customerUpdate: 'Account unlocked.',
    })
    expect(updated.rootCause).toContain('[REDACTED-PHONE]')
    expect(customerTemplate(ticket)).toMatch(/domain account/i)
  })

  it('counts queue stats and SLA breach against a fixed clock', () => {
    const stats = queueStats(SEED_TICKETS, new Date('2026-12-19T16:30:00.000Z'))
    expect(stats.total).toBe(SEED_TICKETS.length)
    expect(stats.p1).toBeGreaterThan(0)
    const p1 = SEED_TICKETS.find((ticket) => ticket.id === 'MD-1042')!
    expect(slaState(p1, new Date('2026-12-19T16:30:00.000Z'))).toBe('breached')
  })
})
