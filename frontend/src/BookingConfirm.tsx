import { Button, Group, Paper, SimpleGrid, Stack, Text, TextInput, Title } from '@mantine/core'
import { useEffect, useState, type FormEvent } from 'react'
import { api } from './api/client'
import type { components } from './api/schema.gen'
import { dayInServerZone, formatLongDate, formatTime } from './format'

type EventType = components['schemas']['EventType']

type FormErrors = { name?: string; email?: string }

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function validate(name: string, email: string): FormErrors {
  const errors: FormErrors = {}
  const trimmedName = name.trim()
  if (trimmedName === '') {
    errors.name = 'Введите имя'
  } else if ([...trimmedName].length > 250) {
    errors.name = 'Не больше 250 символов'
  }
  const trimmedEmail = email.trim()
  if (trimmedEmail === '') {
    errors.email = 'Введите email'
  } else if (!EMAIL_PATTERN.test(trimmedEmail)) {
    errors.email = 'Email в формате name@example.com'
  }
  return errors
}

export function BookingConfirm({ eventTypeId, startTime }: { eventTypeId: string; startTime: string }) {
  const date = dayInServerZone(new Date(startTime))
  const [eventType, setEventType] = useState<EventType | null>()
  const [freeCount, setFreeCount] = useState<number>()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [errors, setErrors] = useState<FormErrors>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [confirmed, setConfirmed] = useState(false)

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

    api
      .GET('/api/event-types/{id}/slots', { params: { path: { id: eventTypeId }, query: { date } } })
      .then(({ data }) => {
        if (!ignore && data) setFreeCount(data.freeCount)
      })
      .catch(() => {})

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

  function backToSlots() {
    window.location.hash = `book/${eventTypeId}`
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    const nextErrors = validate(name, email)
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) return

    try {
      const { data, error } = await api.POST('/api/bookings', {
        body: { eventTypeId, startTime, name: name.trim(), email: email.trim() },
      })
      if (data) {
        setConfirmed(true)
        setFormError(null)
      } else {
        setFormError(error?.message ?? 'Не удалось подтвердить бронь')
      }
    } catch {
      setFormError('Не удалось подтвердить бронь')
    }
  }

  return (
    <SimpleGrid cols={{ base: 1, md: 2 }}>
      <Paper className="card" radius="lg">
        <Title order={2}>{eventType.title}</Title>
        <Text>{eventType.duration} мин</Text>
        {eventType.description && <Text c="dimmed">{eventType.description}</Text>}
        <Text fw={600}>{formatLongDate(date)}</Text>
        <Text fw={600}>{formatTime(startTime)}</Text>
        {freeCount !== undefined && <Text>Свободных слотов: {freeCount}</Text>}
      </Paper>

      <Paper className="card" radius="lg">
        {confirmed ? (
          <Stack>
            <Text fw={600}>Бронь подтверждена. До встречи!</Text>
            <Button color="orange" onClick={() => (window.location.hash = `book/${eventTypeId}`)}>
              Забронировать ещё
            </Button>
          </Stack>
        ) : (
          <>
            <Title order={2}>Ваши данные</Title>
            <form onSubmit={submit}>
              <Stack>
                <TextInput label="Имя" value={name} onChange={(event) => setName(event.currentTarget.value)} error={errors.name} />
                <TextInput label="Email" value={email} onChange={(event) => setEmail(event.currentTarget.value)} error={errors.email} />
                {formError && <Text c="red">{formError}</Text>}
                <Group>
                  <Button variant="default" onClick={backToSlots}>
                    Назад
                  </Button>
                  <Button type="submit" color="orange">
                    Подтвердить запись
                  </Button>
                </Group>
              </Stack>
            </form>
          </>
        )}
      </Paper>
    </SimpleGrid>
  )
}
