export function toDateKey(d = new Date()) {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export function parseDateKey(key: string) {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function addDays(key: string, delta: number) {
  const d = parseDateKey(key)
  d.setDate(d.getDate() + delta)
  return toDateKey(d)
}

export function weekStartKey(dateKey: string) {
  const d = parseDateKey(dateKey)
  d.setDate(d.getDate() - d.getDay())
  return toDateKey(d)
}

export function weekStrip(centerKey: string) {
  const center = parseDateKey(centerKey)
  const start = new Date(center)
  start.setDate(center.getDate() - center.getDay()) // Sunday start
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(start)
    d.setDate(start.getDate() + i)
    return {
      key: toDateKey(d),
      label: d.toLocaleDateString(undefined, { weekday: 'short' }).slice(0, 2),
      day: d.getDate(),
    }
  })
}

export function formatTime(d = new Date()) {
  return d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
}

export function firstNameFromEmail(email: string) {
  const local = email.split('@')[0] || 'there'
  const cleaned = local.replace(/[._-]+/g, ' ').trim()
  const first = cleaned.split(/\s+/)[0] || 'there'
  return first.charAt(0).toUpperCase() + first.slice(1)
}
