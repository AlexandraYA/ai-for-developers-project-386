import { cleanup, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { listBookings, listEventTypes } from './api/generated'
import { renderOwnerPage, reply } from './test-utils'

vi.mock('./api/generated', () => ({
  listEventTypes: vi.fn(),
  listEventTypeAvailability: vi.fn(),
  listEventTypeSlots: vi.fn(),
  createBooking: vi.fn(),
  createEventType: vi.fn(),
  listBookings: vi.fn(),
  login: vi.fn(),
}))

beforeAll(() => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  )
})

function mockOwnerApi(bookings: object[], status = 200) {
  const eventTypes = [{ id: 't1', title: 'Консультация', duration: 60 }]
  vi.mocked(listBookings).mockResolvedValue(reply(status === 200 ? bookings : { message: 'x' }, status))
  vi.mocked(listEventTypes).mockResolvedValue(reply(eventTypes))
}

beforeEach(() => {
  localStorage.clear()
})

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

describe('предстоящие события', () => {
  it('без входа владельца не показывает брони и не запрашивает их', () => {
    mockOwnerApi([])
    renderOwnerPage()

    expect(screen.queryByRole('heading', { name: 'Предстоящие события' })).toBeNull()
    expect(listBookings).not.toHaveBeenCalled()
  })

  it('показывает тип события, время, имя и email гостя', async () => {
    localStorage.setItem('ownerToken', 'abc')
    mockOwnerApi([
      {
        id: 'b1',
        eventTypeId: 't1',
        name: 'Анна',
        email: 'anna@example.com',
        startTime: '2026-12-18T10:00:00+03:00',
        duration: 120,
        createdAt: '2026-12-17T08:30:00+03:00',
      },
    ])
    renderOwnerPage()

    expect(await screen.findByRole('heading', { name: 'Предстоящие события' })).not.toBeNull()
    expect(await screen.findByText(/Начало: .*10:00/)).not.toBeNull()
    expect(await screen.findByText(/Создана: .*08:30/)).not.toBeNull()
    const card = (await screen.findByText('Анна')).closest('.card') as HTMLElement
    expect(within(card).queryByText('120 минут')).not.toBeNull()
    expect(within(card).queryByText(/Создана: .*08:30/)).not.toBeNull()
    expect(await screen.findByText('anna@example.com')).not.toBeNull()
    expect(await screen.findAllByText('Консультация')).toHaveLength(2)
  })

  it('запрашивает брони с токеном владельца', async () => {
    localStorage.setItem('ownerToken', 'abc')
    mockOwnerApi([])
    renderOwnerPage()

    await screen.findByRole('heading', { name: 'Предстоящие события' })
    expect(listBookings).toHaveBeenCalledWith(
      expect.objectContaining({ headers: { Authorization: 'Bearer abc' } }),
    )
  })

  it('на 401 сбрасывает токен и возвращает форму входа', async () => {
    localStorage.setItem('ownerToken', 'abc')
    mockOwnerApi([], 401)
    renderOwnerPage()

    await waitFor(() => expect(localStorage.getItem('ownerToken')).toBeNull())
    expect(await screen.findByRole('heading', { name: 'Вход владельца' })).not.toBeNull()
  })
})
