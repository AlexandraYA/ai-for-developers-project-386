import { render } from '@testing-library/react'
import { MantineProvider } from '@mantine/core'
import { OwnerPage } from './OwnerPage'

export function reply(data: unknown, status = 200) {
  return { data, status, headers: new Headers() } as never
}

export function renderOwnerPage() {
  return render(
    <MantineProvider>
      <OwnerPage />
    </MantineProvider>,
  )
}
