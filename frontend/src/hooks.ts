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

export function useDayCounts(eventTypeId: string, reloadKey = 0) {
  const key = `${eventTypeId}|${reloadKey}`
  const [state, setState] = useState<{ key: string; counts?: Record<string, number> }>()

  useEffect(() => {
    let ignore = false

    api
      .GET('/api/event-types/{id}/availability', { params: { path: { id: eventTypeId } } })
      .then(({ data }) => {
        if (!ignore) setState({ key, counts: data && Object.fromEntries(data.map((day) => [day.date, day.freeCount])) })
      })
      .catch(() => {
        if (!ignore) setState({ key })
      })

    return () => {
      ignore = true
    }
  }, [eventTypeId, key])

  if (state?.key !== key) return { counts: {}, failed: false }
  return { counts: state.counts ?? {}, failed: state.counts === undefined }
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
