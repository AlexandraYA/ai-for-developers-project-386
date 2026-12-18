export const routes = {
  eventTypes: () => '#book',
  slots: (eventTypeId: string) => `#book/${eventTypeId}`,
  confirm: (eventTypeId: string, startTime: string) =>
    `#book/${eventTypeId}/${encodeURIComponent(startTime)}`,
  owner: () => '#owner',
}

export function parseBookRoute(hash: string) {
  if (!hash.startsWith('#book/')) return null
  const [eventTypeId, startTime] = hash.slice('#book/'.length).split('/')
  if (!eventTypeId) return null
  return { eventTypeId, startTime: startTime ? decodeURIComponent(startTime) : null }
}
