import { Button, Paper, PasswordInput, Select, Stack, Text, Textarea, TextInput, Title } from '@mantine/core'
import { useEffect, useState, type FormEvent } from 'react'
import { api } from './api/client'
import type { components } from './api/schema.gen'
import { dayInServerZone, formatLongDate, formatTime } from './format'

type EventType = components['schemas']['EventType']
type EventDuration = EventType['duration']
type Booking = components['schemas']['Booking']

const TOKEN_KEY = 'ownerToken'
const durations: EventDuration[] = [15, 30, 45, 60, 120]
const durationOptions = durations.map((duration) => ({ value: String(duration), label: `${duration} минут` }))

export function OwnerPage() {
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_KEY))

  function signIn(next: string) {
    localStorage.setItem(TOKEN_KEY, next)
    setToken(next)
  }

  function signOut() {
    localStorage.removeItem(TOKEN_KEY)
    setToken(null)
  }

  return (
    <main className="wrap owner-page">
      <div className="owner-columns">
        {token ? <EventTypes token={token} onUnauthorized={signOut} /> : <LoginForm onSignIn={signIn} />}
      </div>
    </main>
  )
}

function LoginForm({ onSignIn }: { onSignIn: (token: string) => void }) {
  const [login, setLogin] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)

  async function submit(event: FormEvent) {
    event.preventDefault()
    try {
      const { data } = await api.POST('/api/auth/login', { body: { login, password } })
      if (data) {
        onSignIn(data.token)
      } else {
        setError('Неверный логин или пароль')
      }
    } catch {
      setError('Не удалось связаться с сервером, попробуйте позже')
    }
  }

  return (
    <Paper className="card" radius="lg">
      <Title order={2}>Вход владельца</Title>
      <form onSubmit={submit}>
        <Stack>
          <TextInput label="Логин" value={login} onChange={(event) => setLogin(event.currentTarget.value)} />
          <PasswordInput label="Пароль" value={password} onChange={(event) => setPassword(event.currentTarget.value)} />
          {error && <Text c="red">{error}</Text>}
          <Button type="submit" color="orange">
            Войти
          </Button>
        </Stack>
      </form>
    </Paper>
  )
}

function EventTypes({ token, onUnauthorized }: { token: string; onUnauthorized: () => void }) {
  const [eventTypes, setEventTypes] = useState<EventType[]>([])

  useEffect(() => {
    api.GET('/api/event-types').then(({ data }) => {
      if (data) setEventTypes(data)
    })
  }, [])

  return (
    <>
      <Stack className="owner-column">
        <EventTypeForm
          token={token}
          onCreated={(created) => setEventTypes((current) => [...current, created])}
          onUnauthorized={onUnauthorized}
        />
        <Title order={2}>Типы событий</Title>
        {eventTypes.map((eventType) => (
          <Paper key={eventType.id} className="card" radius="lg">
            <Text fw={600}>{eventType.title}</Text>
            <Text>{eventType.duration} минут</Text>
            {eventType.description && <Text>{eventType.description}</Text>}
          </Paper>
        ))}
      </Stack>
      <BookingList token={token} eventTypes={eventTypes} onUnauthorized={onUnauthorized} />
    </>
  )
}

function BookingList({
  token,
  eventTypes,
  onUnauthorized,
}: {
  token: string
  eventTypes: EventType[]
  onUnauthorized: () => void
}) {
  const [bookings, setBookings] = useState<Booking[]>([])

  useEffect(() => {
    api
      .GET('/api/bookings', { headers: { Authorization: `Bearer ${token}` } })
      .then(({ data, response }) => {
        if (data) {
          setBookings(data)
        } else if (response.status === 401) {
          onUnauthorized()
        }
      })
  }, [token, onUnauthorized])

  return (
    <Stack className="owner-column">
      <Title order={2}>Предстоящие события</Title>
      {bookings.map((booking) => (
        <Paper key={booking.id} className="card" radius="lg">
          <Text fw={600}>{eventTypes.find((eventType) => eventType.id === booking.eventTypeId)?.title}</Text>
          <Text>{booking.duration} минут</Text>
          <Text>
            Начало: {formatLongDate(dayInServerZone(new Date(booking.startTime)))}, {formatTime(booking.startTime)}
          </Text>
          <Text>
            Создана: {formatLongDate(dayInServerZone(new Date(booking.createdAt)))}, {formatTime(booking.createdAt)}
          </Text>
          <Text>{booking.name}</Text>
          <Text>{booking.email}</Text>
        </Paper>
      ))}
    </Stack>
  )
}

type FormErrors = { title?: string; duration?: string; description?: string }

function validate(title: string, duration: string | null, description: string): FormErrors {
  const errors: FormErrors = {}
  if (title.trim() === '') {
    errors.title = 'Введите название'
  } else if ([...title.trim()].length > 250) {
    errors.title = 'Не больше 250 символов'
  }
  if (duration === null) {
    errors.duration = 'Выберите длительность'
  }
  if ([...description].length > 500) {
    errors.description = 'Не больше 500 символов'
  }
  return errors
}

function EventTypeForm({
  token,
  onCreated,
  onUnauthorized,
}: {
  token: string
  onCreated: (created: EventType) => void
  onUnauthorized: () => void
}) {
  const [title, setTitle] = useState('')
  const [duration, setDuration] = useState<string | null>(null)
  const [description, setDescription] = useState('')
  const [errors, setErrors] = useState<FormErrors>({})
  const [formError, setFormError] = useState<string | null>(null)

  async function submit(event: FormEvent) {
    event.preventDefault()
    const nextErrors = validate(title, duration, description)
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0 || duration === null) return

    const { data, response } = await api.POST('/api/event-types', {
      headers: { Authorization: `Bearer ${token}` },
      body: {
        title: title.trim(),
        duration: Number(duration) as EventDuration,
        description: description.trim() || undefined,
      },
    })
    if (data) {
      onCreated(data)
      setTitle('')
      setDuration(null)
      setDescription('')
      setFormError(null)
    } else if (response.status === 401) {
      onUnauthorized()
    } else {
      setFormError('Не удалось сохранить тип события')
    }
  }

  return (
    <Paper className="card" radius="lg">
      <Title order={2}>Новый тип события</Title>
      <form onSubmit={submit}>
        <Stack>
          <TextInput
            label="Название"
            value={title}
            onChange={(event) => setTitle(event.currentTarget.value)}
            error={errors.title}
          />
          <Select
            label="Длительность"
            placeholder="Выберите"
            data={durationOptions}
            value={duration}
            onChange={setDuration}
            error={errors.duration}
          />
          <Textarea
            label="Описание"
            value={description}
            onChange={(event) => setDescription(event.currentTarget.value)}
            error={errors.description}
          />
          {formError && <Text c="red">{formError}</Text>}
          <Button type="submit" color="orange">
            Сохранить
          </Button>
        </Stack>
      </form>
    </Paper>
  )
}
