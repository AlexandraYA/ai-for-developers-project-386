import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MantineProvider } from '@mantine/core'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { api } from './api/client'
import type { components } from './api/schema.gen'
import { BookingConfirm } from './BookingConfirm'

type EventType = components['schemas']['EventType']

const consultation: EventType = {
  id: '3f1c2a7e-8d4b-4c59-9a7e-1b2c3d4e5f60',
  title: 'Консультация',
  duration: 30,
  description: 'Про Go',
}

const startTime = '2026-12-18T10:00:00+03:00'

function mockApi(post: { status: number; message?: string } | 'ok' = 'ok') {
  let freeCount = 7
  vi.spyOn(api, 'GET').mockImplementation((async (path: string) => {
    if (path === '/api/event-types') {
      return { data: [consultation], response: new Response() }
    }
    return { data: [{ date: '2026-12-18', freeCount }], response: new Response() }
  }) as never)

  return vi.spyOn(api, 'POST').mockImplementation((async () => {
    if (post === 'ok') {
      freeCount = 6
      return {
        data: { id: 'b1', name: 'Анна', email: 'anna@example.com', eventTypeId: consultation.id, startTime },
        response: new Response(null, { status: 201 }),
      }
    }
    return {
      data: undefined,
      error: { message: post.message },
      response: new Response(null, { status: post.status }),
    }
  }) as never)
}

async function renderConfirm() {
  render(
    <MantineProvider>
      <BookingConfirm eventTypeId={consultation.id} startTime={startTime} />
    </MantineProvider>,
  )
  await screen.findByRole('heading', { name: 'Консультация' })
}

function fill(name: string, email: string) {
  fireEvent.change(screen.getByLabelText('Имя'), { target: { value: name } })
  fireEvent.change(screen.getByLabelText('Email'), { target: { value: email } })
}

function submit() {
  fireEvent.click(screen.getByRole('button', { name: 'Подтвердить запись' }))
}

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  window.location.hash = ''
})

describe('счётчики после брони', () => {
  it('после брони переполучает счётчики тем же запросом и показывает меньше свободных слотов', async () => {
    mockApi()

    await renderConfirm()
    expect(await screen.findByText((text) => text.endsWith(': 7'))).not.toBeNull()
    fill('Anna', 'anna@example.com')
    submit()

    expect(await screen.findByText((text) => text.endsWith(': 6'))).not.toBeNull()
    const paths = vi.mocked(api.GET).mock.calls.map((call) => call[0])
    expect(paths.filter((path) => path === '/api/event-types/{id}/availability')).toHaveLength(2)
  })
})

describe('подтверждение брони: описание слева', () => {
  it('показывает тип, время и количество свободных слотов', async () => {
    mockApi()

    await renderConfirm()

    expect(await screen.findByRole('heading', { name: 'Консультация' })).not.toBeNull()
    expect(screen.queryByText('30 мин')).not.toBeNull()
    expect(screen.queryByText('10:00')).not.toBeNull()
    expect(await screen.findByText('Свободных слотов: 7')).not.toBeNull()
  })
})

describe('слоты дня на странице подтверждения', () => {
  it('сообщает об ошибке, если слоты не загрузились', async () => {
    vi.spyOn(api, 'GET').mockImplementation((async (path: string) => {
      if (path === '/api/event-types') {
        return { data: [consultation], response: new Response() }
      }
      return { data: undefined, error: { message: 'boom' }, response: new Response(null, { status: 500 }) }
    }) as never)

    await renderConfirm()

    expect(await screen.findByText('Не удалось загрузить слоты')).not.toBeNull()
  })
})

describe('форма подтверждения', () => {
  it('без имени и email не отправляет запрос и показывает ошибки под полями', async () => {
    mockApi()
    const post = vi.mocked(api.POST)

    await renderConfirm()
    submit()

    expect(await screen.findByText('Введите имя')).not.toBeNull()
    expect(screen.queryByText('Введите email')).not.toBeNull()
    expect(post).not.toHaveBeenCalled()
  })

  it('имя длиннее 250 символов не отправляется', async () => {
    mockApi()
    const post = vi.mocked(api.POST)

    await renderConfirm()
    fill('я'.repeat(251), 'anna@example.com')
    submit()

    expect(await screen.findByText('Не больше 250 символов')).not.toBeNull()
    expect(post).not.toHaveBeenCalled()
  })

  it.each(['anna.example.com', 'anna@example', 'anna@'])('email «%s» без формата не отправляется', async (email) => {
    mockApi()
    const post = vi.mocked(api.POST)

    await renderConfirm()
    fill('Анна', email)
    submit()

    expect(await screen.findByText('Email в формате name@example.com')).not.toBeNull()
    expect(post).not.toHaveBeenCalled()
  })

  it('отправляет бронь с временем слота и подтверждает её', async () => {
    const post = mockApi()

    await renderConfirm()
    fill('  Анна ', 'anna@example.com')
    submit()

    expect(await screen.findByText('Бронь подтверждена. До встречи!')).not.toBeNull()
    expect(post).toHaveBeenCalledWith('/api/bookings', {
      body: { eventTypeId: consultation.id, startTime, name: 'Анна', email: 'anna@example.com' },
    })
    expect(screen.queryByLabelText('Имя')).toBeNull()
  })

  it('«Забронировать ещё» ведёт на выбор слота по этому же типу', async () => {
    mockApi()

    await renderConfirm()
    fill('Анна', 'anna@example.com')
    submit()
    fireEvent.click(await screen.findByRole('button', { name: 'Забронировать ещё' }))

    expect(window.location.hash).toBe(`#book/${consultation.id}`)
  })

  it('занятый слот показывает понятную ошибку и оставляет форму', async () => {
    mockApi({ status: 409, message: 'Выберите другой слот, этот уже занят' })

    await renderConfirm()
    fill('Анна', 'anna@example.com')
    submit()

    expect(await screen.findByText('Выберите другой слот, этот уже занят')).not.toBeNull()
    expect(screen.queryByLabelText('Имя')).not.toBeNull()
  })

  it('«Назад» возвращает к выбору слота', async () => {
    mockApi()

    await renderConfirm()
    fireEvent.click(screen.getByRole('button', { name: 'Назад' }))

    expect(window.location.hash).toBe(`#book/${consultation.id}`)
  })
})
