import { describe, expect, it } from 'vitest'
import { detectPhi, redactPhi } from './phiRedactor'

describe('PHI/PII guardrail', () => {
  it('redacts SSN, MRN, DOB, phone, and email from a ticket note', () => {
    const note =
      'Caller Jane listed SSN 000-12-3456, MRN 00012345, DOB 01/15/1980, phone 719-555-0142, email nurse.demo@example.mil.'
    const result = redactPhi(note)

    expect(result.hadPhi).toBe(true)
    expect(result.redacted).toContain('[REDACTED-SSN]')
    expect(result.redacted).toContain('[REDACTED-MRN]')
    expect(result.redacted).toContain('[REDACTED-DOB]')
    expect(result.redacted).toContain('[REDACTED-PHONE]')
    expect(result.redacted).toContain('[REDACTED-EMAIL]')
    expect(result.redacted).not.toContain('000-12-3456')
    expect(result.redacted).not.toContain('00012345')
    expect(result.redacted).not.toContain('01/15/1980')
    expect(result.redacted).not.toContain('719-555-0142')
    expect(result.redacted).not.toContain('nurse.demo@example.mil')
  })

  it('leaves operational ticket text intact', () => {
    const note =
      'Workstation EACH-RAD-WS14 has APIPA 169.254.88.21. Ticket MD-1042. Gateway ping failed at 14:12.'
    const result = redactPhi(note)
    expect(result.hadPhi).toBe(false)
    expect(result.redacted).toBe(note)
  })

  it('detects labeled medical record numbers and ISO birth dates', () => {
    const matches = detectPhi('Medical Record Number: 445566 DOB 1980-01-15')
    expect(matches.map((match) => match.kind)).toEqual(['MRN', 'DOB'])
  })
})
