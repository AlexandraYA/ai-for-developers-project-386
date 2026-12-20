import { expect, test, type APIRequestContext } from '@playwright/test'
import { ownerCredentials } from './owner.ts'

async function createEventType(request: APIRequestContext, title: string) {
  const owner = ownerCredentials()
  const login = await request.post('/api/auth/login', { data: owner })
  expect(login.ok()).toBe(true)
  const { token } = await login.json()

  const created = await request.post('/api/event-types', {
    headers: { Authorization: `Bearer ${token}` },
    data: { title, duration: 60 },
  })
  expect(created.ok()).toBe(true)
}

test('гость бронирует встречу, владелец видит её в предстоящих событиях', async ({ page, request }) => {
  const owner = ownerCredentials()
  const title = `E2E встреча ${Date.now()}`
  const guestEmail = `guest-${Date.now()}@example.com`
  await createEventType(request, title)

  await page.goto('/')
  await page.getByRole('button', { name: 'Записаться' }).click()
  await page.getByText(title, { exact: true }).locator('..').getByRole('button', { name: 'Выбрать' }).click()

  const dateCard = page.getByRole('heading', { name: 'Выберите дату' }).locator('..')
  await dateCard.getByRole('button').nth(1).click()

  const slotCard = page.getByRole('heading', { name: 'Свободное время' }).locator('..')
  await slotCard.getByRole('button', { name: /^\d{2}:\d{2}$/, disabled: false }).first().click()
  await page.getByRole('button', { name: 'Продолжить' }).click()

  await page.getByLabel('Имя').fill('Гость E2E')
  await page.getByLabel('Email').fill(guestEmail)
  await page.getByRole('button', { name: 'Подтвердить запись' }).click()
  await expect(page.getByText('Бронь подтверждена. До встречи!')).toBeVisible()

  await page.getByRole('link', { name: 'Предстоящие события' }).click()
  await page.getByLabel('Логин').fill(owner.login)
  await page.getByLabel('Пароль').fill(owner.password)
  await page.getByRole('button', { name: 'Войти' }).click()
  await expect(page.getByText(guestEmail, { exact: true })).toBeVisible()
})
