# MedDesk IT — Clinical Help Desk & Endpoint Support Toolkit

I built this repo to show the day-to-day work of an entry-level **IT Specialist (Customer Support)** on a hospital floor: take the call, find the failed layer, restore access with least privilege, write a clean ticket, and keep patient information out of the notes.

The web app is a training desk for **Evans Army Community Hospital, Fort Carson**. Every user, ticket, and log is synthetic. There is no real PHI in this project.

**Live demo:** after GitHub Pages is enabled for this repository, the built app publishes from `main`.  
**Local demo:** follow the setup steps below.

## What this toolkit covers

| Workbench | What you can do |
| --- | --- |
| Incident queue | Search and filter Hardware/EUD, Network/Comm Lines, Domain Accounts, and Software/Install tickets. Track P1–P4 SLAs and move work from Open to Investigating to Resolved. |
| HIPAA guardrail | Scan ticket notes for SSNs, MRNs, DOBs, phone numbers, and emails, then redact them before save. |
| Domain accounts | Provision Nursing, Clinic Admin, Radiology, or IT Support users from least-privilege templates. Reset, lock, unlock, or offboard, with a PowerShell preview and an append-only audit log. |
| Diagnostics | Walk a decision tree for APIPA, DNS, slow disk, printer offline, or lockout. Paste `ipconfig /all`, `ping`, `tracert`, or event logs and get root-cause steps. |
| Staff guides | Hand a nurse or clerk a short guide for CAC/MFA, workstation locking, phishing, VPN reconnect, or an offline printer. |

## Job skills matrix

| Federal 2210 customer-support duty | Where it shows up in this repo |
| --- | --- |
| Diagnose and resolve customer-reported IT incidents | Incident queue, root-cause fields, decision trees, log analyzer |
| Document findings and talk clearly with non-technical staff | Customer templates, staff guides, HIPAA ticketing SOP |
| Create and maintain domain user accounts | Simulated AD manager and `scripts/New-ClinicalDomainUser.ps1` |
| Password resets, lockouts, onboarding, offboarding, RBAC | Role templates, audit log, lockout decision tree |
| Support end-user devices, software installs, and training | Hardware/EUD tickets, software ticket, knowledge base |
| Troubleshoot hardware, software, and communication lines | `ipconfig` / ping / tracert samples, `Invoke-EudDiagnostics.ps1`, `net_diag.sh` |
| DNS, DHCP, gateway, NIC, VPN, printer paths | APIPA and DNS trees, printer guide, network scripts |
| HIPAA, PHI/PII protection, least privilege, audit logs | Guardrail, SOP, Disabled OU offboarding, immutable audit rows |
| CompTIA Security+ fundamentals | Identity proofing, MFA/CAC guidance, phishing reporting, least privilege |
| Attention to Detail | SLA clocks, structured notes, redaction before save |
| Customer Service | Plain-language updates and clinic-ready guides |
| Oral / Written Communication | Ticket templates and SOP note standard |
| Problem Solving | Layered troubleshooting from cable and DHCP up to the application |

## Architecture

```mermaid
flowchart LR
  Staff[Clinic staff call or walk-up] --> Queue[Incident queue]
  Queue --> Guard[PHI / PII guardrail]
  Guard --> Notes[Redacted ticket notes]
  Queue --> AD[Simulated AD manager]
  AD --> Audit[Append-only audit log]
  Queue --> Diag[Decision trees and log analyzer]
  Diag --> Scripts[PowerShell and Bash scripts]
  Queue --> KB[Staff quick-guides]
  App[Vite React TypeScript app] --> Pages[GitHub Pages]
```

The browser app keeps demo state in `localStorage`. The scripts are meant to be read and run on a lab machine. The AD script switches to simulation mode when the Active Directory module is not installed.

## Local setup

Requirements: Node.js 22+, npm, and Bash for the network script.

```bash
git clone https://github.com/jalen-vita/meddesk-it-helpdesk.git
cd meddesk-it-helpdesk
npm install
npm run dev
```

Open the local URL Vite prints. The app uses hash routes, so GitHub Pages does not need a custom 404 rewrite.

```bash
npm test
npm run build
npm run preview
```

## Scripts

```bash
# Linux or macOS network line, gateway, and DNS checks
bash scripts/net_diag.sh
bash scripts/net_diag.sh localhost

# Windows endpoint health report (PowerShell)
pwsh ./scripts/Invoke-EudDiagnostics.ps1

# Dry-run a clinic account provision
pwsh ./scripts/New-ClinicalDomainUser.ps1 -FirstName Taylor -LastName Brooks -Role "Nursing Staff" -Department "Clinic 4" -WhatIf
```

`New-ClinicalDomainUser.ps1` supports `-WhatIf`, role-based OU and group templates, and CSV audit logging. `Invoke-EudDiagnostics.ps1` writes JSON and Markdown reports. `net_diag.sh` finishes cleanly even when a ping or DNS check fails, because a diagnostic run is evidence, not a pass/fail install script.

## GitHub Pages

1. In the repository settings, set Pages to **GitHub Actions**.
2. Merge to `main` or run the **Deploy GitHub Pages** workflow.
3. The workflow installs dependencies, runs tests, builds the Vite app, and publishes `dist`.

Vite is configured with a relative base (`./`) so asset paths work on a project Pages URL such as `https://jalen-vita.github.io/meddesk-it-helpdesk/`.

## Repository layout

```text
src/                 React app, guardrail, analyzer, and ticket/account logic
src/data/            Synthetic tickets, directory users, sample logs, guides
scripts/             PowerShell and Bash admin tools
docs/                HIPAA ticketing SOP
.github/workflows/   CI and GitHub Pages deploy
```

## Safety note

Do not load real hospital logs, ticket exports, or screenshots into this demo. If a training note needs a person, use a made-up staff name and a workstation ID.

## About me

I am Jalen Boyd, a computer science, IT, and networking student. I built MedDesk IT to practice the habits a GS-9 customer-support technician needs on day one: calm triage, careful account work, layered troubleshooting, and notes a privacy officer would accept.
