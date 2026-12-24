import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MantineProvider } from '@mantine/core'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { App } from './App'
import { listEventTypeAvailability, listEventTypes, listEventTypeSlots, type EventType } from './api/generated'
import { reply } from './test-utils'

vi.mock('./api/generated', () => ({
  listEventTypes: vi.fn(),
  listEventTypeAvailability: vi.fn(),
  listEventTypeSlots: vi.fn(),
  createBooking: vi.fn(),
  createEventType: vi.fn(),
  listBookings: vi.fn(),
  login: vi.fn(),
}))

beforeEach(() => {
  mockEventTypes([])
  vi.mocked(listEventTypeAvailability).mockResolvedValue(reply([]))
})

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

function renderApp() {
  return render(
    <MantineProvider>
      <App />
    </MantineProvider>,
  )
}

function mockEventTypes(data: EventType[]) {
  return vi.mocked(listEventTypes).mockResolvedValue(reply(data))
}

function mockEventTypesFailure() {
  return vi.mocked(listEventTypes).mockResolvedValue(reply({ message: 'boom' }, 500))
}

const consultationId = '3f1c2a7e-8d4b-4c59-9a7e-1b2c3d4e5f60'

describe('стартовая страница', () => {
  afterEach(() => {
    window.location.hash = ''
  })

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

  it('логотип в шапке ведёт на главную страницу', () => {
    renderApp()

    expect(screen.getByRole('link', { name: 'Calendar' }).getAttribute('href')).toBe('#')
  })

  it('ссылка «Записаться» в шапке ведёт на страницу записи', () => {
    renderApp()

    expect(screen.getByRole('link', { name: 'Записаться' }).getAttribute('href')).toBe('#book')
  })

  it('показывает кнопку «Записаться» в hero-секции', () => {
    renderApp()

    expect(screen.queryByRole('button', { name: 'Записаться' })).not.toBeNull()
  })

  it('на главной нет записи: ни типов событий, ни календаря', async () => {
    mockEventTypes([{ id: consultationId, title: 'Консультация', duration: 30, description: '' }])

    renderApp()

    expect(screen.queryByRole('heading', { name: 'Выберите тип события' })).toBeNull()
    expect(screen.queryByRole('heading', { name: 'Календарь' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Выбрать' })).toBeNull()
  })
})

describe('страница записи', () => {
  afterEach(() => {
    window.location.hash = ''
    vi.useRealTimers()
  })

  it('кнопка «Записаться» на главной открывает страницу записи с типами событий', async () => {
    mockEventTypes([])
    renderApp()

    fireEvent.click(screen.getByRole('button', { name: 'Записаться' }))

    expect(window.location.hash).toBe('#book')
    expect(await screen.findByRole('heading', { name: 'Запись на звонок' })).not.toBeNull()
    expect(await screen.findByRole('heading', { name: 'Выберите тип события' })).not.toBeNull()
  })

  it('ссылка «Записаться» в шапке подсвечена на странице записи', () => {
    window.location.hash = '#book'
    mockEventTypes([])
    renderApp()

    expect(screen.getByRole('link', { name: 'Записаться' }).getAttribute('aria-current')).toBe('page')
    expect(screen.getByRole('link', { name: 'Предстоящие события' }).getAttribute('aria-current')).toBeNull()
  })

  it('кнопка «Выбрать» у типа открывает календарь', async () => {
    window.location.hash = '#book'
    mockEventTypes([
      {
        id: consultationId,
        title: 'Консультация',
        duration: 30,
        description: '',
      },
    ])
    renderApp()

    fireEvent.click(await screen.findByRole('button', { name: 'Выбрать' }))

    expect(await screen.findByRole('heading', { name: 'Календарь' })).not.toBeNull()
  })

  it('«Продолжить» после выбора слота открывает подтверждение брони', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-12-17T08:00:00+03:00'))
    mockEventTypes([{ id: consultationId, title: 'Консультация', duration: 30, description: '' }])
    vi.mocked(listEventTypeAvailability).mockResolvedValue(reply([]))
    vi.mocked(listEventTypeSlots).mockResolvedValue(
      reply({
        freeCount: 2,
        slots: [
          { startTime: '2026-12-18T09:00:00+03:00', endTime: '2026-12-18T09:30:00+03:00', disabled: false },
          { startTime: '2026-12-18T10:00:00+03:00', endTime: '2026-12-18T10:30:00+03:00', disabled: false },
        ],
      }),
    )
    window.location.hash = `book/${consultationId}`
    renderApp()

    fireEvent.click(await screen.findByRole('button', { name: /, 18 декабря$/ }))
    fireEvent.click(await screen.findByRole('button', { name: /^10:00 - 10:30/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Продолжить' }))

    expect(await screen.findByRole('heading', { name: 'Ваши данные' })).not.toBeNull()
    expect(window.location.hash).toBe(`#book/${consultationId}/2026-12-18T10%3A00%3A00%2B03%3A00`)
  })
})

describe('список типов событий', () => {
  beforeEach(() => {
    window.location.hash = '#book'
  })

  afterEach(() => {
    window.location.hash = ''
  })

  it('показывает название и длительность каждого типа без входа', async () => {
    const get = mockEventTypes([
      {
        id: consultationId,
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
    expect(get).toHaveBeenCalledWith()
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
    vi.mocked(listEventTypes).mockRejectedValue(new TypeError('Failed to fetch'))

    renderApp()

    expect(
      await screen.findByText('Не удалось загрузить типы событий'),
    ).not.toBeNull()
  })
})
