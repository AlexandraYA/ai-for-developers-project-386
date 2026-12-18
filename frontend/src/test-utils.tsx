import { render } from '@testing-library/react'
import { MantineProvider } from '@mantine/core'
import { OwnerPage } from './OwnerPage'

export function reply(value: object) {
  return value as never
}

export function renderOwnerPage() {
  return render(
    <MantineProvider>
      <OwnerPage />
    </MantineProvider>,
  )
}
