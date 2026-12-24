import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { createEventType, listBookings, listEventTypes, login } from './api/generated'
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

const loginMock = vi.mocked(login)
const createEventTypeMock = vi.mocked(createEventType)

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

function fillLogin() {
  fireEvent.change(screen.getByLabelText('Логин'), { target: { value: 'owner' } })
  fireEvent.change(screen.getByLabelText('Пароль'), { target: { value: 'secret' } })
  fireEvent.click(screen.getByRole('button', { name: 'Войти' }))
}

beforeEach(() => {
  localStorage.clear()
  vi.mocked(listEventTypes).mockResolvedValue(reply([]))
  vi.mocked(listBookings).mockResolvedValue(reply([]))
})

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

describe('вход владельца', () => {
  it('без токена показывает форму входа', () => {
    renderOwnerPage()

    expect(screen.queryByRole('heading', { name: 'Вход владельца' })).not.toBeNull()
    expect(screen.queryByLabelText('Логин')).not.toBeNull()
    expect(screen.queryByLabelText('Пароль')).not.toBeNull()
  })

  it('при неверных данных показывает ошибку и не сохраняет токен', async () => {
    loginMock.mockResolvedValueOnce(reply({ message: 'x' }, 401))
    renderOwnerPage()

    fillLogin()

    expect(await screen.findByText('Неверный логин или пароль')).not.toBeNull()
    expect(localStorage.getItem('ownerToken')).toBeNull()
  })

  it('при сетевой ошибке показывает понятное сообщение под формой', async () => {
    loginMock.mockRejectedValueOnce(new TypeError('Failed to fetch'))
    renderOwnerPage()

    fillLogin()

    expect(await screen.findByText('Не удалось связаться с сервером, попробуйте позже')).not.toBeNull()
    expect(localStorage.getItem('ownerToken')).toBeNull()
  })

  it('после входа сохраняет токен в браузере и показывает список типов', async () => {
    loginMock.mockResolvedValueOnce(reply({ token: 'abc' }))
    renderOwnerPage()

    fillLogin()

    expect(await screen.findByRole('heading', { name: 'Типы событий' })).not.toBeNull()
    expect(localStorage.getItem('ownerToken')).toBe('abc')
  })
})

describe('колонки страницы', () => {
  it('форма и список типов слева, предстоящие события справа', async () => {
    localStorage.setItem('ownerToken', 'abc')
    vi.mocked(listEventTypes).mockResolvedValue(reply([{ id: 't1', title: 'Консультация', duration: 30 }]))
    renderOwnerPage()

    const typesTitle = await screen.findByRole('heading', { name: 'Типы событий' })
    const bookingsTitle = await screen.findByRole('heading', { name: 'Предстоящие события' })
    const left = typesTitle.closest('.owner-column') as HTMLElement
    const right = bookingsTitle.closest('.owner-column') as HTMLElement

    expect(left).not.toBe(right)
    expect(within(left).getByLabelText('Название')).not.toBeNull()
    expect(within(left).queryByText('Консультация')).not.toBeNull()
    expect(right.contains(typesTitle)).toBe(false)
  })

  it('заголовок «Типы событий» стоит над списком, после формы', async () => {
    localStorage.setItem('ownerToken', 'abc')
    vi.mocked(listEventTypes).mockResolvedValue(reply([{ id: 't1', title: 'Консультация', duration: 30 }]))
    renderOwnerPage()

    const typesTitle = await screen.findByRole('heading', { name: 'Типы событий' })
    const input = screen.getByLabelText('Название')
    const card = await screen.findByText('Консультация')

    expect(input.compareDocumentPosition(typesTitle) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(typesTitle.compareDocumentPosition(card) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })
})

describe('создание типа события', () => {
  beforeEach(() => {
    localStorage.setItem('ownerToken', 'abc')
  })

  it('не отправляет пустую форму и показывает ошибки под полями', async () => {
    renderOwnerPage()

    fireEvent.click(screen.getByRole('button', { name: 'Сохранить' }))

    expect(await screen.findByText('Введите название')).not.toBeNull()
    expect(await screen.findByText('Выберите длительность')).not.toBeNull()
    expect(createEventTypeMock).not.toHaveBeenCalled()
  })

  it('ограничивает название 250 символами и описание 500', async () => {
    renderOwnerPage()

    fireEvent.change(screen.getByLabelText('Название'), { target: { value: 'я'.repeat(251) } })
    fireEvent.change(screen.getByLabelText('Описание'), { target: { value: 'a'.repeat(501) } })
    fireEvent.click(screen.getByRole('button', { name: 'Сохранить' }))

    expect(await screen.findByText('Не больше 250 символов')).not.toBeNull()
    expect(await screen.findByText('Не больше 500 символов')).not.toBeNull()
    expect(createEventTypeMock).not.toHaveBeenCalled()
  })

  it('отправляет тип с токеном и показывает его в списке', async () => {
    createEventTypeMock.mockResolvedValueOnce(
      reply({ id: '1', title: 'Консультация', duration: 30, description: 'Про Go' }, 201),
    )
    renderOwnerPage()

    fireEvent.change(screen.getByLabelText('Название'), { target: { value: 'Консультация' } })
    fireEvent.change(screen.getByLabelText('Описание'), { target: { value: 'Про Go' } })
    fireEvent.click(screen.getByRole('combobox', { name: 'Длительность' }))
    fireEvent.click(await screen.findByRole('option', { name: '30 минут' }))
    fireEvent.click(screen.getByRole('button', { name: 'Сохранить' }))

    expect(await screen.findByText('Консультация')).not.toBeNull()
    expect(createEventTypeMock).toHaveBeenCalledWith(
      { title: 'Консультация', duration: 30, description: 'Про Go' },
      expect.objectContaining({ headers: { Authorization: 'Bearer abc' } }),
    )
  })

  it('при ответе 401 сбрасывает токен и возвращает форму входа', async () => {
    createEventTypeMock.mockResolvedValueOnce(reply({ message: 'x' }, 401))
    renderOwnerPage()

    fireEvent.change(screen.getByLabelText('Название'), { target: { value: 'Созвон' } })
    fireEvent.click(screen.getByRole('combobox', { name: 'Длительность' }))
    fireEvent.click(await screen.findByRole('option', { name: '15 минут' }))
    fireEvent.click(screen.getByRole('button', { name: 'Сохранить' }))

    await waitFor(() => expect(localStorage.getItem('ownerToken')).toBeNull())
    expect(await screen.findByRole('heading', { name: 'Вход владельца' })).not.toBeNull()
  })
})
