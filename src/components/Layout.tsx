import { NavLink, Outlet } from 'react-router-dom'

const links = [
  { to: '/', label: 'Overview', end: true },
  { to: '/tickets', label: 'Incident Queue' },
  { to: '/accounts', label: 'Domain Accounts' },
  { to: '/diagnostics', label: 'Diagnostics' },
  { to: '/guides', label: 'Staff Guides' },
]

export function Layout() {
  return (
    <div className="app-shell">
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <header className="topbar">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true">
            MD
          </span>
          <div>
            <p className="brand-kicker">Clinical IT help desk · training desk</p>
            <h1>MedDesk IT</h1>
            <p className="brand-sub">Clinical Help Desk & Endpoint Support Toolkit</p>
          </div>
        </div>
        <p className="env-pill">Training environment · synthetic data only · no real PHI</p>
      </header>
      <nav className="nav" aria-label="Primary">
        {links.map((link) => (
          <NavLink
            key={link.to}
            to={link.to}
            end={link.end}
            className={({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')}
          >
            {link.label}
          </NavLink>
        ))}
      </nav>
      <main id="main" className="main">
        <Outlet />
      </main>
      <footer className="footer">
        <p>
          I built this training desk to practice clinical help desk, account admin, and
          troubleshooting work. Simulated Active Directory and ticket data stay in this browser.
        </p>
      </footer>
    </div>
  )
}
