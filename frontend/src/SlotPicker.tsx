import { Button, Group, Paper, SimpleGrid, Stack, Text, Title } from '@mantine/core'
import { useEffect, useState, type ReactNode } from 'react'
import type { components } from './api/schema.gen'
import { useDayCounts, useEventType, useSlots } from './hooks'
import { MonthCalendar } from './MonthCalendar'
import { addDays, dayInServerZone, formatLongDate, formatTime } from './format'

type Slot = components['schemas']['Slot']

const WINDOW_DAYS = 14
const CLOCK_TICK_MS = 60_000

function formatSlotRange(slot: Slot) {
  return `${formatTime(slot.startTime)} - ${formatTime(slot.endTime)}`
}

function InfoBlock({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="info-block">
      <Text fw={600} size="sm">
        {title}
      </Text>
      {children}
    </div>
  )
}

export function SlotPicker({ eventTypeId, onContinue }: { eventTypeId: string; onContinue: (slot: Slot) => void }) {
  const [today, setToday] = useState(() => dayInServerZone(new Date()))
  const [month, setMonth] = useState(() => today.slice(0, 7))
  const windowDates = Array.from({ length: WINDOW_DAYS }, (_, index) => addDays(today, index))
  const isSelectable = (candidate: string) => windowDates.includes(candidate)

  const [chosenDate, setChosenDate] = useState<string | null>(null)
  const date = chosenDate && isSelectable(chosenDate) ? chosenDate : null
  const [selected, setSelected] = useState<Slot | null>(null)

  const eventType = useEventType(eventTypeId)
  const { data: day, failed } = useSlots(eventTypeId, date)
  const counts = useDayCounts(eventTypeId, windowDates)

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
    if (!isSelectable(next)) return
    setChosenDate(next)
    setSelected(null)
  }

  function back() {
    setChosenDate(null)
    setSelected(null)
  }

  return (
    <>
      <Stack gap={4} mb="lg">
        <Text fw={600}>
          {eventType.title}, {eventType.duration} мин
        </Text>
        {eventType.description && <Text c="dimmed">{eventType.description}</Text>}
      </Stack>

      <SimpleGrid className="book-cards" cols={{ base: 1, md: 3 }}>
        <Paper className="card" radius="lg">
          <Title order={2}>Информация</Title>
          <InfoBlock title="Выбранная дата">
            <Text>{date ? formatLongDate(date) : 'Дата не выбрана'}</Text>
          </InfoBlock>
          <InfoBlock title="Выбранное время">
            <Text>{selected ? formatSlotRange(selected) : 'Время не выбрано'}</Text>
          </InfoBlock>
          <InfoBlock title="Свободно">
            <Text>{day?.freeCount ?? 0}</Text>
          </InfoBlock>
          <InfoBlock title="Длительности в дне">
            <Text>{eventType.duration} мин</Text>
            {(!date || (day && day.slots.length === 0)) && <Text>Нет слотов на этот день</Text>}
          </InfoBlock>
        </Paper>

        <Paper className="card" radius="lg">
          <Title order={2}>Календарь</Title>
          <MonthCalendar
            month={month}
            selected={date}
            counts={counts}
            isSelectable={isSelectable}
            onMonthChange={setMonth}
            onSelect={chooseDate}
          />
        </Paper>

        <Paper className="card" radius="lg">
          <Title order={2}>Статус слотов</Title>
          {!date ? (
            <Text c="dimmed">Выберите дату в календаре.</Text>
          ) : failed ? (
            <Text c="red">Не удалось загрузить слоты</Text>
          ) : !day ? (
            <Text>Загружаем слоты...</Text>
          ) : (
            <ul className="slot-list">
              {day.slots.map((slot) => {
                const isSelected = selected?.startTime === slot.startTime
                const className = ['slot-item', slot.disabled && 'is-busy', isSelected && 'is-selected'].filter(Boolean).join(' ')
                return (
                  <li key={slot.startTime}>
                    <button type="button" className={className} disabled={slot.disabled} onClick={() => setSelected(slot)}>
                      <span>{formatSlotRange(slot)}</span>
                      <span className="slot-status">{slot.disabled ? 'Занято' : 'Свободно'}</span>
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
          <Group mt="auto" pt="md">
            <Button variant="default" onClick={back}>
              Назад
            </Button>
            <Button
              className="continue"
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
      </SimpleGrid>
    </>
  )
}
