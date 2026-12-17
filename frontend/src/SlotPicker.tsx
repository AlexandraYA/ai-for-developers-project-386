import { Button, Group, Paper, SimpleGrid, Text, Title } from '@mantine/core'
import { useEffect, useState } from 'react'
import { api } from './api/client'
import type { components } from './api/schema.gen'

type EventType = components['schemas']['EventType']
type DaySlots = components['schemas']['DaySlots']
type Slot = components['schemas']['Slot']

const SERVER_TIME_ZONE = 'Etc/GMT-3'
const WINDOW_DAYS = 14

function todayInServerZone(now: Date) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: SERVER_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now)
}

function addDays(date: string, days: number) {
  const next = new Date(`${date}T00:00:00Z`)
  next.setUTCDate(next.getUTCDate() + days)
  return next.toISOString().slice(0, 10)
}

function formatShortDate(date: string) {
  return new Date(`${date}T00:00:00Z`).toLocaleDateString('ru-RU', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  })
}

function formatLongDate(date: string) {
  return new Date(`${date}T00:00:00Z`).toLocaleDateString('ru-RU', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC',
  })
}

function formatTime(startTime: string) {
  return new Date(startTime).toLocaleTimeString('ru-RU', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: SERVER_TIME_ZONE,
  })
}

export function SlotPicker({ eventTypeId }: { eventTypeId: string }) {
  const [today] = useState(() => todayInServerZone(new Date()))
  const dates = Array.from({ length: WINDOW_DAYS }, (_, index) => addDays(today, index))

  const [eventType, setEventType] = useState<EventType | null>()
  const [date, setDate] = useState<string | null>(null)
  const [loaded, setLoaded] = useState<{ date: string; data: DaySlots }>()
  const [failed, setFailed] = useState(false)
  const [selected, setSelected] = useState<Slot | null>(null)
  const [proceeded, setProceeded] = useState(false)

  useEffect(() => {
    let ignore = false

    api
      .GET('/api/event-types')
      .then(({ data }) => {
        if (!ignore) setEventType(data?.find((item) => item.id === eventTypeId) ?? null)
      })
      .catch(() => {
        if (!ignore) setEventType(null)
      })

    return () => {
      ignore = true
    }
  }, [eventTypeId])

  useEffect(() => {
    if (!date) return
    let ignore = false

    api
      .GET('/api/event-types/{id}/slots', { params: { path: { id: eventTypeId }, query: { date } } })
      .then(({ data }) => {
        if (ignore) return
        if (data) {
          setLoaded({ date, data })
        } else {
          setFailed(true)
        }
      })
      .catch(() => {
        if (!ignore) setFailed(true)
      })

    return () => {
      ignore = true
    }
  }, [eventTypeId, date])

  if (eventType === undefined) {
    return <Text>Загружаем тип события...</Text>
  }

  if (eventType === null) {
    return <Text>Тип события не найден</Text>
  }

  const day = date && loaded?.date === date ? loaded.data : undefined

  function chooseDate(next: string) {
    setDate(next)
    setFailed(false)
    setSelected(null)
    setProceeded(false)
  }

  function back() {
    setDate(null)
    setFailed(false)
    setSelected(null)
    setProceeded(false)
  }

  return (
    <SimpleGrid cols={{ base: 1, md: 3 }}>
      <Paper className="card" radius="lg">
        <Title order={2}>{eventType.title}</Title>
        <Text>{eventType.duration} мин</Text>
        {eventType.description && <Text c="dimmed">{eventType.description}</Text>}
        {date && <Text fw={600}>{formatLongDate(date)}</Text>}
        {day && <Text>Свободных слотов: {day.freeCount}</Text>}
      </Paper>

      <Paper className="card" radius="lg">
        <Title order={2}>Выберите дату</Title>
        <SimpleGrid cols={2}>
          {dates.map((item) => (
            <Button
              key={item}
              color="orange"
              variant={item === date ? 'filled' : 'light'}
              onClick={() => chooseDate(item)}
            >
              {formatShortDate(item)}
            </Button>
          ))}
        </SimpleGrid>
      </Paper>

      {date && (
        <Paper className="card" radius="lg">
          <Title order={2}>Свободное время</Title>
          {failed ? (
            <Text c="red">Не удалось загрузить слоты</Text>
          ) : !day ? (
            <Text>Загружаем слоты...</Text>
          ) : (
            <SimpleGrid cols={3}>
              {day.slots.map((slot) => (
                <Button
                  key={slot.startTime}
                  color="orange"
                  disabled={slot.disabled}
                  variant={selected?.startTime === slot.startTime ? 'filled' : 'default'}
                  onClick={() => {
                    setSelected(slot)
                    setProceeded(false)
                  }}
                >
                  {formatTime(slot.startTime)}
                </Button>
              ))}
            </SimpleGrid>
          )}
          <Group mt="md">
            <Button variant="default" onClick={back}>
              Назад
            </Button>
            <Button color="orange" disabled={!selected} onClick={() => setProceeded(true)}>
              Продолжить
            </Button>
          </Group>
          {proceeded && selected && (
            <Text mt="md">
              Выбрано: {formatLongDate(date)}, {formatTime(selected.startTime)}
            </Text>
          )}
        </Paper>
      )}
    </SimpleGrid>
  )
}
