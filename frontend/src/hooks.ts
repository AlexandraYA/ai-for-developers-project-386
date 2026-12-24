import { useEffect, useState } from 'react'
import {
  listEventTypeAvailability,
  listEventTypeSlots,
  listEventTypes,
  type DaySlots,
  type EventType,
} from './api/generated'

export type { DaySlots, EventType }

export function useEventType(eventTypeId: string) {
  const [state, setState] = useState<{ eventTypeId: string; eventType: EventType | null }>()

  useEffect(() => {
    let ignore = false

    listEventTypes()
      .then(({ data, status }) => {
        if (!ignore) setState({ eventTypeId, eventType: status === 200 ? (data.find((item) => item.id === eventTypeId) ?? null) : null })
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

    listEventTypeAvailability(eventTypeId)
      .then(({ data, status }) => {
        if (!ignore) setState({ key, counts: status === 200 ? Object.fromEntries(data.map((day) => [day.date, day.freeCount])) : undefined })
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

    listEventTypeSlots(eventTypeId, { date })
      .then(({ data, status }) => {
        if (!ignore) setState({ date, data: status === 200 ? data : undefined, failed: status !== 200 })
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
