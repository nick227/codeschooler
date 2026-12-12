import { describe, expect, it } from 'vitest'
import { buildPreviewDocument } from '../preview'
import { TIP_CALCULATOR_STARTER_FILES } from '../tipCalculatorStarter'
import { VirtualFileSystem } from '../vfs'

describe('buildPreviewDocument', () => {
  it('assembles HTML, CSS, and linked JS for the tip calculator starter', () => {
    const vfs = new VirtualFileSystem(TIP_CALCULATOR_STARTER_FILES)
    const doc = buildPreviewDocument(vfs)
    expect(doc).toContain('Tip Calculator')
    expect(doc).toContain('#tip-receipt')
    expect(doc).toContain('__ct_require')
    expect(doc).toContain("connect-src 'none'")
  })
})
