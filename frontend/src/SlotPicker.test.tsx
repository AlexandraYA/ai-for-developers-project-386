import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MantineProvider } from '@mantine/core'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  listEventTypeAvailability,
  listEventTypes,
  listEventTypeSlots,
  type DaySlots,
  type EventType,
  type Slot,
} from './api/generated'
import { reply } from './test-utils'
import { SlotPicker } from './SlotPicker'

vi.mock('./api/generated', () => ({
  listEventTypes: vi.fn(),
  listEventTypeAvailability: vi.fn(),
  listEventTypeSlots: vi.fn(),
  createBooking: vi.fn(),
  createEventType: vi.fn(),
  listBookings: vi.fn(),
  login: vi.fn(),
}))

const consultation: EventType = {
  id: '3f1c2a7e-8d4b-4c59-9a7e-1b2c3d4e5f60',
  title: 'Консультация',
  duration: 30,
  description: 'Про Go',
}

function slot(hour: number, disabled = false): Slot {
  const pad = (value: number) => String(value).padStart(2, '0')
  return {
    startTime: `2026-12-18T${pad(hour)}:00:00+03:00`,
    endTime: `2026-12-18T${pad(hour)}:30:00+03:00`,
    disabled,
  }
}

function mockApi(daySlots: DaySlots | 'fail') {
  vi.mocked(listEventTypes).mockResolvedValue(reply([consultation]))
  if (daySlots === 'fail') {
    vi.mocked(listEventTypeAvailability).mockResolvedValue(reply({ message: 'boom' }, 500))
    vi.mocked(listEventTypeSlots).mockResolvedValue(reply({ message: 'boom' }, 500))
    return
  }
  const days = Array.from({ length: 14 }, (_, index) => ({
    date: new Date(Date.UTC(2026, 11, 17 + index)).toISOString().slice(0, 10),
    freeCount: daySlots.freeCount,
  }))
  vi.mocked(listEventTypeAvailability).mockResolvedValue(reply(days))
  vi.mocked(listEventTypeSlots).mockResolvedValue(reply(daySlots))
}

function renderSlotPicker(onContinue = vi.fn()) {
  return render(
    <MantineProvider>
      <SlotPicker eventTypeId={consultation.id} onContinue={onContinue} />
    </MantineProvider>,
  )
}

function day(number: number) {
  return screen.getByRole('button', { name: new RegExp(`, ${number} декабря$`) }) as HTMLButtonElement
}

function enabledDays() {
  return screen.getAllByRole('button', { name: /декабря$/ }).filter((button) => !(button as HTMLButtonElement).disabled)
}

function slotButton(time: string) {
  return screen.getByRole('button', { name: new RegExp(`^${time} - `) }) as HTMLButtonElement
}

function continueButton() {
  return screen.getByRole('button', { name: 'Продолжить' }) as HTMLButtonElement
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-12-17T08:00:00+03:00'))
})

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
  vi.useRealTimers()
})

describe('счётчики календаря', () => {
  it('при открытии календаря один запрос на счётчики, без запроса на каждый день', async () => {
    mockApi({ freeCount: 2, slots: [] })

    renderSlotPicker()

    expect(await screen.findAllByText(/^2 \S+$/)).toHaveLength(14)
    expect(listEventTypeAvailability).toHaveBeenCalledTimes(1)
    expect(listEventTypeSlots).not.toHaveBeenCalled()
  })
})

