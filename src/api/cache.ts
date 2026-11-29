const CACHE_NAME = 'openpilot-route-data-v1'

async function openCache(): Promise<Cache | null> {
  try {
    return await caches.open(CACHE_NAME)
  } catch {
    return null
  }
}

// The `sig` query parameter rotates every ~24h, so it must not be part of the
// cache key or every token refresh would re-download all route-derived files.
export function cacheKey(url: string): string {
  try {
    const parsed = new URL(url)
    parsed.searchParams.delete('sig')
    return parsed.toString()
  } catch {
    return url
  }
}

// Route-derived files (events.json, coords.json, sprite.jpg) are immutable
// per URL — once uploaded, segment data never changes. Cache-first on 2xx
// responses; fall back to plain fetch if the Cache API is unavailable
// (non-secure contexts) or throws.
export async function cachedFetch(url: string): Promise<Response> {
  const key = cacheKey(url)
  const cache = await openCache()
  if (cache) {
    const hit = await cache.match(key).catch(() => undefined)
    if (hit) return hit
  }
  const response = await fetch(url)
  if (cache && response.ok) {
    void cache.put(key, response.clone()).catch(() => {})
  }
  return response
}
