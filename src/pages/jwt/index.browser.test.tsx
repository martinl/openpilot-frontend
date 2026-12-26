import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { fireEvent, render, waitFor } from '@solidjs/testing-library'
import { createMemoryHistory, MemoryRouter } from '@solidjs/router'
import { QueryClientProvider } from '@tanstack/solid-query'

import { setAccessToken, signOut } from '~/api/auth/client'
import { API_URL } from '~/api/config'
import { getAppQueryClient } from '~/api/query-client'
import { AppLayout, Routes } from '~/App'

const SAMPLE_JWT = 'mock-jwt-initial-0123456789abcdef'
const REFRESHED_JWT = 'mock-jwt-refreshed-0123456789abcdef'

const renderAt = (location: string) => {
  const history = createMemoryHistory()
  history.set({ value: location, scroll: false, replace: true })
  const result = render(() => (
    <QueryClientProvider client={getAppQueryClient()}>
      <MemoryRouter root={AppLayout} history={history}>
        <Routes />
      </MemoryRouter>
    </QueryClientProvider>
  ))
  return { ...result, history }
}

beforeEach(() => {
  signOut()
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('/jwt page', () => {
  test('redirects signed-out user to /login?next=/jwt', async () => {
    const { findByText, history } = renderAt('/jwt')
    expect(await findByText('Sign in with GitHub')).toBeTruthy()
    expect(history.get()).toBe('/login?next=/jwt')
  })

  test('displays masked token, toggles visibility, copies raw JWT, links OpenAPI docs, and refreshes', async () => {
    setAccessToken('session-token-123')
    let calls = 0
    vi.spyOn(window, 'fetch').mockImplementation(async (input: RequestInfo | URL) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url
      if (url.endsWith('/v1/me/jwt')) {
        calls += 1
        const jwt = calls === 1 ? SAMPLE_JWT : REFRESHED_JWT
        return new Response(JSON.stringify({ jwt }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      }
      return new Response('{}', { status: 404, headers: { 'Content-Type': 'application/json' } })
    })

    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText },
    })

    const { findByTestId, findByText, getByLabelText, getByRole } = renderAt('/jwt')

    const preview = await findByTestId('jwt-preview')
    expect(preview.textContent).not.toBe(SAMPLE_JWT)
    expect(preview.textContent).toContain('•')

    // Reveal token
    fireEvent.click(getByLabelText('Reveal token'))
    expect(preview.textContent).toBe(SAMPLE_JWT)

    // Copy raw JWT
    fireEvent.click(await findByText('Copy JWT'))
    await waitFor(() => expect(writeText).toHaveBeenCalledWith(SAMPLE_JWT))
    expect(await findByText('Copied')).toBeTruthy()

    // OpenAPI docs link
    const docsLink = getByRole('link', { name: /Open API Docs/i }) as HTMLAnchorElement
    expect(docsLink.getAttribute('href')).toBe(`${API_URL.replace(/\/$/, '')}/`)

    // Refresh token
    fireEvent.click(await findByText('Refresh Token'))
    await waitFor(() => expect(preview.textContent).toBe(REFRESHED_JWT))
    expect(calls).toBe(2)
  })
})
