import { formatLongDate, formatMonth, monthGrid, shiftMonth } from './format'

const WEEKDAYS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс']

export function MonthCalendar({
  month,
  selected,
  counts,
  isSelectable,
  onMonthChange,
  onSelect,
}: {
  month: string
  selected: string | null
  counts: Record<string, number>
  isSelectable: (date: string) => boolean
  onMonthChange: (month: string) => void
  onSelect: (date: string) => void
}) {
  return (
    <div className="calendar">
      <div className="calendar-head">
        <button type="button" className="calendar-nav" aria-label="Предыдущий месяц" onClick={() => onMonthChange(shiftMonth(month, -1))}>
          ←
        </button>
        <span className="calendar-title">{formatMonth(month)}</span>
        <button type="button" className="calendar-nav" aria-label="Следующий месяц" onClick={() => onMonthChange(shiftMonth(month, 1))}>
          →
        </button>
      </div>
      <div className="calendar-grid">
        {WEEKDAYS.map((weekday) => (
          <span key={weekday} className="calendar-weekday">
            {weekday}
          </span>
        ))}
        {monthGrid(month).map((date) => {
          const inMonth = date.startsWith(month)
          const active = inMonth && isSelectable(date)
          const className = ['calendar-day', date === selected && 'is-selected'].filter(Boolean).join(' ')
          return (
            <button
              key={date}
              type="button"
              className={className}
              aria-label={formatLongDate(date)}
              disabled={!active}
              onClick={() => onSelect(date)}
            >
              <span className="calendar-number">{Number(date.slice(8))}</span>
              {active && counts[date] !== undefined && <span className="calendar-count">{counts[date]} св.</span>}
            </button>
          )
        })}
      </div>
    </div>
  )
}
