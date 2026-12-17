import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MantineProvider } from '@mantine/core'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App'
import { api } from './api/client'
import type { components } from './api/schema.gen'

beforeEach(() => {
  mockEventTypes([])
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

function renderApp() {
  return render(
    <MantineProvider>
      <App />
    </MantineProvider>,
  )
}

type EventType = components['schemas']['EventType']

function mockEventTypes(data: EventType[]) {
  return vi.spyOn(api, 'GET').mockResolvedValue({
    data,
    error: undefined,
    response: new Response(),
  })
}

function mockEventTypesFailure() {
  return vi.spyOn(api, 'GET').mockResolvedValue({
    data: undefined,
    error: { message: 'boom' },
    response: new Response(null, { status: 500 }),
  })
}


describe('стартовая страница', () => {
  it('показывает заголовок Calendar', () => {
    renderApp()

    expect(screen.queryByRole('heading', { name: 'Calendar' })).not.toBeNull()
  })

  it('в шапке есть ссылки «Записаться» и «Предстоящие события»', () => {
    renderApp()

    expect(screen.queryByRole('link', { name: 'Записаться' })).not.toBeNull()
    expect(
      screen.queryByRole('link', { name: 'Предстоящие события' }),
    ).not.toBeNull()
  })

  it('показывает кнопку «Записаться» в hero-секции', () => {
    renderApp()

    expect(screen.queryByRole('button', { name: 'Записаться' })).not.toBeNull()
  })
})

describe('запись на слот', () => {
  afterEach(() => {
    window.location.hash = ''
  })

  it('кнопка «Записаться» в hero открывает список типов событий', async () => {
    mockEventTypes([])
    renderApp()

    fireEvent.click(screen.getByRole('button', { name: 'Записаться' }))

    expect(await screen.findByRole('heading', { name: 'Выберите тип события' })).not.toBeNull()
  })

  it('кнопка «Выбрать» у типа открывает выбор даты и слота', async () => {
    mockEventTypes([
      {
        id: '3f1c2a7e-8d4b-4c59-9a7e-1b2c3d4e5f60',
        title: 'Консультация',
        duration: 30,
        description: '',
      },
    ])
    renderApp()

    fireEvent.click(await screen.findByRole('button', { name: 'Выбрать' }))

    expect(await screen.findByRole('heading', { name: 'Выберите дату' })).not.toBeNull()
  })
})

describe('список типов событий', () => {
  it('показывает название и длительность каждого типа без входа', async () => {
    const get = mockEventTypes([
      {
        id: '3f1c2a7e-8d4b-4c59-9a7e-1b2c3d4e5f60',
        title: 'Консультация',
        duration: 30,
        description: '',
      },
      {
        id: '7a9b0c1d-2e3f-4a5b-8c6d-7e8f9a0b1c2d',
        title: 'Разбор проекта',
        duration: 120,
        description: '',
      },
    ])

    renderApp()

    expect(await screen.findByText('Консультация')).not.toBeNull()
    expect(screen.queryByText('30 мин')).not.toBeNull()
    expect(screen.queryByText('Разбор проекта')).not.toBeNull()
    expect(screen.queryByText('120 мин')).not.toBeNull()
    expect(get).toHaveBeenCalledWith('/api/event-types')
  })

  it('сообщает, что типов пока нет, если список пуст', async () => {
    mockEventTypes([])

    renderApp()

    expect(await screen.findByText('Типов событий пока нет')).not.toBeNull()
  })

  it('сообщает об ошибке, если список не загрузился', async () => {
    mockEventTypesFailure()

    renderApp()

    expect(
      await screen.findByText('Не удалось загрузить типы событий'),
    ).not.toBeNull()
  })

  it('сообщает об ошибке, если запрос не дошёл до сервера', async () => {
    vi.spyOn(api, 'GET').mockRejectedValue(new TypeError('Failed to fetch'))

    renderApp()

    expect(
      await screen.findByText('Не удалось загрузить типы событий'),
    ).not.toBeNull()
  })
})
