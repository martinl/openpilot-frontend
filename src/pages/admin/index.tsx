import { createMemo, createResource, createSignal, For, Match, Show, Switch, type Component, type VoidComponent } from 'solid-js'
import { A, Navigate } from '@solidjs/router'
import clsx from 'clsx'

import { getAdminCloudlogs, getAdminDevices, getAdminStats, getAdminUsers } from '~/api/admin'
import { isSignedIn } from '~/api/auth/client'
import { getProfile } from '~/api/profile'
import Icon from '~/components/material/Icon'
import IconButton from '~/components/material/IconButton'
import TopAppBar from '~/components/material/TopAppBar'
import { formatDistance } from '~/utils/format'

type Tab = 'stats' | 'users' | 'devices' | 'cloudlogs'

const TABS: { id: Tab; label: string }[] = [
  { id: 'stats', label: 'Overview' },
  { id: 'users', label: 'Users' },
  { id: 'devices', label: 'Devices' },
  { id: 'cloudlogs', label: 'Cloudlogs' },
]

const METERS_PER_MILE = 1609.344

const formatBytes = (bytes: number): string => {
  if (!Number.isFinite(bytes) || bytes < 1024) return `${Math.max(0, Math.round(bytes || 0))} B`
  const units = ['KB', 'MB', 'GB', 'TB']
  let value = bytes / 1024
  let idx = 0
  while (value >= 1024 && idx < units.length - 1) {
    value /= 1024
    idx++
  }
  return `${value.toFixed(1)} ${units[idx]}`
}

const isOnline = (lastPing: number): boolean => !!lastPing && lastPing >= Math.floor(Date.now() / 1000) - 120

const StatCard: VoidComponent<{ label: string; value: string | number }> = (props) => (
  <div class="rounded-lg bg-surface-container p-4">
    <div class="text-xs uppercase tracking-wide text-on-surface-variant">{props.label}</div>
    <div class="mt-1 font-mono text-2xl font-semibold text-on-surface">{props.value}</div>
  </div>
)

