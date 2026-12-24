import { fetcher } from '.'
import { API_URL } from './config'
import type { ApiDevice } from './types'

export interface AdminUser {
  id: string
  github_id?: string
  name: string
  email?: string
  superuser: boolean
  created_at: string
  updated_at: string
}

export interface AdminStats {
  total_users: number
  total_devices: number
  online_devices: number
  total_routes: number
  total_meters: number
  total_storage_bytes: number
  pending_ingest_jobs: number
}

export interface QlogEvent {
  index: number
  type: string
  log_mono_time: number
  valid: boolean
  text: string
}

export interface QlogResponse {
  fullname: string
  segment: number
  truncated_stream: boolean
  total_messages: number
  event_types: string[]
  event_counts: Record<string, number>
  selected_event?: string
  matched_count: number
  limit: number
  offset: number
  events: QlogEvent[]
}

export interface RouteSegment {
  segment?: number
  number?: number
  has_coords: boolean
  has_events: boolean
  has_sprite: boolean
  has_gps: boolean
  qcam_duration_sec?: number
}

export interface DeviceLog {
  id: string
  dongle_id: string
  kind: string
  raw_key: string
  unlog_key?: string
  recorded_at?: string
  created_at: string
}

export interface QlogParams {
  segment?: number
  event?: string
  limit?: number
  offset?: number
}

// Superuser admin endpoints (require profile.superuser === true)
export const getAdminUsers = () => fetcher<AdminUser[]>('/v1/admin/users')

export const getAdminDevices = () => fetcher<ApiDevice[]>('/v1/admin/devices')

export const getAdminStats = () => fetcher<AdminStats>('/v1/admin/stats')

export const getAdminCloudlogs = (dongleId?: string) => {
  const qs = dongleId ? `?${new URLSearchParams({ dongle_id: dongleId }).toString()}` : ''
  return fetcher<Record<string, unknown[]>>(`/v1/admin/cloudlogs${qs}`)
}

// Self-admin endpoints (owner / shared viewer / superuser)
export const getRouteQlog = (routeName: string, params: QlogParams = {}) => {
  const query = new URLSearchParams()
  if (params.segment !== undefined) query.set('segment', String(params.segment))
  if (params.event) query.set('event', params.event)
  if (params.limit !== undefined) query.set('limit', String(params.limit))
  if (params.offset !== undefined) query.set('offset', String(params.offset))
  const qs = query.toString()
  return fetcher<QlogResponse>(`/v1/route/${routeName}/qlog${qs ? `?${qs}` : ''}`)
}

export const getRouteSegments = (routeName: string) => fetcher<RouteSegment[]>(`/v1/route/${routeName}/segments`)

export const getDeviceBootlogs = (dongleId: string) => fetcher<DeviceLog[]>(`/v1/devices/${dongleId}/bootlogs`)

export const getBootlogUrl = (dongleId: string, file: string) =>
  `${API_URL}/connectdata/bootlog/${encodeURIComponent(dongleId)}/${encodeURIComponent(file)}`

export const getDeviceCloudlogs = (dongleId: string) => fetcher<unknown[]>(`/v1/devices/${dongleId}/cloudlogs`)

export const setDeviceFirehose = (dongleId: string, firehose: boolean) =>
  fetcher<{ dongle_id: string; firehose: boolean }>(`/v1/devices/${dongleId}/firehose`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ firehose }),
  })

export const deleteRoute = (dongleId: string, routeId: string) =>
  fetcher<{ deleted_objects: number }>(`/connectdata/delete/${encodeURIComponent(dongleId)}/${encodeURIComponent(routeId)}`, {
    method: 'DELETE',
  })

export const deleteDeviceData = (dongleId: string) =>
  fetcher<{ deleted_objects: number }>(`/connectdata/delete/${encodeURIComponent(dongleId)}`, {
    method: 'DELETE',
  })
