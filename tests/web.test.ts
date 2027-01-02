import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  cancelFrame,
  getGlobalRoot,
  isElementVisibleInViewport,
  openExternalURL,
  requestFrame,
  scrollElementIntoView,
} from '../src/web'
import { loadImageDimensions } from '../src/web/image/loadImageDimensions'

const originalCreateObjectURL = URL.createObjectURL
const originalRevokeObjectURL = URL.revokeObjectURL

afterEach(() => {
  vi.unstubAllGlobals()
})

class MockImage {
  static instances: MockImage[] = []

  onload: null | (() => void) = null
  onerror: null | (() => void) = null
  onabort: null | (() => void) = null

  naturalWidth = 0
  naturalHeight = 0
  decoding: 'sync' | 'async' | 'auto' = 'auto'
  assignments: string[] = []

  private sourceURL = ''
  private originMode: null | string = null

  constructor() {
    MockImage.instances.push(this)
  }

  get src() {
    return this.sourceURL
  }

  set src(value: string) {
    this.assignments.push('src')
    this.sourceURL = value
  }

  get crossOrigin() {
    return this.originMode
  }

  set crossOrigin(value: null | string) {
    this.assignments.push('crossOrigin')
    this.originMode = value
  }
}

describe(isElementVisibleInViewport, () => {
  it('should detect visibility within viewport', () => {
    const element = {
      getBoundingClientRect() {
        return {
          top: 10,
          left: 10,
          bottom: 50,
          right: 50,
        }
      },
    } as unknown as HTMLElement

    const targetWindow = {
      innerWidth: 100,
      innerHeight: 100,
    } as unknown as Window

    expect(isElementVisibleInViewport(element, targetWindow)).toBeTruthy()
  })

  it('should detect element outside viewport', () => {
    const element = {
      getBoundingClientRect() {
        return {
          top: -20,
          left: -20,
          bottom: -10,
          right: -10,
        }
      },
    } as unknown as HTMLElement
    const targetWindow = {
      innerWidth: 100,
      innerHeight: 100,
    } as unknown as Window

    expect(isElementVisibleInViewport(element, targetWindow)).toBeFalsy()
  })

  it('should detect an element that contains the viewport', () => {
    const element = {
      getBoundingClientRect() {
        return {
          top: -10,
          left: -10,
          bottom: 110,
          right: 110,
        }
      },
    } as unknown as HTMLElement
    const targetWindow = {
      innerWidth: 100,
      innerHeight: 100,
    } as unknown as Window

    expect(isElementVisibleInViewport(element, targetWindow)).toBeTruthy()
  })

  it('should return false when no window is available', () => {
    vi.stubGlobal('window', undefined)

    const element = {
      getBoundingClientRect() {
        return {
          top: 10,
          left: 10,
          bottom: 50,
          right: 50,
        }
      },
    } as unknown as HTMLElement

    expect(isElementVisibleInViewport(element)).toBeFalsy()
  })
})