describe('календарь и окно дат', () => {
  it('в календаре активны 14 дат, начиная с сегодня, остальные недоступны', async () => {
    mockApi({ freeCount: 0, slots: [] })

    renderSlotPicker()

    expect(await screen.findByRole('button', { name: /, 17 декабря$/ })).not.toBeNull()
    expect(enabledDays()).toHaveLength(14)
    expect(day(17).disabled).toBe(false)
    expect(day(30).disabled).toBe(false)
    expect(day(16).disabled).toBe(true)
    expect(day(31).disabled).toBe(true)
  })

  it('дата из соседнего месяца внутри окна активна, а прошедшая и за окном неактивны', async () => {
    vi.setSystemTime(new Date('2026-12-25T08:00:00+03:00'))
    mockApi({ freeCount: 0, slots: [] })
    renderSlotPicker()

    expect((await screen.findByRole('button', { name: /, 2 января$/ }) as HTMLButtonElement).disabled).toBe(false)
    expect(day(31).disabled).toBe(false)

    fireEvent.click(screen.getByRole('button', { name: 'Следующий месяц' }))

    expect(screen.queryByText('январь 2027 г.')).not.toBeNull()
    expect((screen.getByRole('button', { name: /, 8 января$/ }) as HTMLButtonElement).disabled).toBe(true)
    expect((screen.getByRole('button', { name: /, 7 января$/ }) as HTMLButtonElement).disabled).toBe(false)
  })

  it('прошедшая дата из соседнего месяца неактивна', async () => {
    mockApi({ freeCount: 0, slots: [] })
    renderSlotPicker()

    expect((await screen.findByRole('button', { name: /, 30 ноября$/ }) as HTMLButtonElement).disabled).toBe(true)
  })

  it('дата вне окна не выбирается по клику', async () => {
    mockApi({ freeCount: 0, slots: [] })
    renderSlotPicker()

    fireEvent.click(await screen.findByRole('button', { name: /, 16 декабря$/ }))

    expect(screen.queryByText('Дата не выбрана')).not.toBeNull()
  })

  it('под каждой активной датой показывает число свободных слотов', async () => {
    mockApi({ freeCount: 2, slots: [slot(9), slot(10, true), slot(11)] })

    renderSlotPicker()

    expect(await screen.findAllByText('2 св.')).toHaveLength(14)
  })

  it('окно пересчитывается, если страница открыта через полночь', async () => {
    vi.useRealTimers()
    vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] })
    vi.setSystemTime(new Date('2026-12-17T23:59:00+03:00'))
    mockApi({ freeCount: 0, slots: [] })

    renderSlotPicker()

    expect(await screen.findByRole('button', { name: /, 17 декабря$/ })).not.toBeNull()
    act(() => {
      vi.setSystemTime(new Date('2026-12-18T00:01:00+03:00'))
      vi.advanceTimersByTime(60_000)
    })
    expect(day(31).disabled).toBe(false)
    expect(day(17).disabled).toBe(true)
  })

  it('окно дат считается в часовом поясе +3', async () => {
    vi.setSystemTime(new Date('2026-12-16T22:00:00Z'))
    mockApi({ freeCount: 0, slots: [] })

    renderSlotPicker()

    expect(await screen.findByRole('button', { name: /, 17 декабря$/ })).not.toBeNull()
    expect(day(16).disabled).toBe(true)
  })

  it('кнопки переключают месяц', async () => {
    mockApi({ freeCount: 0, slots: [] })
    renderSlotPicker()

    fireEvent.click(await screen.findByRole('button', { name: 'Следующий месяц' }))

    expect(screen.queryByText('январь 2027 г.')).not.toBeNull()
  })
})

