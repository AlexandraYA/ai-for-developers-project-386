import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MantineProvider } from '@mantine/core'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { api } from './api/client'
import OwnerPage from './OwnerPage'

vi.mock('./api/client', () => ({
  api: { GET: vi.fn(), POST: vi.fn() },
}))

const getMock = vi.mocked(api.GET)
const postMock = vi.mocked(api.POST)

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

function fillLogin() {
  fireEvent.change(screen.getByLabelText('Логин'), { target: { value: 'owner' } })
  fireEvent.change(screen.getByLabelText('Пароль'), { target: { value: 'secret' } })
  fireEvent.click(screen.getByRole('button', { name: 'Войти' }))
}

beforeEach(() => {
  localStorage.clear()
  getMock.mockResolvedValue(reply({ data: [], response: new Response(null, { status: 200 }) }))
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
    postMock.mockResolvedValueOnce(
      reply({ error: { message: 'x' }, response: new Response(null, { status: 401 }) }),
    )
    renderOwnerPage()

    fillLogin()

    expect(await screen.findByText('Неверный логин или пароль')).not.toBeNull()
    expect(localStorage.getItem('ownerToken')).toBeNull()
  })

  it('при сетевой ошибке показывает понятное сообщение под формой', async () => {
    postMock.mockRejectedValueOnce(new TypeError('Failed to fetch'))
    renderOwnerPage()

    fillLogin()

    expect(await screen.findByText('Не удалось связаться с сервером, попробуйте позже')).not.toBeNull()
    expect(localStorage.getItem('ownerToken')).toBeNull()
  })

  it('после входа сохраняет токен в браузере и показывает список типов', async () => {
    postMock.mockResolvedValueOnce(
      reply({ data: { token: 'abc' }, response: new Response(null, { status: 200 }) }),
    )
    renderOwnerPage()

    fillLogin()

    expect(await screen.findByRole('heading', { name: 'Типы событий' })).not.toBeNull()
    expect(localStorage.getItem('ownerToken')).toBe('abc')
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
    expect(postMock).not.toHaveBeenCalled()
  })

  it('ограничивает название 250 символами и описание 500', async () => {
    renderOwnerPage()

    fireEvent.change(screen.getByLabelText('Название'), { target: { value: 'я'.repeat(251) } })
    fireEvent.change(screen.getByLabelText('Описание'), { target: { value: 'a'.repeat(501) } })
    fireEvent.click(screen.getByRole('button', { name: 'Сохранить' }))

    expect(await screen.findByText('Не больше 250 символов')).not.toBeNull()
    expect(await screen.findByText('Не больше 500 символов')).not.toBeNull()
    expect(postMock).not.toHaveBeenCalled()
  })

  it('отправляет тип с токеном и показывает его в списке', async () => {
    postMock.mockResolvedValueOnce(
      reply({
        data: { id: '1', title: 'Консультация', duration: 30, description: 'Про Go' },
        response: new Response(null, { status: 201 }),
      }),
    )
    renderOwnerPage()

    fireEvent.change(screen.getByLabelText('Название'), { target: { value: 'Консультация' } })
    fireEvent.change(screen.getByLabelText('Описание'), { target: { value: 'Про Go' } })
    fireEvent.click(screen.getByRole('combobox', { name: 'Длительность' }))
    fireEvent.click(await screen.findByRole('option', { name: '30 минут' }))
    fireEvent.click(screen.getByRole('button', { name: 'Сохранить' }))

    expect(await screen.findByText('Консультация')).not.toBeNull()
    expect(postMock).toHaveBeenCalledWith(
      '/api/event-types',
      expect.objectContaining({
        headers: { Authorization: 'Bearer abc' },
        body: { title: 'Консультация', duration: 30, description: 'Про Go' },
      }),
    )
  })

  it('при ответе 401 сбрасывает токен и возвращает форму входа', async () => {
    postMock.mockResolvedValueOnce(
      reply({ error: { message: 'x' }, response: new Response(null, { status: 401 }) }),
    )
    renderOwnerPage()

    fireEvent.change(screen.getByLabelText('Название'), { target: { value: 'Созвон' } })
    fireEvent.click(screen.getByRole('combobox', { name: 'Длительность' }))
    fireEvent.click(await screen.findByRole('option', { name: '15 минут' }))
    fireEvent.click(screen.getByRole('button', { name: 'Сохранить' }))

    await waitFor(() => expect(localStorage.getItem('ownerToken')).toBeNull())
    expect(await screen.findByRole('heading', { name: 'Вход владельца' })).not.toBeNull()
  })
})
