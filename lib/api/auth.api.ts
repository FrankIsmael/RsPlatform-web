const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001'

export interface AuthCredentials {
  email: string
  password: string
}

export interface AuthResponse {
  token: string
  user: {
    id: string
    email: string
    role: string
  }
}

// Mock response — replace with real API data when ready
const MOCK_RESPONSE: AuthResponse = {
  token: 'mock-jwt-token',
  user: { id: '1', email: 'test@habita.com', role: 'USER' },
}

export async function login(credentials: AuthCredentials): Promise<AuthResponse> {
  // TODO: uncomment when API is ready
  // const res = await fetch(`${API_URL}/auth/login`, {
  //   method: 'POST',
  //   headers: { 'Content-Type': 'application/json' },
  //   body: JSON.stringify(credentials),
  //   credentials: 'include', // httpOnly cookie
  // })
  // if (!res.ok) throw new Error('Invalid credentials')
  // return res.json()

  void API_URL // used when real fetch is enabled
  await new Promise((resolve) => setTimeout(resolve, 800))
  return MOCK_RESPONSE
}

export async function register(credentials: AuthCredentials): Promise<AuthResponse> {
  // TODO: uncomment when API is ready
  // const res = await fetch(`${API_URL}/auth/register`, {
  //   method: 'POST',
  //   headers: { 'Content-Type': 'application/json' },
  //   body: JSON.stringify(credentials),
  //   credentials: 'include',
  // })
  // if (!res.ok) throw new Error('Registration failed')
  // return res.json()

  void API_URL
  await new Promise((resolve) => setTimeout(resolve, 800))
  return MOCK_RESPONSE
}
