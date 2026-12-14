import { cleanup, render, screen } from '@testing-library/react'
import { MantineProvider } from '@mantine/core'
import { afterEach, describe, expect, it } from 'vitest'
import App from './App'

afterEach(cleanup)

function renderApp() {
  return render(
    <MantineProvider>
      <App />
    </MantineProvider>,
  )
}

describe('стартовая страница', () => {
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

  it('показывает кнопку «Записаться» в hero-секции', () => {
    renderApp()

    expect(screen.queryByRole('button', { name: 'Записаться' })).not.toBeNull()
  })
})
