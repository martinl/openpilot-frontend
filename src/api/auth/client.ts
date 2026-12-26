import { createSignal, type Accessor } from 'solid-js'

import { API_URL } from '../config'

const AUTH_KEY = 'ai.comma.api.authorization'
const POST_LOGIN_REDIRECT_KEY = 'connect:postLoginRedirect'

export function validateRedirectPath(path: string | null | undefined): string | null {
  if (!path || !path.startsWith('/') || path.startsWith('//')) return null
  if (path.includes('\\') || path.includes('\r') || path.includes('\n')) return null
  return path
}

export function setPostLoginRedirect(path: string | null | undefined): void {
  if (typeof sessionStorage === 'undefined') return
  const valid = validateRedirectPath(path)
  if (valid) {
    sessionStorage.setItem(POST_LOGIN_REDIRECT_KEY, valid)
  } else {
    sessionStorage.removeItem(POST_LOGIN_REDIRECT_KEY)
  }
}

export function consumePostLoginRedirect(): string | null {
  if (typeof sessionStorage === 'undefined') return null
  const raw = sessionStorage.getItem(POST_LOGIN_REDIRECT_KEY)
  sessionStorage.removeItem(POST_LOGIN_REDIRECT_KEY)
  return validateRedirectPath(raw)
}

let initialized = false
const [_accessToken, _setAccessToken] = createSignal<string | null>(null)

export async function refreshAccessToken(code: string, provider: string): Promise<void> {
  try {
    const resp = await fetch(`${API_URL}/v2/auth/`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({ code, provider }),
    })

    if (!resp.ok) {
      throw new Error(`${resp.status}: ${await resp.text()}`)
    }

    // TODO: validate response
    const json = (await resp.json()) as Record<string, string>
    if (!json.access_token) {
      throw new Error('unknown error')
    }

    setAccessToken(json.access_token)
  } catch (e) {
    throw new Error('Could not exchange oauth code for access token', { cause: e })
  }
}

export const accessToken: Accessor<string | null> = () => {
  if (!initialized) {
    initialized = true
    _setAccessToken(localStorage.getItem(AUTH_KEY))
  }
  return _accessToken()
}

export function setAccessToken(token: string | null): void {
  _setAccessToken(token)
  if (token === null) {
    localStorage.removeItem(AUTH_KEY)
  } else {
    localStorage.setItem(AUTH_KEY, token)
  }
}

export function isSignedIn(): boolean {
  return !!accessToken()
}

export function signOut(): void {
  const token = accessToken()
  setAccessToken(null)
  const headers: Record<string, string> = token ? { Authorization: `JWT ${token}` } : {}
  void fetch(`${API_URL}/auth/logout`, {
    method: 'POST',
    credentials: 'include',
    headers,
  }).catch(() => {})
}
