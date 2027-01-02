// oxlint-disable unicorn/prefer-add-event-listener

import { isString } from '../../predicate'

/**
 * Natural image dimensions reported by the browser in CSS pixels.
 */
export interface ImageSize {
  /**
   * Intrinsic image width in CSS pixels.
   */
  width: number
  /**
   * Intrinsic image height in CSS pixels.
   */
  height: number
}

/**
 * Controls image loading, decoding, and reuse of earlier requests.
 */
export interface LoadImageDimensionsOptions {
  /**
   * Positive, finite timeout in milliseconds for loading the image.
   *
   * @default 30000
   */
  timeout?: number
  /**
   * Browser image decoding mode.
   *
   * @default 'async'
   */
  decoding?: 'sync' | 'async' | 'auto'
  /**
   * Cross-origin mode assigned before the image source begins loading.
   *
   * @default 'anonymous'
   */
  crossOrigin?: 'anonymous' | 'use-credentials' | null
  /**
   * Reuse pending and successful loads with matching options. When disabled,
   * HTTP(S) and relative URLs receive a unique query parameter. Other URL
   * schemes are preserved.
   *
   * @default true
   */
  cache?: boolean
}

/**
 * Maximum number of loading option combinations retained per Blob.
 */
const MAX_BLOB_OPTION_CACHE_SIZE = 10

/**
 * Maximum number of URL and loading option combinations retained across
 * requests.
 */
const MAX_STRING_CACHE_SIZE = 100

/**
 * Shares active loads independently of the limit on successful results.
 */
class ImageCache {
  /**
   * Requests awaiting success, failure, or timeout.
   */
  readonly pending = new Map<string, Promise<ImageSize>>()
  /**
   * Successful results in eviction order, oldest first.
   */
  readonly resolved = new Map<string, ImageSize>()

  /**
   * Refresh URL hits in LRU order and keep per-Blob options in completion order.
   */
  async load(
    key: string,
    limit: number,
    refresh: boolean,
    start: () => Promise<ImageSize>,
  ): Promise<ImageSize> {
    const cached = this.resolved.get(key)

    if (cached) {
      if (refresh) {
        this.resolved.delete(key)
        this.resolved.set(key, cached)
      }

      return cached
    }

    const active = this.pending.get(key)

    if (active) {
      return active
    }

    const request = start()

    this.pending.set(key, request)

    try {
      const size = await request

      this.resolved.set(key, size)

      if (this.resolved.size > limit) {
        const oldest = this.resolved.keys().next().value

        if (oldest !== undefined) {
          this.resolved.delete(oldest)
        }
      }

      return size
    } finally {
      this.pending.delete(key)
    }
  }
}

/**
 * URL loads shared by resolved address and loading options.
 */
const stringCache = /* @__PURE__ */ new ImageCache()

/**
 * Cache entries expire with the source Blob.
 */
const blobCache = new WeakMap<Blob, ImageCache>()

/**
 * Distinguishes uncached requests started in the same millisecond.
 */
let cacheBustCounter = 0

/**
 * Separates requests by timeout, decoding preference, and cross-origin mode.
 */
function createOptionsKey(
  timeout: number,
  decoding: NonNullable<LoadImageDimensionsOptions['decoding']>,
  crossOrigin: Exclude<LoadImageDimensionsOptions['crossOrigin'], undefined>,
): string {
  return `${timeout}:${decoding}:${crossOrigin ?? 'none'}`
}

/**
 * Resolves relative cache keys against the document base at request time.
 */
function createStringCacheKey(source: string, optionsKey: string): string {
  if (source && typeof document !== 'undefined') {
    try {
      return `${optionsKey}:${new URL(source, document.baseURI).href}`
    } catch {
      // Leave invalid sources to the image loader for consistent load errors.
    }
  }

  return `${optionsKey}:${source}`
}

/**
 * Adds a unique query parameter before the fragment of HTTP(S) and relative
 * URLs, leaving other schemes unchanged.
 */
function addCacheBuster(source: string): string {
  const scheme = source.match(/^[a-z][a-z\d+.-]*:/iu)?.[0]

  if (scheme !== undefined && !/^https?:$/iu.test(scheme)) {
    return source
  }

  const hashIndex = source.indexOf('#')
  const beforeHash = hashIndex === -1 ? source : source.slice(0, hashIndex)
  const hash = hashIndex === -1 ? '' : source.slice(hashIndex)
  const separator = beforeHash.includes('?') ? '&' : '?'

  cacheBustCounter++

  return `${beforeHash}${separator}__ntnyq_cache_bust=${Date.now()}-${cacheBustCounter}${hash}`
}

