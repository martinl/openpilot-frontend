import type { Route } from './types'

// Builds the URL of a route-derived file (coords.json, events.json, sprite.jpg).
// The signature is sent as a query parameter (not an Authorization header) so
// web workers, which cannot read localStorage, can fetch these files and
// cross-origin requests avoid a CORS preflight.
export const routeAssetUrl = (route: Pick<Route, 'url' | 'share_sig'>, segment: number, file: string): string => {
  const base = `${route.url}/${segment}/${file}`
  return route.share_sig ? `${base}?sig=${encodeURIComponent(route.share_sig)}` : base
}
