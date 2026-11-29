import { describe, expect, test } from 'vitest'
import { cacheKey } from './cache'
import { routeAssetUrl } from './route-assets'

describe('routeAssetUrl', () => {
  const url = 'https://api.example.com/connectdata/abc/abc_000000ef--6ccbe112ab'

  test('appends the encoded signature when present', () => {
    expect(routeAssetUrl({ url, share_sig: 'a.b+c' }, 3, 'events.json')).toBe(`${url}/3/events.json?sig=a.b%2Bc`)
  })

  test('returns the plain url when there is no signature', () => {
    expect(routeAssetUrl({ url, share_sig: '' }, 0, 'sprite.jpg')).toBe(`${url}/0/sprite.jpg`)
    expect(routeAssetUrl({ url }, 0, 'coords.json')).toBe(`${url}/0/coords.json`)
  })
})

describe('cacheKey', () => {
  test('strips the sig parameter so rotating tokens share one cache entry', () => {
    expect(cacheKey('https://api.example.com/x/0/events.json?sig=one')).toBe('https://api.example.com/x/0/events.json')
    expect(cacheKey('https://api.example.com/x/0/events.json?sig=two')).toBe('https://api.example.com/x/0/events.json')
  })

  test('keeps other query parameters and tolerates relative urls', () => {
    expect(cacheKey('https://api.example.com/x?a=1&sig=t')).toBe('https://api.example.com/x?a=1')
    expect(cacheKey('/relative/path?sig=t')).toBe('/relative/path?sig=t')
  })
})
