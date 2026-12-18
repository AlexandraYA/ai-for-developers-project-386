import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import { MantineProvider } from '@mantine/core'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { api } from './api/client'
import OwnerPage from './OwnerPage'

vi.mock('./api/client', () => ({
  api: { GET: vi.fn(), POST: vi.fn() },
}))

const getMock = vi.mocked(api.GET)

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

function reply(value: object) {
  return value as never
}

function renderOwnerPage() {
  return render(
    <MantineProvider>
      <OwnerPage />
    </MantineProvider>,
  )
}

function mockOwnerApi(bookings: object[], status = 200) {
  const eventTypes = [{ id: 't1', title: 'Консультация', duration: 60 }]
  getMock.mockImplementation((async (path: string) => {
    if (path === '/api/bookings') {
      return reply({ data: status === 200 ? bookings : undefined, error: status === 200 ? undefined : {}, response: new Response(null, { status }) })
    }
    return reply({ data: eventTypes, response: new Response(null, { status: 200 }) })
  }) as never)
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
    expect(getMock).not.toHaveBeenCalledWith('/api/bookings', expect.anything())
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
    expect(getMock).toHaveBeenCalledWith(
      '/api/bookings',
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
