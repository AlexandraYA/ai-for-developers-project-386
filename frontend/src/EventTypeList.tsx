import { Button, Paper, Stack, Text } from '@mantine/core'
import { useEffect, useState } from 'react'
import { api } from './api/client'
import type { components } from './api/schema.gen'
import { routes } from './routes'

type EventType = components['schemas']['EventType']

export function EventTypeList() {
  const [eventTypes, setEventTypes] = useState<EventType[]>()
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let ignore = false

    api
      .GET('/api/event-types')
      .then(({ data, error }) => {
        if (ignore) return
        if (error) {
          setFailed(true)
        } else {
          setEventTypes(data)
        }
      })
      .catch(() => {
        if (!ignore) setFailed(true)
      })

    return () => {
      ignore = true
    }
  }, [])

  if (failed) {
    return <Text>Не удалось загрузить типы событий</Text>
  }

  if (!eventTypes) {
    return <Text>Загружаем типы событий...</Text>
  }

  if (eventTypes.length === 0) {
    return <Text>Типов событий пока нет</Text>
  }

  return (
    <Stack>
      {eventTypes.map((eventType) => (
        <Paper key={eventType.id} withBorder p="md" radius="md">
          <Text fw={600}>{eventType.title}</Text>
          <Text c="dimmed" size="sm">
            {eventType.duration} мин
          </Text>
          <Button
            mt="sm"
            color="orange"
            onClick={() => {
              window.location.hash = routes.slots(eventType.id)
            }}
          >
            Выбрать
          </Button>
        </Paper>
      ))}
    </Stack>
  )
}