describe('выбор даты и слота', () => {
  it('после выбора даты показывает дату словами и список слотов со статусами', async () => {
    mockApi({ freeCount: 2, slots: [slot(9), slot(10, true), slot(11)] })
    renderSlotPicker()

    fireEvent.click(await screen.findByRole('button', { name: /, 18 декабря$/ }))

    expect(await screen.findByRole('button', { name: /^09:00 - 09:30/ })).not.toBeNull()
    expect(screen.queryByText('пятница, 18 декабря')).not.toBeNull()
    expect(slotButton('09:00').disabled).toBe(false)
    expect(slotButton('10:00').disabled).toBe(true)
    expect(slotButton('10:00').textContent).toContain('Занято')
    expect(slotButton('11:00').textContent).toContain('Свободно')
  })

  it('«Длительности в дне» показывает длительность типа события', async () => {
    mockApi({ freeCount: 1, slots: [slot(9)] })
    renderSlotPicker()

    fireEvent.click(await screen.findByRole('button', { name: /, 18 декабря$/ }))

    expect(await screen.findByText('30 мин')).not.toBeNull()
    expect(screen.queryByText('Нет слотов на этот день')).toBeNull()
  })

  it('без слотов в дне показывает «Нет слотов на этот день»', async () => {
    mockApi({ freeCount: 0, slots: [] })
    renderSlotPicker()

    fireEvent.click(await screen.findByRole('button', { name: /, 18 декабря$/ }))

    expect(await screen.findByText('Нет слотов на этот день')).not.toBeNull()
  })

  it('до выбора даты показывает подсказку и «Дата не выбрана»', async () => {
    mockApi({ freeCount: 0, slots: [] })
    renderSlotPicker()

    expect(await screen.findByText('Выберите дату в календаре.')).not.toBeNull()
    expect(screen.queryByText('Дата не выбрана')).not.toBeNull()
    expect(screen.queryByText('Время не выбрано')).not.toBeNull()
  })

  it('«Продолжить» неактивна, пока слот не выбран, и активна после выбора', async () => {
    mockApi({ freeCount: 2, slots: [slot(9), slot(10)] })
    renderSlotPicker()

    fireEvent.click(await screen.findByRole('button', { name: /, 18 декабря$/ }))
    await screen.findByRole('button', { name: /^09:00 - 09:30/ })
    expect(continueButton().disabled).toBe(true)

    fireEvent.click(slotButton('09:00'))

    expect(continueButton().disabled).toBe(false)
    expect(screen.queryByText('Время не выбрано')).toBeNull()
  })

  it('выбранный слот показывает интервал в «Выбранное время»', async () => {
    mockApi({ freeCount: 2, slots: [slot(9), slot(10)] })
    renderSlotPicker()

    fireEvent.click(await screen.findByRole('button', { name: /, 18 декабря$/ }))
    fireEvent.click(await screen.findByRole('button', { name: /^09:00 - 09:30/ }))

    expect(screen.getByText('Выбранное время').parentElement?.textContent).toContain('09:00 - 09:30')
  })

  it('«Продолжить» передаёт выбранный слот дальше', async () => {
    const onContinue = vi.fn()
    mockApi({ freeCount: 2, slots: [slot(9), slot(10)] })
    renderSlotPicker(onContinue)

    fireEvent.click(await screen.findByRole('button', { name: /, 18 декабря$/ }))
    fireEvent.click(await screen.findByRole('button', { name: /^10:00 - 10:30/ }))
    fireEvent.click(continueButton())

    expect(onContinue).toHaveBeenCalledWith(slot(10))
  })

  it('«Назад» сбрасывает дату и слот и скрывает список', async () => {
    mockApi({ freeCount: 2, slots: [slot(9), slot(10)] })
    renderSlotPicker()

    fireEvent.click(await screen.findByRole('button', { name: /, 18 декабря$/ }))
    fireEvent.click(await screen.findByRole('button', { name: /^09:00 - 09:30/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Назад' }))

    expect(screen.queryByRole('button', { name: /^09:00 - 09:30/ })).toBeNull()
    expect(screen.queryByText('Выберите дату в календаре.')).not.toBeNull()
    expect(continueButton().disabled).toBe(true)

    fireEvent.click(day(18))

    expect(await screen.findByRole('button', { name: /^09:00 - 09:30/ })).not.toBeNull()
    expect(continueButton().disabled).toBe(true)
  })

  it('сообщает об ошибке, если слоты не загрузились', async () => {
    mockApi('fail')
    renderSlotPicker()

    fireEvent.click(await screen.findByRole('button', { name: /, 18 декабря$/ }))

    expect(await screen.findByText('Не удалось загрузить слоты')).not.toBeNull()
  })
})