describe(scrollElementIntoView, () => {
  it('should scroll target element when parent is body', () => {
    const body = {
      scrollIntoView: vi.fn(),
    } as unknown as HTMLElement

    vi.stubGlobal('document', { body })

    const element = {
      scrollIntoView: vi.fn(),
      getBoundingClientRect() {
        return {
          top: 0,
          left: 0,
          bottom: 20,
          right: 20,
        }
      },
    } as unknown as HTMLElement

    scrollElementIntoView(element, { behavior: 'smooth' })

    expect(element.scrollIntoView).toHaveBeenCalledWith({
      behavior: 'smooth',
    })
    expect(body.scrollIntoView).not.toHaveBeenCalled()
  })

  it('should scroll target element when it is outside custom parent view', () => {
    const body = {
      scrollIntoView: vi.fn(),
    } as unknown as HTMLElement

    vi.stubGlobal('document', { body })

    const parent = {
      scrollIntoView: vi.fn(),
      scrollWidth: 100,
      scrollHeight: 200,
      getBoundingClientRect() {
        return {
          top: 0,
          left: 0,
          bottom: 100,
          right: 100,
        }
      },
    } as unknown as HTMLElement

    const element = {
      scrollIntoView: vi.fn(),
      getBoundingClientRect() {
        return {
          top: 150,
          left: 10,
          bottom: 170,
          right: 30,
        }
      },
    } as unknown as HTMLElement

    scrollElementIntoView(element, { parent, block: 'nearest' })

    expect(element.scrollIntoView).toHaveBeenCalledWith({ block: 'nearest' })
    expect(parent.scrollIntoView).not.toHaveBeenCalled()
  })

  it('should check horizontal and vertical bounds independently', () => {
    const body = {} as HTMLElement

    vi.stubGlobal('document', { body })

    const parent = {
      scrollWidth: 1000,
      scrollHeight: 2000,
      getBoundingClientRect() {
        return {
          top: 0,
          left: 0,
          bottom: 100,
          right: 100,
        }
      },
    } as unknown as HTMLElement
    const element = {
      scrollIntoView: vi.fn(),
      getBoundingClientRect() {
        return {
          top: 10,
          left: 150,
          bottom: 30,
          right: 170,
        }
      },
    } as unknown as HTMLElement

    scrollElementIntoView(element, { parent })

    expect(element.scrollIntoView).toHaveBeenCalledOnce()
  })

  it('should not scroll when target element is already visible', () => {
    const body = {
      scrollIntoView: vi.fn(),
    } as unknown as HTMLElement

    vi.stubGlobal('document', { body })

    const parent = {
      scrollIntoView: vi.fn(),
      scrollWidth: 100,
      scrollHeight: 200,
      getBoundingClientRect() {
        return {
          top: 0,
          left: 0,
          bottom: 100,
          right: 100,
        }
      },
    } as unknown as HTMLElement

    const element = {
      scrollIntoView: vi.fn(),
      getBoundingClientRect() {
        return {
          top: 10,
          left: 10,
          bottom: 30,
          right: 30,
        }
      },
    } as unknown as HTMLElement

    scrollElementIntoView(element, { parent })

    expect(element.scrollIntoView).not.toHaveBeenCalled()
    expect(parent.scrollIntoView).not.toHaveBeenCalled()
  })
})

describe(openExternalURL, () => {
  beforeEach(() => {
    vi.stubGlobal('window', {
      open: vi.fn(() => ({
        closed: false,
      })),
    })
  })

  it('should open URL with default target', () => {
    const proxy = openExternalURL('https://example.com')
    const spy = window.open as ReturnType<typeof vi.fn>

    expect(spy).toHaveBeenCalledWith(
      new URL('https://example.com'),
      '_blank',
      'noopener,noreferrer',
    )
    expect(proxy).toStrictEqual({ closed: false })
  })

  it('should open URL with custom target', () => {
    openExternalURL('https://example.com', { target: '_self' })
    const spy = window.open as ReturnType<typeof vi.fn>

    expect(spy).toHaveBeenCalledWith(
      new URL('https://example.com'),
      '_self',
      undefined,
    )
  })

  it('should reject unsafe protocols unless explicitly allowed', () => {
    const unsafeURL = ['javascript', 'alert(1)'].join(':')

    expect(() => openExternalURL(unsafeURL)).toThrow(TypeError)
    expect(window.open).not.toHaveBeenCalled()

    openExternalURL('mailto:test@example.com', {
      allowedProtocols: ['mailto:'],
    })
    expect(window.open).toHaveBeenCalledWith(
      new URL('mailto:test@example.com'),
      '_blank',
      'noopener,noreferrer',
    )
  })
})

