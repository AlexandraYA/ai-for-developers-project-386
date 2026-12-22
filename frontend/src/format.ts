export const SERVER_TIME_ZONE = 'Etc/GMT-3'

export function dayInServerZone(instant: Date) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: SERVER_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(instant)
}

export function addDays(date: string, days: number) {
  const next = new Date(`${date}T00:00:00Z`)
  next.setUTCDate(next.getUTCDate() + days)
  return next.toISOString().slice(0, 10)
}

export function shiftMonth(month: string, delta: number) {
  const next = new Date(`${month}-01T00:00:00Z`)
  next.setUTCMonth(next.getUTCMonth() + delta)
  return next.toISOString().slice(0, 7)
}

export function formatMonth(month: string) {
  return new Date(`${month}-01T00:00:00Z`).toLocaleDateString('ru-RU', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  })
}

export function monthGrid(month: string) {
  const firstDay = `${month}-01`
  const offset = (new Date(`${firstDay}T00:00:00Z`).getUTCDay() + 6) % 7
  const length = new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0)).getUTCDate()
  const start = addDays(firstDay, -offset)
  return Array.from({ length: Math.ceil((offset + length) / 7) * 7 }, (_, index) => addDays(start, index))
}

export function formatLongDate(date: string) {
  return new Date(`${date}T00:00:00Z`).toLocaleDateString('ru-RU', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC',
  })
}

export function formatTime(startTime: string) {
  return new Date(startTime).toLocaleTimeString('ru-RU', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: SERVER_TIME_ZONE,
  })
}
