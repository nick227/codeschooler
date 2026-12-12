import { describe, expect, it } from 'vitest'
import { installMinimalDom, minimalDomPrelude, MINIMAL_DOM_FACTORY } from '../minimalDom'

describe('MR03 shared minimal-DOM', () => {
  it('exports one factory used by both adapters', () => {
    expect(MINIMAL_DOM_FACTORY).toContain('preview-root')
    expect(minimalDomPrelude()).toContain(MINIMAL_DOM_FACTORY)
    expect(minimalDomPrelude()).toMatch(/^"use strict";\nconst document =/)
  })

  it('host install and prelude factory produce equivalent #preview-root documents', () => {
    const fromFactory = new Function(`return ${MINIMAL_DOM_FACTORY}()`)() as {
      getElementById: (id: string) => { id: string; textContent: string; className: string } | null
      createElement: (tag: string) => {
        id: string
        textContent: string
        className: string
        setAttribute: (name: string, value: string) => void
        appendChild: (child: unknown) => unknown
        addEventListener: (type: string, handler: () => void) => void
        click: () => void
      }
    }
    const restore = installMinimalDom()
    try {
      const hostDoc = (globalThis as { document: typeof fromFactory }).document
      for (const document of [fromFactory, hostDoc]) {
        const root = document.getElementById('preview-root')
        expect(root?.id).toBe('preview-root')
        const status = document.createElement('p')
        status.setAttribute('id', 'status')
        status.textContent = 'idle'
        root!.appendChild(status)
        expect(document.getElementById('status')?.textContent).toBe('idle')

        const card = document.createElement('div')
        card.setAttribute('class', 'panel')
        expect(card.className).toBe('panel')

        let clicked = false
        const go = document.createElement('button')
        go.addEventListener('click', () => {
          clicked = true
        })
        go.click()
        expect(clicked).toBe(true)
      }
    } finally {
      restore()
    }
  })

  it('restores the previous document descriptor on uninstall', () => {
    const sentinel = { kind: 'previous' }
    Object.defineProperty(globalThis, 'document', {
      value: sentinel,
      configurable: true,
      writable: true,
      enumerable: true,
    })
    const restore = installMinimalDom()
    expect((globalThis as { document: unknown }).document).not.toBe(sentinel)
    restore()
    expect((globalThis as { document: unknown }).document).toBe(sentinel)
    Reflect.deleteProperty(globalThis, 'document')
  })
})
