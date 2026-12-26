import { describe, expect, test } from 'vitest'

import { validateRedirectPath } from './client'

describe('validateRedirectPath', () => {
  test('accepts safe relative paths', () => {
    expect(validateRedirectPath('/jwt')).toBe('/jwt')
    expect(validateRedirectPath('/jwt?foo=bar')).toBe('/jwt?foo=bar')
    expect(validateRedirectPath('/')).toBe('/')
  })

  test('rejects unsafe or empty paths', () => {
    expect(validateRedirectPath(null)).toBeNull()
    expect(validateRedirectPath(undefined)).toBeNull()
    expect(validateRedirectPath('')).toBeNull()
    expect(validateRedirectPath('jwt')).toBeNull()
    expect(validateRedirectPath('//evil.com/jwt')).toBeNull()
    expect(validateRedirectPath('https://evil.com/jwt')).toBeNull()
    expect(validateRedirectPath('/jwt\\evil')).toBeNull()
    expect(validateRedirectPath('/jwt\nHeader: value')).toBeNull()
  })
})
