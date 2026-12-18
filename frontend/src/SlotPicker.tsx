import { Button, Group, Paper, SimpleGrid, Text, Title } from '@mantine/core'
import { useEffect, useState } from 'react'
import type { components } from './api/schema.gen'
import { useEventType, useSlots } from './hooks'
import { dayInServerZone, formatLongDate, formatTime } from './format'

type Slot = components['schemas']['Slot']

const WINDOW_DAYS = 14
const CLOCK_TICK_MS = 60_000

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

export function SlotPicker({ eventTypeId, onContinue }: { eventTypeId: string; onContinue: (slot: Slot) => void }) {
  const [today, setToday] = useState(() => dayInServerZone(new Date()))
  const dates = Array.from({ length: WINDOW_DAYS }, (_, index) => addDays(today, index))

  const [chosenDate, setChosenDate] = useState<string | null>(null)
  const date = chosenDate && dates.includes(chosenDate) ? chosenDate : null
  const [selected, setSelected] = useState<Slot | null>(null)

  const eventType = useEventType(eventTypeId)
  const { data: day, failed } = useSlots(eventTypeId, date)

  useEffect(() => {
    const timer = setInterval(() => setToday(dayInServerZone(new Date())), CLOCK_TICK_MS)
    return () => clearInterval(timer)
  }, [])

  if (eventType === undefined) {
    return <Text>Загружаем тип события...</Text>
  }

  if (eventType === null) {
    return <Text>Тип события не найден</Text>
  }

  function chooseDate(next: string) {
    if (!dates.includes(next)) return
    setChosenDate(next)
    setSelected(null)
  }

  function back() {
    setChosenDate(null)
    setSelected(null)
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
                  onClick={() => setSelected(slot)}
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
            <Button
              color="orange"
              disabled={!selected}
              onClick={() => {
                if (selected) onContinue(selected)
              }}
            >
              Продолжить
            </Button>
          </Group>
        </Paper>
      )}
    </SimpleGrid>
  )
}
