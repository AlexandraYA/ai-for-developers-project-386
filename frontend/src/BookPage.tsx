import { BookingConfirm } from './BookingConfirm'
import { EventTypeList } from './EventTypeList'
import { SlotPicker } from './SlotPicker'
import { parseBookRoute, routes } from './routes'

function BookFlow({ eventTypeId, startTime }: { eventTypeId: string; startTime: string | null }) {
  if (startTime) {
    return <BookingConfirm eventTypeId={eventTypeId} startTime={startTime} />
  }
  return (
    <SlotPicker
      eventTypeId={eventTypeId}
      onContinue={(slot) => {
        window.location.hash = routes.confirm(eventTypeId, slot.startTime)
      }}
    />
  )
}

export function BookPage({ hash }: { hash: string }) {
  const bookRoute = parseBookRoute(hash)

  return (
    <main className="wrap book-page">
      <h1 className="book-title">Запись на звонок</h1>
      {bookRoute ? (
        <BookFlow key={hash} eventTypeId={bookRoute.eventTypeId} startTime={bookRoute.startTime} />
      ) : (
        <>
          <h2>Выберите тип события</h2>
          <EventTypeList />
        </>
      )}
    </main>
  )
}
