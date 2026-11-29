import type { Route, RouteInfo, RouteShareSignature } from '~/api/types'

import { fetcher } from '.'
import { API_URL } from './config'

export const parseRouteName = (routeName: string): RouteInfo => {
  const [dongleId, routeId] = routeName.split('|')
  return { dongleId, routeId }
}

export const getRoute = (routeName: Route['fullname']) => fetcher<Route>(`/v1/route/${routeName}/`)

export const getRouteShareSignature = (routeName: string) => fetcher<RouteShareSignature>(`/v1/route/${routeName}/share_signature`)

const signatureCache = new Map<string, Promise<RouteShareSignature | null>>()

// Returns a copy of `route` with `share_sig` populated, fetching `/share_signature`
// at most once per route when the route object came from an endpoint (e.g. getRoute)
// that omits `share_sig`. Failed/empty lookups are evicted so retries can recover.
export const ensureRouteSig = async (route: Route): Promise<Route> => {
  if (route.share_sig) return route

  let pending = signatureCache.get(route.fullname)
  if (!pending) {
    pending = getRouteShareSignature(route.fullname)
      .then((sig) => (sig?.sig ? sig : null))
      .catch(() => null)
      .then((sig) => {
        if (!sig) signatureCache.delete(route.fullname)
        return sig
      })
    signatureCache.set(route.fullname, pending)
  }

  const sig = await pending
  return sig ? { ...route, share_sig: sig.sig, share_exp: sig.exp } : route
}

export const createQCameraStreamUrl = (routeName: Route['fullname'], signature: RouteShareSignature): string =>
  `${API_URL}/v1/route/${routeName}/qcamera.m3u8?${new URLSearchParams(signature).toString()}`

export const getQCameraStreamUrl = (routeName: Route['fullname']) =>
  getRouteShareSignature(routeName)
    .then((signature) => createQCameraStreamUrl(routeName, signature))
    .catch(() => undefined)

export const setRoutePublic = (routeName: string, isPublic: boolean): Promise<Route> =>
  fetcher<Route>(`/v1/route/${routeName}/`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ is_public: isPublic }),
  })

export const getPreservedRoutes = (dongleId: string): Promise<Route[]> =>
  fetcher<Route[]>(`/v1/devices/${dongleId}/routes/preserved`).catch(() => [])

export const setRoutePreserved = (routeName: string, preserved: boolean): Promise<Route> =>
  fetcher<Route>(`/v1/route/${routeName}/preserve`, { method: preserved ? 'POST' : 'DELETE' })
