export function ownerCredentials() {
  const login = process.env.OWNER_LOGIN
  const password = process.env.OWNER_PASSWORD
  if (!login || !password) {
    throw new Error('Задайте переменные окружения OWNER_LOGIN и OWNER_PASSWORD для браузерных тестов')
  }
  return { login, password }
}
