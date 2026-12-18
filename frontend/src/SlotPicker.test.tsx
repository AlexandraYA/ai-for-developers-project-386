import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MantineProvider } from '@mantine/core'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { api } from './api/client'
import type { components } from './api/schema.gen'
import { SlotPicker } from './SlotPicker'

type EventType = components['schemas']['EventType']
type DaySlots = components['schemas']['DaySlots']
type Slot = components['schemas']['Slot']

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
    endTime: `2026-12-18T${pad(hour + 1)}:00:00+03:00`,
    disabled,
  }
}

function mockApi(daySlots: DaySlots | 'fail') {
  return vi.spyOn(api, 'GET').mockImplementation((async (path: string) => {
    if (path === '/api/event-types') {
      return { data: [consultation], response: new Response() }
    }
    if (daySlots === 'fail') {
      return { data: undefined, error: { message: 'boom' }, response: new Response(null, { status: 500 }) }
    }
    return { data: daySlots, response: new Response() }
  }) as never)
}

function renderSlotPicker(onContinue = vi.fn()) {
  return render(
    <MantineProvider>
      <SlotPicker eventTypeId={consultation.id} onContinue={onContinue} />
    </MantineProvider>,
  )
}

function isDisabled(name: string) {
  return (screen.getByRole('button', { name }) as HTMLButtonElement).disabled
}

function dateButtons() {
  return screen.queryAllByRole('button', { name: /\d+ дек/ })
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-12-17T08:00:00+03:00'))
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.useRealTimers()
})

describe('выбор даты', () => {
  it('показывает описание типа слева: название и длительность', async () => {
    mockApi({ freeCount: 0, slots: [] })

    renderSlotPicker()

    expect(await screen.findByRole('heading', { name: 'Консультация' })).not.toBeNull()
    expect(screen.queryByText('30 мин')).not.toBeNull()
  })

  it('показывает 14 дат, начиная с сегодня', async () => {
    mockApi({ freeCount: 0, slots: [] })

    renderSlotPicker()

    expect(await screen.findByRole('button', { name: /17 дек/ })).not.toBeNull()
    expect(dateButtons()).toHaveLength(14)
    expect(screen.queryByRole('button', { name: /16 дек/ })).toBeNull()
    expect(screen.queryByRole('button', { name: /31 дек/ })).toBeNull()
  })

  it('окно пересчитывается, если страница открыта через полночь', async () => {
    vi.useRealTimers()
    vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] })
    vi.setSystemTime(new Date('2026-12-17T23:59:00+03:00'))
    mockApi({ freeCount: 0, slots: [] })

    renderSlotPicker()

    expect(await screen.findByRole('button', { name: /17 дек/ })).not.toBeNull()
    act(() => {
      vi.setSystemTime(new Date('2026-12-18T00:01:00+03:00'))
      vi.advanceTimersByTime(60_000)
    })
    expect(await screen.findByRole('button', { name: /31 дек/ })).not.toBeNull()
    expect(screen.queryByRole('button', { name: /17 дек/ })).toBeNull()
  })

  it('окно дат считается в часовом поясе +3', async () => {
    vi.setSystemTime(new Date('2026-12-16T22:00:00Z'))
    mockApi({ freeCount: 0, slots: [] })

    renderSlotPicker()

    expect(await screen.findByRole('button', { name: /17 дек/ })).not.toBeNull()
    expect(screen.queryByRole('button', { name: /16 дек/ })).toBeNull()
  })
})

describe('выбор слота', () => {
  it('после выбора даты показывает слоты, занятые отмечены недоступными, и счётчик свободных', async () => {
    mockApi({ freeCount: 2, slots: [slot(9), slot(10, true), slot(11)] })
    renderSlotPicker()

    fireEvent.click(await screen.findByRole('button', { name: /18 дек/ }))

    expect(await screen.findByRole('button', { name: '09:00' })).not.toBeNull()
    expect(isDisabled('09:00')).toBe(false)
    expect(isDisabled('10:00')).toBe(true)
    expect(isDisabled('11:00')).toBe(false)
    expect(screen.queryByText('Свободных слотов: 2')).not.toBeNull()
  })

  it('«Продолжить» неактивна, пока слот не выбран, и активна после выбора', async () => {
    mockApi({ freeCount: 2, slots: [slot(9), slot(10)] })
    renderSlotPicker()

    fireEvent.click(await screen.findByRole('button', { name: /18 дек/ }))
    await screen.findByRole('button', { name: '09:00' })
    expect(isDisabled('Продолжить')).toBe(true)

    fireEvent.click(screen.getByRole('button', { name: '09:00' }))

    expect(isDisabled('Продолжить')).toBe(false)
  })

  it('«Продолжить» передаёт выбранный слот дальше', async () => {
    const onContinue = vi.fn()
    mockApi({ freeCount: 2, slots: [slot(9), slot(10)] })
    renderSlotPicker(onContinue)

    fireEvent.click(await screen.findByRole('button', { name: /18 дек/ }))
    fireEvent.click(await screen.findByRole('button', { name: '10:00' }))
    fireEvent.click(screen.getByRole('button', { name: 'Продолжить' }))

    expect(onContinue).toHaveBeenCalledWith(slot(10))
  })

  it('«Назад» сбрасывает дату и слот и скрывает список', async () => {
    mockApi({ freeCount: 2, slots: [slot(9), slot(10)] })
    renderSlotPicker()

    fireEvent.click(await screen.findByRole('button', { name: /18 дек/ }))
    fireEvent.click(await screen.findByRole('button', { name: '09:00' }))
    fireEvent.click(screen.getByRole('button', { name: 'Назад' }))

    expect(screen.queryByRole('button', { name: '09:00' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Продолжить' })).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: /18 дек/ }))

    expect(await screen.findByRole('button', { name: '09:00' })).not.toBeNull()
    expect(isDisabled('Продолжить')).toBe(true)
  })

  it('сообщает об ошибке, если слоты не загрузились', async () => {
    mockApi('fail')
    renderSlotPicker()

    fireEvent.click(await screen.findByRole('button', { name: /18 дек/ }))

    expect(await screen.findByText('Не удалось загрузить слоты')).not.toBeNull()
  })
})