/**
 * Omits the URL query and fragment from load errors.
 */
function redactSource(source: string): string {
  return source.split(/[?#]/u, 1)[0] ?? source
}

/**
 * Resolved settings for one image load after cache lookup.
 */
interface LoadImageOptions {
  /**
   * Positive, finite timeout in milliseconds.
   */
  timeout: number
  /**
   * Decoding hint assigned before loading.
   */
  decoding: NonNullable<LoadImageDimensionsOptions['decoding']>
  /**
   * Cross-origin request mode, or null to omit the attribute.
   */
  crossOrigin: Exclude<LoadImageDimensionsOptions['crossOrigin'], undefined>
}

/**
 * Resolves the natural dimensions and releases event handlers, the timer, and
 * any temporary object URL when the load settles.
 * @param displaySource - Source label used in error messages.
 * @param isObjectURL - Whether this load owns a temporary URL to revoke.
 */
function loadImage(
  source: string,
  displaySource: string,
  isObjectURL: boolean,
  options: LoadImageOptions,
): Promise<ImageSize> {
  return new Promise<ImageSize>((resolve, reject) => {
    const image = new Image()
    let isSettled = false

    const timer = setTimeout(onTimeout, options.timeout)

    const cleanup = () => {
      clearTimeout(timer)
      image.onload = null
      image.onerror = null
      image.onabort = null
      image.src = ''

      if (isObjectURL) {
        URL.revokeObjectURL(source)
      }
    }

    const settle = (callback: () => void) => {
      if (isSettled) {
        return
      }

      isSettled = true
      cleanup()
      callback()
    }

    function onTimeout() {
      settle(() => {
        reject(
          new Error(
            `Failed to load image: ${displaySource} within ${options.timeout}ms`,
          ),
        )
      })
    }

    image.onload = () => {
      const size = {
        width: image.naturalWidth,
        height: image.naturalHeight,
      }

      settle(() => resolve(size))
    }
    image.onerror = () => {
      settle(() => reject(new Error(`Failed to load image: ${displaySource}`)))
    }
    image.onabort = () => {
      settle(() => reject(new Error(`Image loading aborted: ${displaySource}`)))
    }

    image.decoding = options.decoding
    image.crossOrigin = options.crossOrigin
    image.src = source
  })
}

/**
 * Loads an image source and resolves its natural dimensions.
 * @param source - The image URL, Blob, or File to load.
 * @param options - Loading and cache options.
 * @returns The image's natural dimensions in CSS pixels. The promise rejects
 * on an invalid timeout, load failure, abort, or timeout.
 *
 * @example
 *
 * ```typescript
 * import { loadImageDimensions } from '@ntnyq/utils'
 *
 * const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="20"/>'
 * const source = `data:image/svg+xml,${encodeURIComponent(svg)}`
 * const size = await loadImageDimensions(source)
 * console.log(size) // => { width: 40, height: 20 }
 * ```
 */
export async function loadImageDimensions(
  source: string | Blob | File,
  options: LoadImageDimensionsOptions = {},
): Promise<ImageSize> {
  const {
    timeout = 30_000,
    crossOrigin = 'anonymous',
    cache = true,
    decoding = 'async',
  } = options

  if (!Number.isFinite(timeout) || timeout <= 0) {
    throw new RangeError('Image timeout must be a positive finite number')
  }

  const settings = { timeout, decoding, crossOrigin }
  const optionsKey = createOptionsKey(timeout, decoding, crossOrigin)

  if (isString(source)) {
    const start = () =>
      loadImage(
        cache ? source : addCacheBuster(source),
        redactSource(source),
        false,
        settings,
      )

    return cache
      ? stringCache.load(
          createStringCacheKey(source, optionsKey),
          MAX_STRING_CACHE_SIZE,
          true,
          start,
        )
      : start()
  }

  const start = () =>
    loadImage(URL.createObjectURL(source), 'blob', true, settings)

  if (!cache) {
    return start()
  }

  let entries = blobCache.get(source)

  if (!entries) {
    entries = new ImageCache()
    blobCache.set(source, entries)
  }

  return entries.load(optionsKey, MAX_BLOB_OPTION_CACHE_SIZE, false, start)
}
