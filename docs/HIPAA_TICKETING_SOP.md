# HIPAA Ticketing SOP — MedDesk IT

**Owner:** Clinical Help Desk  
**Applies to:** Incident notes, account actions, remote support, and customer updates  
**Data rule:** This repository and demo app use synthetic training data only. Never paste real patient information into tickets, chat, email, or screenshots.

## Purpose

Help desk technicians restore clinic systems while protecting PHI and PII. A fast fix that leaks an MRN, SSN, or date of birth is still a failed ticket.

## What counts as PHI / PII on this desk

Treat the following as sensitive even when a caller volunteers them:

- Social Security numbers
- Medical record numbers
- Dates of birth
- Personal phone numbers and personal email addresses
- Anything that can identify a patient when combined with a clinic visit

Workstation names, ticket numbers, clinic names, and staff work emails used for operations are allowed when they are needed to fix the incident.

## Before you type a note

1. Write the symptom, device, and time. Leave patient identifiers out.
2. If a caller starts reading an MRN or SSN, stop them: “I do not need the patient identifier. The workstation name and the error on screen are enough.”
3. Run the note through the MedDesk PHI/PII guardrail. If a pattern is found, save only the redacted text.
4. Never store passwords, CAC PINs, or temporary secrets in a ticket.

## Ticket note standard

Use this shape:

- **Symptom:** What the staff member cannot do
- **Scope:** One PC, one clinic, or many users
- **Evidence:** `ipconfig`, ping, event ID, printer name
- **Action:** What you changed
- **Customer update:** Plain-language next step
- **Root cause:** The failed layer (cable, DHCP, DNS, account lockout, disk, driver)

Good: `EACH-RAD-WS14 assigned 169.254.88.21. Renew failed. Escalated DHCP on radiology VLAN.`

Bad: `Patient [name], MRN 123456, cannot be scanned because the PC is down.`

## Identity proofing for account work

1. Confirm the caller is the account owner or an authorized clinic lead.
2. Use a known clinic callback number when the request arrived by email or chat.
3. Unlock or reset only after proofing.
4. Record the action in the audit log. Do not record the password.
5. Stay on the line for the first successful sign-in when the clinic is busy.

## Least privilege

- Provision from a role template: Nursing Staff, Clinic Admin, Radiology Tech, or IT Support.
- Do not add Domain Admins or extra EHR rights “just in case.”
- Offboarding disables the account, removes groups, and moves the object to the Disabled OU the same day.

## Remote support and screenshots

- Ask the user to close charts before you remote in.
- If a screenshot is required, crop to the error dialog.
- Lock the workstation when the session ends.

## If PHI is exposed

1. Stop sharing the note or screenshot.
2. Redact or delete the working copy according to local policy.
3. Notify the supervisor and Privacy Officer through the hospital process.
4. Document the operational facts of the ticket without repeating the identifier.

## Security+ habits that belong on every ticket

- Verify before you trust a reset request.
- Prefer the least privilege that still lets the person do clinic work.
- Keep an audit trail.
- Separate the incident facts from patient information.
- Tell the customer what happened in language they can use.
