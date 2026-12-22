import { Button, Paper } from '@mantine/core'
import { useEffect, useState } from 'react'
import './App.css'
import { BookPage } from './BookPage'
import { OwnerPage } from './OwnerPage'
import { isBookPage, routes } from './routes'

export function App() {
  const [hash, setHash] = useState(window.location.hash)

  useEffect(() => {
    const onHashChange = () => setHash(window.location.hash)
    window.addEventListener('hashchange', onHashChange)
    return () => window.removeEventListener('hashchange', onHashChange)
  }, [])

  const onBook = isBookPage(hash)
  const onOwner = hash === routes.owner()

  return (
    <div className="page">
      <header className="header">
        <div className="wrap header-inner">
          <a className="brand" href="#">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#f97316" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <rect x="3" y="4" width="18" height="18" rx="2" />
              <path d="M16 2v4M8 2v4M3 10h18" />
              <circle cx="15" cy="16" r="3" />
              <path d="M15 14.5V16l1 1" />
            </svg>
            Calendar
          </a>
          <nav className="nav">
            <a href={routes.eventTypes()} className={onBook ? 'is-active' : undefined} aria-current={onBook ? 'page' : undefined}>
              Записаться
            </a>
            <a href={routes.owner()} className={onOwner ? 'is-active' : undefined} aria-current={onOwner ? 'page' : undefined}>
              Предстоящие события
            </a>
          </nav>
        </div>
      </header>

      {onOwner ? (
        <OwnerPage />
      ) : onBook ? (
        <BookPage hash={hash} />
      ) : (
        <main className="wrap hero">
          <section>
            <span className="eyebrow">Быстрая запись на звонок</span>
            <h1 className="title">Calendar</h1>
            <p className="lead">
              Один экран, понятные слоты, быстрая бронь. Выберите время и
              запишитесь на звонок без лишних шагов.
            </p>
            <Button
              className="cta"
              color="orange"
              size="lg"
              radius="md"
              onClick={() => {
                window.location.hash = routes.eventTypes()
              }}
              rightSection={
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M5 12h14M13 6l6 6-6 6" />
                </svg>
              }
            >
              Записаться
            </Button>
          </section>

          <Paper className="card" radius="lg">
            <h2>Что доступно прямо сейчас</h2>
            <ul>
              <li>• Слоты по 15, 30, 45, 60 и 120 минут.</li>
              <li>• Проверка конфликта при бронировании.</li>
              <li>• Просмотр предстоящих событий в отдельном разделе.</li>
            </ul>
          </Paper>
        </main>
      )}
    </div>
  )
}
