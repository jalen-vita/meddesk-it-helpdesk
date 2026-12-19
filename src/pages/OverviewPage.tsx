import { Link } from 'react-router-dom'
import { SEED_ACCOUNTS } from '../data/accounts'
import { SEED_TICKETS } from '../data/tickets'
import { loadJson, STORAGE_KEYS } from '../lib/storage'
import { queueStats } from '../lib/tickets'
import type { DomainAccount, Ticket } from '../types'

const competencies = [
  {
    title: 'Attention to Detail',
    text: 'SLA clocks, structured root-cause fields, and a PHI scanner that catches identifiers before a note is saved.',
  },
  {
    title: 'Customer Service',
    text: 'Plain-language reply templates and staff guides written for nurses, clerks, and remote coders.',
  },
  {
    title: 'Oral / Written Communication',
    text: 'Ticket updates explain the next step without jargon, and the SOP shows how notes should read.',
  },
  {
    title: 'Problem Solving',
    text: 'Decision trees and a log analyzer walk from cable and DHCP up through DNS, printers, and lockouts.',
  },
]

export function OverviewPage() {
  const tickets = loadJson<Ticket[]>(STORAGE_KEYS.tickets, SEED_TICKETS)
  const accounts = loadJson<DomainAccount[]>(STORAGE_KEYS.accounts, SEED_ACCOUNTS)
  const stats = queueStats(tickets, new Date('2026-12-19T16:30:00.000Z'))

  return (
    <>
      <section className="card">
        <p className="eyebrow">Portfolio demo for GS-9 IT Specialist (Customer Support)</p>
        <h2>Help desk work that stays calm, documented, and safe for a hospital floor.</h2>
        <p className="muted">
          This toolkit mirrors the daily work of a clinical customer-support technician:
          triage incidents, restore domain access with least privilege, diagnose end-user
          devices and network lines, and write updates that non-technical staff can follow.
          Every name, ticket, and log is synthetic.
        </p>
        <div className="actions">
          <Link className="btn teal" to="/tickets">
            Open the incident queue
          </Link>
          <Link className="btn secondary" to="/diagnostics">
            Run a diagnostic sample
          </Link>
        </div>
      </section>

      <section className="stats">
        <article className="stat">
          <span className="muted">Open tickets</span>
          <strong>{stats.open}</strong>
        </article>
        <article className="stat">
          <span className="muted">Investigating</span>
          <strong>{stats.investigating}</strong>
        </article>
        <article className="stat">
          <span className="muted">P1 still active</span>
          <strong>{stats.p1}</strong>
        </article>
        <article className="stat">
          <span className="muted">Directory users</span>
          <strong>{accounts.length}</strong>
        </article>
      </section>

      <section className="grid-2">
        <article className="card">
          <p className="eyebrow">What you can practice</p>
          <h3>Four workbenches, one clinic workflow</h3>
          <ul>
            <li>Filter the queue by Hardware/EUD, Network, Domain Accounts, or Software.</li>
            <li>Provision Nursing, Clinic Admin, Radiology, or IT Support accounts.</li>
            <li>Paste ipconfig, ping, tracert, or event logs and get fix steps.</li>
            <li>Hand staff a CAC, HIPAA lock, phishing, or VPN guide.</li>
          </ul>
        </article>
        <article className="card">
          <p className="eyebrow">Federal competencies</p>
          <h3>Mapped to how the work is done</h3>
          <div className="stack">
            {competencies.map((item) => (
              <div key={item.title}>
                <strong>{item.title}.</strong> {item.text}
              </div>
            ))}
          </div>
        </article>
      </section>
    </>
  )
}
