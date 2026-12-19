import type { PhiKind, PhiMatch, RedactionResult } from '../types'

interface PatternSpec {
  kind: PhiKind
  regex: RegExp
  replacement: string
}

const PATTERNS: PatternSpec[] = [
  {
    kind: 'EMAIL',
    regex: /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi,
    replacement: '[REDACTED-EMAIL]',
  },
  {
    kind: 'SSN',
    regex: /\b\d{3}[-\s]\d{2}[-\s]\d{4}\b/g,
    replacement: '[REDACTED-SSN]',
  },
  {
    kind: 'MRN',
    regex:
      /\b(?:MRN|Medical Record(?: Number)?|Med(?:ical)? Rec(?:ord)?)[:\s#-]*\d{5,12}\b/gi,
    replacement: '[REDACTED-MRN]',
  },
  {
    kind: 'DOB',
    regex:
      /\b(?:DOB|D\.O\.B\.|Date of Birth|Birth Date|born(?: on)?)[:\s]*\d{1,2}[/-]\d{1,2}[/-]\d{2,4}\b/gi,
    replacement: '[REDACTED-DOB]',
  },
  {
    kind: 'DOB',
    regex:
      /\b(?:DOB|D\.O\.B\.|Date of Birth|Birth Date)[:\s]*\d{4}-\d{2}-\d{2}\b/gi,
    replacement: '[REDACTED-DOB]',
  },
  {
    kind: 'PHONE',
    regex:
      /(?<!\d)(?:\+1[-.\s]?)?(?:\(?\d{3}\)?[-.\s])\d{3}[-.\s]\d{4}(?!\d)/g,
    replacement: '[REDACTED-PHONE]',
  },
]

function overlaps(a: PhiMatch, start: number, end: number): boolean {
  return start < a.end && end > a.start
}

export function detectPhi(text: string): PhiMatch[] {
  const matches: PhiMatch[] = []

  for (const pattern of PATTERNS) {
    const regex = new RegExp(pattern.regex.source, pattern.regex.flags)
    let found: RegExpExecArray | null
    while ((found = regex.exec(text)) !== null) {
      const start = found.index
      const end = start + found[0].length
      if (matches.some((existing) => overlaps(existing, start, end))) {
        continue
      }
      matches.push({
        kind: pattern.kind,
        value: found[0],
        start,
        end,
        replacement: pattern.replacement,
      })
    }
  }

  return matches.sort((a, b) => a.start - b.start)
}

export function redactPhi(text: string): RedactionResult {
  const matches = detectPhi(text)
  if (matches.length === 0) {
    return { original: text, redacted: text, matches, hadPhi: false }
  }

  let cursor = 0
  let redacted = ''
  for (const match of matches) {
    redacted += text.slice(cursor, match.start) + match.replacement
    cursor = match.end
  }
  redacted += text.slice(cursor)

  return { original: text, redacted, matches, hadPhi: true }
}

export function summarizePhiKinds(matches: PhiMatch[]): PhiKind[] {
  return [...new Set(matches.map((match) => match.kind))]
}
