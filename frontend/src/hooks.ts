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

export function useDayCounts(eventTypeId: string, dates: string[]) {
  const datesKey = dates.join(',')
  const key = `${eventTypeId}|${datesKey}`
  const [state, setState] = useState<{ key: string; counts: Record<string, number> }>()

  useEffect(() => {
    let ignore = false

    async function load() {
      for (const date of datesKey.split(',')) {
        const { data } = await api.GET('/api/event-types/{id}/slots', {
          params: { path: { id: eventTypeId }, query: { date } },
        })
        if (ignore) return
        const free = (data?.slots ?? []).filter((slot) => !slot.disabled).length
        setState((previous) => ({
          key,
          counts: { ...(previous?.key === key ? previous.counts : {}), [date]: free },
        }))
      }
    }

    load().catch(() => {})

    return () => {
      ignore = true
    }
  }, [eventTypeId, datesKey, key])

  return state?.key === key ? state.counts : {}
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
