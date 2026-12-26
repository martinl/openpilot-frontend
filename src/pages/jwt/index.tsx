import { createMemo, createResource, createSignal, onCleanup, Show, type Component } from 'solid-js'
import { Navigate } from '@solidjs/router'

import { isSignedIn } from '~/api/auth/client'
import { API_URL } from '~/api/config'
import { getApiJwt } from '~/api/profile'
import Button from '~/components/material/Button'
import Icon from '~/components/material/Icon'
import IconButton from '~/components/material/IconButton'
import TopAppBar from '~/components/material/TopAppBar'

const COPIED_TIMEOUT_MS = 2000

const maskToken = (token: string): string => {
  if (token.length <= 20) return '•'.repeat(Math.max(token.length, 16))
  return `${token.slice(0, 12)}${'•'.repeat(24)}${token.slice(-8)}`
}

const JwtPage: Component = () => {
  const [data, { refetch }] = createResource(() => (isSignedIn() ? true : undefined), getApiJwt)
  const [revealed, setRevealed] = createSignal(false)
  const [copiedJwt, setCopiedJwt] = createSignal(false)
  const [copiedCurl, setCopiedCurl] = createSignal(false)
  const [copyError, setCopyError] = createSignal<string | null>(null)

  let jwtTimer: ReturnType<typeof setTimeout> | undefined
  let curlTimer: ReturnType<typeof setTimeout> | undefined

  onCleanup(() => {
    if (jwtTimer) clearTimeout(jwtTimer)
    if (curlTimer) clearTimeout(curlTimer)
  })

  const token = () => data()?.jwt ?? ''
  const displayedToken = createMemo(() => {
    const t = token()
    if (!t) return ''
    return revealed() ? t : maskToken(t)
  })

  const apiBase = () => API_URL.replace(/\/$/, '')
  const openApiUrl = () => `${apiBase()}/`
  const curlCommand = (rawToken: string) => `curl -H 'Authorization: JWT ${rawToken}' ${apiBase()}/v1/me`
  const displayedCurl = createMemo(() => curlCommand(revealed() && token() ? token() : '<token>'))

  const handleRefresh = () => {
    setCopiedJwt(false)
    setCopiedCurl(false)
    setCopyError(null)
    void refetch()
  }

  const copyText = async (value: string, kind: 'jwt' | 'curl') => {
    setCopyError(null)
    try {
      await navigator.clipboard.writeText(value)
      if (kind === 'jwt') {
        setCopiedJwt(true)
        if (jwtTimer) clearTimeout(jwtTimer)
        jwtTimer = setTimeout(() => setCopiedJwt(false), COPIED_TIMEOUT_MS)
      } else {
        setCopiedCurl(true)
        if (curlTimer) clearTimeout(curlTimer)
        curlTimer = setTimeout(() => setCopiedCurl(false), COPIED_TIMEOUT_MS)
      }
    } catch {
      setCopyError('Could not copy to clipboard. Reveal the token and copy it manually.')
    }
  }

  return (
    <Show when={isSignedIn()} fallback={<Navigate href="/login?next=/jwt" />}>
      <div class="min-h-screen bg-background text-on-background">
        <TopAppBar
          leading={<IconButton name="arrow_back" href="/" />}
          trailing={<IconButton name="refresh" onClick={handleRefresh} title="Refresh 24h Token" disabled={data.loading} />}
        >
          API Token
        </TopAppBar>

        <main class="mx-auto flex max-w-2xl flex-col gap-6 px-4 pb-10">
          <div class="flex items-start gap-3 rounded-xl bg-surface-container p-4 text-sm text-on-surface-variant">
            <Icon name="info" class="mt-0.5 shrink-0 text-primary" size="20" />
            <p class="leading-5">
              This JWT expires in <strong class="font-medium text-on-surface">24 hours</strong> and grants{' '}
              <strong class="font-medium text-on-surface">full access to your account</strong>. Do not share it or commit it to source
              control.
            </p>
          </div>

          <section class="flex flex-col gap-4 rounded-xl bg-surface-container p-5">
            <div class="flex items-center justify-between gap-2">
              <div class="flex items-center gap-2">
                <Icon name="key" class="text-primary" size="20" />
                <h2 class="text-md font-medium text-on-surface">24-hour API JWT</h2>
              </div>
              <Button color="text" leading={<Icon name="refresh" size="20" />} onClick={handleRefresh} disabled={data.loading}>
                Refresh Token
              </Button>
            </div>

            <Show when={data.loading && !token()}>
              <div class="flex items-center gap-2 py-4 text-sm text-on-surface-variant">
                <Icon name="progress_activity" class="animate-spin" size="20" />
                Generating token...
              </div>
            </Show>

            <Show when={data.error}>
              <div class="flex items-center gap-3 rounded-lg bg-error-container p-3 text-sm text-on-error-container">
                <Icon name="error" class="shrink-0" size="20" />
                <span class="min-w-0 flex-1">
                  Failed to fetch API JWT: {data.error instanceof Error ? data.error.message : String(data.error)}
                </span>
              </div>
            </Show>

            <Show when={token()}>
              <div class="flex flex-col gap-3">
                <div class="flex items-start gap-2 rounded-lg bg-surface-container-lowest p-3">
                  <code data-testid="jwt-preview" class="min-w-0 flex-1 select-all break-all font-mono text-xs leading-5 text-on-surface">
                    {displayedToken()}
                  </code>
                  <IconButton
                    name={revealed() ? 'visibility_off' : 'visibility'}
                    onClick={() => setRevealed((v) => !v)}
                    title={revealed() ? 'Hide token' : 'Reveal token'}
                    aria-label={revealed() ? 'Hide token' : 'Reveal token'}
                    class="shrink-0"
                  />
                </div>

                <div class="flex flex-wrap items-center gap-3">
                  <Button
                    leading={<Icon name={copiedJwt() ? 'check' : 'file_copy'} size="20" />}
                    onClick={() => void copyText(token(), 'jwt')}
                  >
                    {copiedJwt() ? 'Copied' : 'Copy JWT'}
                  </Button>
                  <Button
                    color="secondary"
                    href={openApiUrl()}
                    target="_blank"
                    rel="noreferrer"
                    trailing={<Icon name="open_in_new" size="20" />}
                  >
                    Open API Docs
                  </Button>
                </div>

                <Show when={copyError()}>
                  <p class="text-xs text-error">{copyError()}</p>
                </Show>
              </div>
            </Show>
          </section>

          <section class="flex flex-col gap-3 rounded-xl bg-surface-container p-5">
            <div class="flex items-center justify-between gap-2">
              <h2 class="text-md font-medium text-on-surface">Example curl request</h2>
              <Show when={token()}>
                <Button
                  color="text"
                  leading={<Icon name={copiedCurl() ? 'check' : 'file_copy'} size="20" />}
                  onClick={() => void copyText(curlCommand(token()), 'curl')}
                >
                  {copiedCurl() ? 'Copied' : 'Copy curl'}
                </Button>
              </Show>
            </div>
            <pre class="overflow-x-auto rounded-lg bg-surface-container-lowest p-3 font-mono text-xs leading-5 text-on-surface">
              <code>{displayedCurl()}</code>
            </pre>
            <p class="text-xs text-on-surface-variant">
              Use this token in the <strong class="font-medium text-on-surface">Authorize</strong> dialog of the{' '}
              <a class="text-primary underline underline-offset-2" href={openApiUrl()} target="_blank" rel="noreferrer">
                interactive OpenAPI docs
              </a>
              .
            </p>
          </section>
        </main>
      </div>
    </Show>
  )
}

export default JwtPage
