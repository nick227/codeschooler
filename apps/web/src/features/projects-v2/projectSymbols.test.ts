import { describe, expect, it } from 'vitest'
import { extractSymbolName, findSymbolLocation } from './projectSymbols'

describe('extractSymbolName', () => {
  it('extracts function identifiers with or without parameter lists', () => {
    expect(extractSymbolName('subtotalCents(cart)')).toBe('subtotalCents')
    expect(extractSymbolName('addItem')).toBe('addItem')
    expect(extractSymbolName('/js/cart.js')).toBeNull()
    expect(extractSymbolName('return')).toBeNull()
  })
})

describe('findSymbolLocation', () => {
  const files = [
    { path: '/js/other.js', content: 'export function subtotalCents() { return 0 }' },
    { path: '/js/cart.js', content: 'export function addItem(cart) {}\n\nexport function subtotalCents(cart) {\n  return 0\n}' },
  ]

  it('prefers milestone focusPaths and returns the 1-based line', () => {
    expect(findSymbolLocation(files, ['/js/cart.js'], 'subtotalCents(cart)')).toEqual({
      path: '/js/cart.js',
      line: 3,
    })
  })
})
