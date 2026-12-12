import { describe, expect, it } from 'vitest'
import { PathError } from '../paths'
import { VirtualFileSystem, VfsLimitError } from '../vfs'
import { PROJECT_LIMITS } from '../limits'

describe('VirtualFileSystem', () => {
  it('normalizes paths and supports file operations', () => {
    const vfs = new VirtualFileSystem()
    vfs.writeFile('js/calc.js', 'export const ok = 1')
    expect(vfs.readFile('/js/calc.js')).toBe('export const ok = 1')
    vfs.mkdir('/css')
    vfs.writeFile('/css/app.css', 'body{}')
    expect(vfs.listFiles().map((file) => file.path)).toEqual(['/css/app.css', '/js/calc.js'])
    vfs.rename('/js/calc.js', '/js/math.js')
    expect(vfs.has('/js/math.js')).toBe(true)
    vfs.delete('/css')
    expect(vfs.has('/css/app.css')).toBe(false)
  })

  it('rejects traversal and oversized files', () => {
    const vfs = new VirtualFileSystem()
    expect(() => vfs.writeFile('../secret.js', 'x')).toThrow(PathError)
    expect(() => vfs.writeFile('/big.js', 'a'.repeat(PROJECT_LIMITS.maxBytesPerFile + 1))).toThrow(VfsLimitError)
  })
})
