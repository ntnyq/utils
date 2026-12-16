import { afterEach, describe, expect, it, vi } from 'vitest'
import { isBrowser } from '../src/web/environment'

describe(isBrowser, () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('should return false in node-like environment', () => {
    // Ensure no browser globals (use stubGlobal to override)
    vi.stubGlobal('window', undefined)
    vi.stubGlobal('document', undefined)
    vi.stubGlobal('self', undefined)
    expect(isBrowser()).toBeFalsy()
  })

  it('should return true when browser globals exist', () => {
    const win = {}
    const doc = {}

    // Set globals to simulate browser
    vi.stubGlobal('window', win)
    vi.stubGlobal('document', doc)
    // navigator is provided by Vitest environment; keep as-is
    vi.stubGlobal('self', win)

    expect(isBrowser()).toBeTruthy()
  })
})
