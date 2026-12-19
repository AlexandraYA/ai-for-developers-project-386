export const SERVER_TIME_ZONE = 'Etc/GMT-3'

export function dayInServerZone(instant: Date) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: SERVER_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(instant)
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
