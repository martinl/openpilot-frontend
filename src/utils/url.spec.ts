import { describe, expect, test } from 'vitest'

import { safeHttpUrl } from './url'

describe('safeHttpUrl', () => {
  test('accepts valid http and https URLs without adding a trailing slash', () => {
    expect(safeHttpUrl('https://api.example.com')).toBe('https://api.example.com')
    expect(safeHttpUrl('http://localhost:3112')).toBe('http://localhost:3112')
    expect(safeHttpUrl('https://github.com/commaai/openpilot.git')).toBe('https://github.com/commaai/openpilot.git')
  })

  test('trims surrounding whitespace', () => {
    expect(safeHttpUrl('  https://api.example.com/v1  ')).toBe('https://api.example.com/v1')
  })

  test('rejects unsafe schemes, non-URLs, and empty values', () => {
    expect(safeHttpUrl('javascript:alert(1)')).toBeUndefined()
    expect(safeHttpUrl('data:text/html,<script>alert(1)</script>')).toBeUndefined()
    expect(safeHttpUrl('ftp://example.com/file')).toBeUndefined()
    expect(safeHttpUrl('git@github.com:org/repo.git')).toBeUndefined()
    expect(safeHttpUrl('/relative/path')).toBeUndefined()
    expect(safeHttpUrl('')).toBeUndefined()
    expect(safeHttpUrl('   ')).toBeUndefined()
    expect(safeHttpUrl(null)).toBeUndefined()
    expect(safeHttpUrl(undefined)).toBeUndefined()
  })
})
