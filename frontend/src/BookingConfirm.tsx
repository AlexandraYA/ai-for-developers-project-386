import { Button, Group, Paper, SimpleGrid, Stack, Text, TextInput, Title } from '@mantine/core'
import { useState, type FormEvent } from 'react'
import { createBooking } from './api/generated'
import { useDayCounts, useEventType } from './hooks'
import { dayInServerZone, formatLongDate, formatTime } from './format'
import { routes } from './routes'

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
  const eventType = useEventType(eventTypeId)
  const [reloadKey, setReloadKey] = useState(0)
  const { counts, failed: countsFailed } = useDayCounts(eventTypeId, reloadKey)
  const freeCount = counts[date]
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [errors, setErrors] = useState<FormErrors>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [confirmed, setConfirmed] = useState(false)

  if (eventType === undefined) {
    return <Text>Загружаем тип события...</Text>
  }

  if (eventType === null) {
    return <Text>Тип события не найден</Text>
  }

  function backToSlots() {
    window.location.hash = routes.slots(eventTypeId)
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    const nextErrors = validate(name, email)
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) return

    try {
      const { data, status } = await createBooking({
        eventTypeId,
        startTime,
        name: name.trim(),
        email: email.trim(),
      })
      if (status === 201) {
        setConfirmed(true)
        setReloadKey((key) => key + 1)
        setFormError(null)
      } else {
        setFormError(data.message ?? 'Не удалось подтвердить бронь')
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
        {countsFailed && <Text c="red">Не удалось загрузить слоты</Text>}
      </Paper>

      <Paper className="card" radius="lg">
        {confirmed ? (
          <Stack>
            <Text fw={600}>Бронь подтверждена. До встречи!</Text>
            <Button color="orange" onClick={() => (window.location.hash = routes.slots(eventTypeId))}>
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
