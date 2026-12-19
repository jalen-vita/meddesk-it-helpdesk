import { useMemo, useState } from 'react'
import { SEED_TICKETS } from '../data/tickets'
import { detectPhi, redactPhi } from '../lib/phiRedactor'
import { loadJson, saveJson, STORAGE_KEYS } from '../lib/storage'
import {
  addTicketNote,
  canTransition,
  customerTemplate,
  filterTickets,
  slaDueAt,
  slaState,
  TICKET_CATEGORIES,
  TICKET_PRIORITIES,
  TICKET_STATUSES,
  transitionTicket,
  updateResolution,
} from '../lib/tickets'
import type { Ticket, TicketCategory, TicketPriority, TicketStatus } from '../types'

function persist(tickets: Ticket[]) {
  saveJson(STORAGE_KEYS.tickets, tickets)
}

export function TicketsPage() {
  const [tickets, setTickets] = useState<Ticket[]>(() =>
    loadJson(STORAGE_KEYS.tickets, SEED_TICKETS),
  )
  const [selectedId, setSelectedId] = useState(tickets[0]?.id ?? '')
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState<TicketCategory | 'All'>('All')
  const [priority, setPriority] = useState<TicketPriority | 'All'>('All')
  const [status, setStatus] = useState<TicketStatus | 'All'>('All')
  const [noteDraft, setNoteDraft] = useState(
    'Caller mentioned MRN 00012345 and phone 719-555-0142 while describing the outage.',
  )
  const [banner, setBanner] = useState('')

  const visible = useMemo(
    () => filterTickets(tickets, { query, category, priority, status }),
    [tickets, query, category, priority, status],
  )
  const selected =
    visible.find((ticket) => ticket.id === selectedId) ?? visible[0] ?? null
  const liveScan = detectPhi(noteDraft)

  function replaceTicket(next: Ticket) {
    const updated = tickets.map((ticket) => (ticket.id === next.id ? next : ticket))
    setTickets(updated)
    persist(updated)
  }

  function moveStatus(to: TicketStatus) {
    if (!selected) return
    try {
      replaceTicket(transitionTicket(selected, to))
      setBanner(`Moved ${selected.id} to ${to}.`)
    } catch (error) {
      setBanner(error instanceof Error ? error.message : 'Status change blocked.')
    }
  }

  function saveNote() {
    if (!selected || !noteDraft.trim()) return
    const preview = redactPhi(noteDraft)
    const { ticket } = addTicketNote(selected, 'Jalen Boyd', noteDraft)
    replaceTicket(ticket)
    setNoteDraft('')
    setBanner(
      preview.hadPhi
        ? `Note saved with PHI/PII redacted: ${preview.matches.map((match) => match.kind).join(', ')}.`
        : 'Note saved. No PHI/PII patterns detected.',
    )
  }

  function saveResolution() {
    if (!selected) return
    replaceTicket(
      updateResolution(selected, {
        rootCause: selected.rootCause,
        resolution: selected.resolution,
        customerUpdate: selected.customerUpdate || customerTemplate(selected),
      }),
    )
    setBanner('Root cause and customer update saved. Identifiers were scanned first.')
  }

  return (
    <>
      <div className="page-head">
        <div>
          <p className="eyebrow">Incident triage</p>
          <h2>Help desk queue</h2>
        </div>
        <p className="muted">P1 = 1 hour · P2 = 4 hours · P3 = 8 hours · P4 = 24 hours</p>
      </div>

      <section className="card filters">
        <input
          aria-label="Search tickets"
          placeholder="Search ticket, clinic, user, or workstation"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
        <select
          aria-label="Filter by category"
          value={category}
          onChange={(event) => setCategory(event.target.value as TicketCategory | 'All')}
        >
          <option>All</option>
          {TICKET_CATEGORIES.map((item) => (
            <option key={item}>{item}</option>
          ))}
        </select>
        <select
          aria-label="Filter by priority"
          value={priority}
          onChange={(event) => setPriority(event.target.value as TicketPriority | 'All')}
        >
          <option>All</option>
          {TICKET_PRIORITIES.map((item) => (
            <option key={item}>{item}</option>
          ))}
        </select>
        <select
          aria-label="Filter by status"
          value={status}
          onChange={(event) => setStatus(event.target.value as TicketStatus | 'All')}
        >
          <option>All</option>
          {TICKET_STATUSES.map((item) => (
            <option key={item}>{item}</option>
          ))}
        </select>
      </section>

      {banner ? <div className="alert ok">{banner}</div> : null}

      <section className="grid-2">
        <div className="ticket-list">
          {visible.map((ticket) => {
            const sla = slaState(ticket, new Date('2026-12-19T16:30:00.000Z'))
            return (
              <button
                key={ticket.id}
                className={ticket.id === selected?.id ? 'ticket-row selected' : 'ticket-row'}
                onClick={() => {
                  setSelectedId(ticket.id)
                  document.getElementById('ticket-detail')?.scrollIntoView({
                    behavior: 'smooth',
                    block: 'start',
                  })
                }}
              >
                <div className="ticket-meta">
                  <strong>{ticket.id}</strong>
                  <span className={`badge ${ticket.priority}`}>{ticket.priority}</span>
                  <span className={`badge ${ticket.status}`}>{ticket.status}</span>
                  <span className="badge">{ticket.category}</span>
                  {sla === 'breached' ? <span className="badge breached">SLA breached</span> : null}
                </div>
                <div>{ticket.title}</div>
                <div className="muted">
                  {ticket.clinic} · {ticket.requester} · {ticket.workstation}
                </div>
              </button>
            )
          })}
        </div>

        {selected ? (
          <article id="ticket-detail" className="panel stack ticket-detail">
            <div>
              <p className="eyebrow">{selected.category}</p>
              <h3>
                {selected.id}: {selected.title}
              </h3>
              <p className="muted">{selected.summary}</p>
              <p className="muted">
                SLA due {slaDueAt(selected).toLocaleString()} · requester {selected.requester}
              </p>
            </div>

            <div className="actions">
              {TICKET_STATUSES.filter((item) => canTransition(selected.status, item)).map(
                (item) => (
                  <button key={item} className="btn" onClick={() => moveStatus(item)}>
                    Move to {item}
                  </button>
                ),
              )}
            </div>

            <label className="field">
              Root cause
              <textarea
                rows={3}
                value={selected.rootCause}
                onChange={(event) =>
                  replaceTicket({ ...selected, rootCause: event.target.value })
                }
              />
            </label>
            <label className="field">
              Resolution
              <textarea
                rows={3}
                value={selected.resolution}
                onChange={(event) =>
                  replaceTicket({ ...selected, resolution: event.target.value })
                }
              />
            </label>
            <label className="field">
              Customer update
              <textarea
                rows={3}
                value={selected.customerUpdate}
                onChange={(event) =>
                  replaceTicket({ ...selected, customerUpdate: event.target.value })
                }
              />
            </label>
            <div className="actions">
              <button
                className="btn secondary"
                onClick={() =>
                  replaceTicket({
                    ...selected,
                    customerUpdate: customerTemplate(selected),
                  })
                }
              >
                Insert customer template
              </button>
              <button className="btn teal" onClick={saveResolution}>
                Save resolution notes
              </button>
            </div>

            <div>
              <h3>Work notes</h3>
              {selected.notes.length === 0 ? (
                <p className="muted">No notes yet.</p>
              ) : (
                selected.notes.map((note) => (
                  <p key={note.id}>
                    <strong>{note.author}</strong> · {note.body}{' '}
                    {note.redacted ? (
                      <span className="badge breached">PHI redacted</span>
                    ) : null}
                  </p>
                ))
              )}
            </div>

            <label className="field">
              New note (HIPAA / PHI-PII guardrail scans before save)
              <textarea
                rows={4}
                value={noteDraft}
                onChange={(event) => setNoteDraft(event.target.value)}
              />
            </label>
            {liveScan.length > 0 ? (
              <div className="alert danger">
                Guardrail found {liveScan.map((match) => match.kind).join(', ')}. Saving
                will replace those values with redaction tokens.
              </div>
            ) : (
              <div className="alert ok">No SSN, MRN, DOB, phone, or email patterns in this draft.</div>
            )}
            <button className="btn" onClick={saveNote}>
              Save note
            </button>
          </article>
        ) : (
          <article className="panel">No tickets match those filters.</article>
        )}
      </section>
    </>
  )
}
