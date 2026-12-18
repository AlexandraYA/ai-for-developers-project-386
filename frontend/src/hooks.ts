import { useEffect, useState } from 'react'
import { api } from './api/client'
import type { components } from './api/schema.gen'

export type EventType = components['schemas']['EventType']
export type DaySlots = components['schemas']['DaySlots']

export function useEventType(eventTypeId: string) {
  const [state, setState] = useState<{ eventTypeId: string; eventType: EventType | null }>()

  useEffect(() => {
    let ignore = false

    api
      .GET('/api/event-types')
      .then(({ data }) => {
        if (!ignore) setState({ eventTypeId, eventType: data?.find((item) => item.id === eventTypeId) ?? null })
      })
      .catch(() => {
        if (!ignore) setState({ eventTypeId, eventType: null })
      })

    return () => {
      ignore = true
    }
  }, [eventTypeId])

  return state?.eventTypeId === eventTypeId ? state.eventType : undefined
}

export function useSlots(eventTypeId: string, date: string | null) {
  const [state, setState] = useState<{ date: string; data?: DaySlots; failed: boolean }>()

  useEffect(() => {
    if (!date) return
    let ignore = false

    api
      .GET('/api/event-types/{id}/slots', { params: { path: { id: eventTypeId }, query: { date } } })
      .then(({ data }) => {
        if (!ignore) setState({ date, data, failed: !data })
      })
      .catch(() => {
        if (!ignore) setState({ date, failed: true })
      })

    return () => {
      ignore = true
    }
  }, [eventTypeId, date])

  if (!date || state?.date !== date) return { data: undefined, failed: false }
  return state
}
