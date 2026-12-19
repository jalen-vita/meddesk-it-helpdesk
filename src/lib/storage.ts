export function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return fallback
    return JSON.parse(raw) as T
  } catch {
    return fallback
  }
}

export function saveJson<T>(key: string, value: T): void {
  localStorage.setItem(key, JSON.stringify(value))
}

export const STORAGE_KEYS = {
  tickets: 'meddesk.tickets.v1',
  accounts: 'meddesk.accounts.v1',
  audit: 'meddesk.audit.v1',
} as const