describe(loadImageDimensions, () => {
  beforeEach(() => {
    MockImage.instances = []
    vi.useRealTimers()

    vi.stubGlobal('Image', MockImage)

    Object.defineProperty(URL, 'createObjectURL', {
      configurable: true,
      writable: true,
      value: vi.fn(() => 'blob:mock-url'),
    })

    Object.defineProperty(URL, 'revokeObjectURL', {
      configurable: true,
      writable: true,
      value: vi.fn(),
    })
  })

  afterEach(() => {
    Object.defineProperty(URL, 'createObjectURL', {
      configurable: true,
      writable: true,
      value: originalCreateObjectURL,
    })

    Object.defineProperty(URL, 'revokeObjectURL', {
      configurable: true,
      writable: true,
      value: originalRevokeObjectURL,
    })

    vi.useRealTimers()
  })

  it('should resolve image size when loaded', async () => {
    const promise = loadImageDimensions('https://example.com/image.png')
    const instance = MockImage.instances[0]!

    instance.naturalWidth = 640
    instance.naturalHeight = 360
    instance.onload?.()

    await expect(promise).resolves.toStrictEqual({ width: 640, height: 360 })
    expect(instance.decoding).toBe('async')
    expect(instance.crossOrigin).toBe('anonymous')
    expect(instance.assignments.slice(0, 2)).toStrictEqual([
      'crossOrigin',
      'src',
    ])
  })

  it('should reject when image load fails', async () => {
    const promise = loadImageDimensions('https://example.com/fail.png')
    const instance = MockImage.instances[0]!

    instance.onerror?.()

    await expect(promise).rejects.toThrow(
      'Failed to load image: https://example.com/fail.png',
    )
  })

  it('should reject when image loading is aborted', async () => {
    const promise = loadImageDimensions('https://example.com/abort.png')
    const instance = MockImage.instances[0]!

    instance.onabort?.()

    await expect(promise).rejects.toThrow(
      'Image loading aborted: https://example.com/abort.png',
    )
  })

  it('should reject when loading times out', async () => {
    vi.useFakeTimers()
    const promise = loadImageDimensions('https://example.com/timeout.png', {
      timeout: 10,
    })

    await Promise.all([
      expect(promise).rejects.toThrow('within 10ms'),
      vi.advanceTimersByTimeAsync(11),
    ])
  })

  it('should cache promise for identical string source by default', async () => {
    const first = loadImageDimensions('https://example.com/cache.png')
    const second = loadImageDimensions('https://example.com/cache.png')

    expect(MockImage.instances).toHaveLength(1)

    const instance = MockImage.instances[0]!

    instance.naturalWidth = 300
    instance.naturalHeight = 200
    instance.onload?.()

    await expect(first).resolves.toStrictEqual({ width: 300, height: 200 })
    await expect(second).resolves.toStrictEqual({ width: 300, height: 200 })
  })

  it.each(['url', 'blob'])(
    'should share pending %s loads beyond the result limit',
    async kind => {
      const blob = new Blob(['image'])
      const count = kind === 'url' ? 101 : 11
      const load = (index: number) =>
        kind === 'url'
          ? loadImageDimensions(`https://example.com/batch/${index}`)
          : loadImageDimensions(blob, { timeout: 10000 + index })
      const batch = () =>
        Array.from({ length: count }, (_, index) => load(index))
      const requests = [...batch(), ...batch()]

      expect(MockImage.instances).toHaveLength(count)
      MockImage.instances.forEach(image => image.onload?.())
      await Promise.all(requests)

      await load(count - 1)
      expect(MockImage.instances).toHaveLength(count)
      const evicted = load(0)

      expect(MockImage.instances).toHaveLength(count + 1)
      MockImage.instances[count]!.onload?.()
      await evicted
    },
  )

  it('should cache relative sources by the current document base URI', async () => {
    const doc = { baseURI: 'https://example.com/a/' }

    vi.stubGlobal('document', doc)
    const first = loadImageDimensions('cover.png')

    MockImage.instances[0]!.naturalWidth = 100
    MockImage.instances[0]!.onload?.()
    await expect(first).resolves.toMatchObject({ width: 100 })

    doc.baseURI = 'https://example.com/b/'
    const second = loadImageDimensions('cover.png')
    const absolute = loadImageDimensions('https://example.com/b/cover.png')

    expect(MockImage.instances).toHaveLength(2)
    MockImage.instances[1]!.naturalWidth = 200
    MockImage.instances[1]!.onload?.()
    await expect(second).resolves.toMatchObject({ width: 200 })
    await expect(absolute).resolves.toMatchObject({ width: 200 })

    doc.baseURI = 'https://example.com/a/'
    await expect(loadImageDimensions('./cover.png')).resolves.toMatchObject({
      width: 100,
    })
    expect(MockImage.instances).toHaveLength(2)
  })

  it('should skip cache when cache option is false', async () => {
    const first = loadImageDimensions('https://example.com/no-cache.png', {
      cache: false,
    })
    const second = loadImageDimensions('https://example.com/no-cache.png', {
      cache: false,
    })

    expect(first).not.toBe(second)
    expect(MockImage.instances).toHaveLength(2)
    expect(MockImage.instances[0]!.src).toContain('__ntnyq_cache_bust=')
    expect(MockImage.instances[1]!.src).toContain('__ntnyq_cache_bust=')
    expect(MockImage.instances[0]!.src).not.toBe(MockImage.instances[1]!.src)

    MockImage.instances[0]!.naturalWidth = 10
    MockImage.instances[0]!.naturalHeight = 20
    MockImage.instances[0]!.onload?.()

    MockImage.instances[1]!.naturalWidth = 30
    MockImage.instances[1]!.naturalHeight = 40
    MockImage.instances[1]!.onload?.()

    await expect(first).resolves.toStrictEqual({ width: 10, height: 20 })
    await expect(second).resolves.toStrictEqual({ width: 30, height: 40 })
  })

  it.each([
    'data:image/svg+xml,%3Csvg%20xmlns="http://www.w3.org/2000/svg"/%3E',
    'blob:https://example.com/image-id',
  ])(
    'should preserve non-HTTP image sources with cache disabled: %s',
    async source => {
      const promise = loadImageDimensions(source, { cache: false })
      const instance = MockImage.instances[0]!

      expect(instance.src).toBe(source)
      instance.onload?.()
      await expect(promise).resolves.toStrictEqual({ width: 0, height: 0 })
    },
  )

  it('should create and revoke object URL for blob source', async () => {
    const blob = new Blob(['image-binary'], { type: 'image/png' })
    const promise = loadImageDimensions(blob)
    const instance = MockImage.instances[0]!

    expect(URL.createObjectURL).toHaveBeenCalledWith(blob)
    expect(instance.src).toBe('blob:mock-url')

    instance.naturalWidth = 120
    instance.naturalHeight = 80
    instance.onload?.()

    await expect(promise).resolves.toStrictEqual({ width: 120, height: 80 })
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:mock-url')
  })

  it('should cache a blob by identity and loading options', async () => {
    const blob = new Blob(['image-binary'], { type: 'image/png' })
    const first = loadImageDimensions(blob)
    const second = loadImageDimensions(blob)

    expect(URL.createObjectURL).toHaveBeenCalledOnce()
    expect(MockImage.instances).toHaveLength(1)

    MockImage.instances[0]!.naturalWidth = 10
    MockImage.instances[0]!.naturalHeight = 20
    MockImage.instances[0]!.onload?.()

    await expect(first).resolves.toStrictEqual({ width: 10, height: 20 })
    await expect(second).resolves.toStrictEqual({ width: 10, height: 20 })
  })

  it('should separate cache entries by loading options', async () => {
    const source = 'https://example.com/options-cache.png'
    const first = loadImageDimensions(source, { decoding: 'sync' })
    const second = loadImageDimensions(source, { decoding: 'async' })

    expect(MockImage.instances).toHaveLength(2)
    MockImage.instances.forEach(instance => {
      instance.naturalWidth = 10
      instance.naturalHeight = 20
      instance.onload?.()
    })
    await Promise.all([first, second])
  })

  it('should evict rejected promises so the source can be retried', async () => {
    const source = 'https://example.com/retry.png?token=secret'
    const first = loadImageDimensions(source)

    MockImage.instances[0]!.onerror?.()

    await expect(first).rejects.toThrow(
      'Failed to load image: https://example.com/retry.png',
    )
    expect(MockImage.instances).toHaveLength(1)

    const second = loadImageDimensions(source)

    expect(MockImage.instances).toHaveLength(2)
    MockImage.instances[1]!.naturalWidth = 30
    MockImage.instances[1]!.naturalHeight = 40
    MockImage.instances[1]!.onload?.()
    await expect(second).resolves.toStrictEqual({ width: 30, height: 40 })
  })

  it('should not set crossOrigin when crossOrigin is null', async () => {
    const promise = loadImageDimensions(
      'https://example.com/no-cross-origin.png',
      { crossOrigin: null },
    )
    const instance = MockImage.instances[0]!

    expect(instance.crossOrigin).toBeNull()

    instance.naturalWidth = 88
    instance.naturalHeight = 66
    instance.onload?.()

    await expect(promise).resolves.toStrictEqual({ width: 88, height: 66 })
  })
})

describe('animation frame helpers', () => {
  it('should use window in browser-like env', () => {
    const win = {
      requestAnimationFrame: vi.fn((cb: FrameRequestCallback) => {
        cb(0)

        return 1
      }),
      cancelAnimationFrame: vi.fn(),
    }
    const doc = {}

    vi.stubGlobal('window', win)
    vi.stubGlobal('document', doc)
    vi.stubGlobal('self', win)

    expect(getGlobalRoot()).toBe(win)
    const id = requestFrame(() => {})

    expect(id).toBe(1)
    cancelFrame(id)
    expect(win.cancelAnimationFrame).toHaveBeenCalledWith(1)
  })
})
