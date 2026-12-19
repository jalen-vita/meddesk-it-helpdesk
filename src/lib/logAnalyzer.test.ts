import { describe, expect, it } from 'vitest'
import { SAMPLE_LOGS } from '../data/sampleLogs'
import { analyzeDiagnosticLog } from './logAnalyzer'

function sample(id: string): string {
  const found = SAMPLE_LOGS.find((item) => item.id === id)
  if (!found) throw new Error(`missing sample ${id}`)
  return found.content
}

describe('diagnostic log analyzer', () => {
  it('flags APIPA and missing gateway from ipconfig /all', () => {
    const result = analyzeDiagnosticLog(sample('ipconfig-apipa'))
    expect(result.logType).toBe('ipconfig /all')
    expect(result.findings.some((finding) => finding.title.includes('APIPA'))).toBe(true)
    expect(result.findings.some((finding) => finding.severity === 'critical')).toBe(true)
  })

  it('accepts a healthy clinic ipconfig', () => {
    const result = analyzeDiagnosticLog(sample('ipconfig-healthy'))
    expect(result.findings.some((finding) => finding.severity === 'ok')).toBe(true)
  })

  it('detects 100% ping loss', () => {
    const result = analyzeDiagnosticLog(sample('ping-timeout'))
    expect(result.logType).toBe('ping')
    expect(result.findings[0]?.title).toMatch(/100% packet loss|unreachable/i)
  })

  it('detects a broken traceroute path', () => {
    const result = analyzeDiagnosticLog(sample('tracert-fail'))
    expect(result.logType).toBe('tracert')
    expect(result.findings[0]?.severity).toBe('critical')
  })

  it('detects lockout and failed logon events', () => {
    const result = analyzeDiagnosticLog(sample('event-lockout'))
    expect(result.findings.some((finding) => finding.title.includes('4740'))).toBe(true)
    expect(result.findings.some((finding) => finding.title.includes('4625'))).toBe(true)
  })

  it('returns a prompt for empty input', () => {
    const result = analyzeDiagnosticLog('   ')
    expect(result.findings).toHaveLength(0)
    expect(result.summary).toMatch(/Paste a log/)
  })
})