const AdminPage: Component = () => {
  const [profile] = createResource(() => (isSignedIn() ? true : undefined), getProfile)
  const [tab, setTab] = createSignal<Tab>('stats')
  const [query, setQuery] = createSignal('')
  const [dongleFilter, setDongleFilter] = createSignal('')

  const allowed = () => !!profile()?.superuser

  const [stats, { refetch: refetchStats }] = createResource(() => (allowed() && tab() === 'stats' ? true : undefined), getAdminStats)
  const [users, { refetch: refetchUsers }] = createResource(() => (allowed() && tab() === 'users' ? true : undefined), getAdminUsers)
  const [devices, { refetch: refetchDevices }] = createResource(
    () => (allowed() && tab() === 'devices' ? true : undefined),
    getAdminDevices,
  )
  const [cloudlogs, { refetch: refetchCloudlogs }] = createResource(
    () => (allowed() && tab() === 'cloudlogs' ? dongleFilter().trim() || '' : undefined),
    (id) => getAdminCloudlogs(id || undefined),
  )

  const filteredUsers = createMemo(() => {
    const q = query().trim().toLowerCase()
    const list = users() ?? []
    if (!q) return list
    return list.filter((u) => [u.name, u.email, u.id, u.github_id].some((v) => v?.toLowerCase().includes(q)))
  })

  const filteredDevices = createMemo(() => {
    const q = query().trim().toLowerCase()
    const list = devices() ?? []
    if (!q) return list
    return list.filter((d) =>
      [d.dongle_id, d.alias, d.serial, d.device_type, d.openpilot_version].some((v) => v?.toLowerCase().includes(q)),
    )
  })

  const cloudlogEntries = createMemo(() => Object.entries(cloudlogs() ?? {}))

  const refresh = () => {
    if (tab() === 'stats') void refetchStats()
    else if (tab() === 'users') void refetchUsers()
    else if (tab() === 'devices') void refetchDevices()
    else void refetchCloudlogs()
  }

  return (
    <Show when={isSignedIn()} fallback={<Navigate href="/login" />}>
      <div class="min-h-screen bg-background text-on-background">
        <TopAppBar
          leading={<IconButton name="arrow_back" href="/" />}
          trailing={<IconButton name="refresh" onClick={refresh} title="Refresh" />}
        >
          Admin
        </TopAppBar>

        <main class="mx-auto max-w-6xl px-4 pb-10">
          <Show
            when={!profile.loading}
            fallback={
              <div class="flex items-center gap-2 py-8 text-sm text-on-surface-variant">
                <Icon name="progress_activity" class="animate-spin" size="20" />
                Loading...
              </div>
            }
          >
            <Show
              when={allowed()}
              fallback={
                <div class="mt-8 rounded-lg bg-surface-container p-6 text-center">
                  <Icon name="person_off" class="mx-auto mb-2 text-error" size="40" />
                  <p class="text-md font-medium">Superuser access required</p>
                  <p class="mt-1 text-sm text-on-surface-variant">Your account does not have permission to view admin endpoints.</p>
                </div>
              }
            >
              <div class="mb-4 flex flex-wrap gap-2 border-b border-surface-container-high pb-3">
                <For each={TABS}>
                  {(t) => (
                    <button
                      type="button"
                      onClick={() => {
                        setTab(t.id)
                        setQuery('')
                      }}
                      class={clsx(
                        'rounded-lg px-3 py-1.5 text-sm transition-colors',
                        tab() === t.id
                          ? 'bg-primary text-on-primary font-medium'
                          : 'bg-surface-container text-on-surface-variant hover:bg-surface-container-high',
                      )}
                    >
                      {t.label}
                    </button>
                  )}
                </For>
              </div>

              <Switch>
                <Match when={tab() === 'stats'}>
                  <Show
                    when={stats()}
                    fallback={
                      <Show when={stats.error} fallback={<div class="py-8 text-sm text-on-surface-variant">Loading stats...</div>}>
                        <div class="rounded-lg bg-error-container p-4 text-sm text-on-error-container">
                          Failed to load stats: {String(stats.error)}
                        </div>
                      </Show>
                    }
                  >
                    {(s) => (
                      <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                        <StatCard label="Users" value={s().total_users} />
                        <StatCard label="Devices" value={s().total_devices} />
                        <StatCard label="Online devices" value={s().online_devices} />
                        <StatCard label="Routes" value={s().total_routes} />
                        <StatCard label="Total distance" value={formatDistance(s().total_meters / METERS_PER_MILE) ?? '—'} />
                        <StatCard label="Storage used" value={formatBytes(s().total_storage_bytes)} />
                        <StatCard label="Pending ingest jobs" value={s().pending_ingest_jobs} />
                      </div>
                    )}
                  </Show>
                </Match>

                <Match when={tab() === 'users'}>
                  <div class="mb-3">
                    <input
                      type="search"
                      value={query()}
                      onInput={(e) => setQuery(e.currentTarget.value)}
                      placeholder="Filter users by name, email, or id..."
                      class="w-full max-w-md rounded-lg bg-surface-container px-3 py-2 text-sm text-on-surface outline-none focus:ring-2 focus:ring-primary"
                    />
                  </div>
                  <Show when={users.error}>
                    <div class="rounded-lg bg-error-container p-4 text-sm text-on-error-container">
                      Failed to load users: {String(users.error)}
                    </div>
                  </Show>
                  <div class="overflow-x-auto rounded-lg bg-surface-container">
                    <table class="w-full text-left text-sm">
                      <thead class="border-b border-surface-container-high text-xs uppercase text-on-surface-variant">
                        <tr>
                          <th class="px-4 py-2.5">Name</th>
                          <th class="px-4 py-2.5">Email</th>
                          <th class="px-4 py-2.5">ID</th>
                          <th class="px-4 py-2.5">Role</th>
                          <th class="px-4 py-2.5">Created</th>
                        </tr>
                      </thead>
                      <tbody>
                        <For each={filteredUsers()}>
                          {(user) => (
                            <tr class="border-b border-surface-container-high last:border-0">
                              <td class="px-4 py-2.5 font-medium">{user.name || '—'}</td>
                              <td class="px-4 py-2.5 text-on-surface-variant">{user.email || '—'}</td>
                              <td class="px-4 py-2.5 font-mono text-xs">{user.id}</td>
                              <td class="px-4 py-2.5">{user.superuser ? 'superuser' : 'user'}</td>
                              <td class="px-4 py-2.5 text-xs text-on-surface-variant">{user.created_at}</td>
                            </tr>
                          )}
                        </For>
                      </tbody>
                    </table>
                  </div>
                </Match>

                <Match when={tab() === 'devices'}>
                  <div class="mb-3">
                    <input
                      type="search"
                      value={query()}
                      onInput={(e) => setQuery(e.currentTarget.value)}
                      placeholder="Filter devices by dongle ID, alias, or version..."
                      class="w-full max-w-md rounded-lg bg-surface-container px-3 py-2 text-sm text-on-surface outline-none focus:ring-2 focus:ring-primary"
                    />
                  </div>
                  <Show when={devices.error}>
                    <div class="rounded-lg bg-error-container p-4 text-sm text-on-error-container">
                      Failed to load devices: {String(devices.error)}
                    </div>
                  </Show>
                  <div class="overflow-x-auto rounded-lg bg-surface-container">
                    <table class="w-full text-left text-sm">
                      <thead class="border-b border-surface-container-high text-xs uppercase text-on-surface-variant">
                        <tr>
                          <th class="px-4 py-2.5">Dongle ID</th>
                          <th class="px-4 py-2.5">Alias</th>
                          <th class="px-4 py-2.5">Status</th>
                          <th class="px-4 py-2.5">Type</th>
                          <th class="px-4 py-2.5">Version</th>
                        </tr>
                      </thead>
                      <tbody>
                        <For each={filteredDevices()}>
                          {(dev) => (
                            <tr class="border-b border-surface-container-high last:border-0 hover:bg-surface-container-high/50">
                              <td class="px-4 py-2.5 font-mono text-xs">
                                <A href={`/${dev.dongle_id}`} class="text-primary hover:underline">
                                  {dev.dongle_id}
                                </A>
                              </td>
                              <td class="px-4 py-2.5">{dev.alias || '—'}</td>
                              <td class="px-4 py-2.5">
                                <span
                                  class={clsx(
                                    'inline-flex items-center gap-1.5 text-xs',
                                    isOnline(dev.last_athena_ping) ? 'text-green-400' : 'text-on-surface-variant',
                                  )}
                                >
                                  <span
                                    class={clsx('size-1.5 rounded-full', isOnline(dev.last_athena_ping) ? 'bg-green-400' : 'bg-gray-400')}
                                  />
                                  {isOnline(dev.last_athena_ping) ? 'online' : 'offline'}
                                </span>
                              </td>
                              <td class="px-4 py-2.5 text-xs text-on-surface-variant">{dev.device_type || '—'}</td>
                              <td class="px-4 py-2.5 font-mono text-xs text-on-surface-variant">{dev.openpilot_version || '—'}</td>
                            </tr>
                          )}
                        </For>
                      </tbody>
                    </table>
                  </div>
                </Match>

                <Match when={tab() === 'cloudlogs'}>
                  <div class="mb-3 flex items-center gap-2">
                    <input
                      type="search"
                      value={dongleFilter()}
                      onInput={(e) => setDongleFilter(e.currentTarget.value)}
                      placeholder="Optional dongle ID filter..."
                      class="w-full max-w-md rounded-lg bg-surface-container px-3 py-2 font-mono text-sm text-on-surface outline-none focus:ring-2 focus:ring-primary"
                    />
                  </div>
                  <Show when={cloudlogs.error}>
                    <div class="rounded-lg bg-error-container p-4 text-sm text-on-error-container">
                      Failed to load cloudlogs: {String(cloudlogs.error)}
                    </div>
                  </Show>
                  <Show
                    when={cloudlogEntries().length > 0}
                    fallback={<div class="rounded-lg bg-surface-container p-4 text-sm text-on-surface-variant">No cloudlogs found.</div>}
                  >
                    <div class="flex flex-col gap-3">
                      <For each={cloudlogEntries()}>
                        {([dongleId, entries]) => (
                          <div class="rounded-lg bg-surface-container p-4">
                            <div class="mb-2 flex items-center justify-between">
                              <A href={`/${dongleId}`} class="font-mono text-sm text-primary hover:underline">
                                {dongleId}
                              </A>
                              <span class="text-xs text-on-surface-variant">{entries.length} entries</span>
                            </div>
                            <pre class="max-h-72 overflow-auto rounded bg-surface-container-lowest p-3 font-mono text-xs text-on-surface">
                              {JSON.stringify(entries, null, 2)}
                            </pre>
                          </div>
                        )}
                      </For>
                    </div>
                  </Show>
                </Match>
              </Switch>
            </Show>
          </Show>
        </main>
      </div>
    </Show>
  )
}

export default AdminPage
