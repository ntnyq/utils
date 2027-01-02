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
 * Pending and successful URL loads ordered by most recent use, oldest first.
 */
const stringCache = new Map<string, Promise<ImageSize>>()

/**
 * Loads grouped by Blob identity without keeping the Blob alive solely for
 * caching.
 */
const blobCache = new WeakMap<Blob, Map<string, Promise<ImageSize>>>()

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
 * Caches a URL load, evicts the least recently used entry at capacity, and
 * removes failed loads without deleting newer retries.
 */
function cacheStringPromise(key: string, promise: Promise<ImageSize>): void {
  stringCache.set(key, promise)

  if (stringCache.size > MAX_STRING_CACHE_SIZE) {
    const oldestKey = stringCache.keys().next().value

    if (oldestKey !== undefined) {
      stringCache.delete(oldestKey)
    }
  }

  promise.catch(() => {
    if (stringCache.get(key) === promise) {
      stringCache.delete(key)
    }
  })
}

/**
 * Caches a load by Blob identity and options, evicting the earliest inserted
 * option set when the limit is exceeded.
 */
function cacheBlobPromise(
  source: Blob,
  key: string,
  promise: Promise<ImageSize>,
): void {
  const entries = blobCache.get(source) ?? new Map<string, Promise<ImageSize>>()

  entries.set(key, promise)
  blobCache.set(source, entries)

  if (entries.size > MAX_BLOB_OPTION_CACHE_SIZE) {
    const oldestKey = entries.keys().next().value

    if (oldestKey !== undefined) {
      entries.delete(oldestKey)
    }
  }

  promise.catch(() => {
    if (entries.get(key) === promise) {
      entries.delete(key)
    }
  })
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

  const optionsKey = createOptionsKey(timeout, decoding, crossOrigin)

  if (isString(source)) {
    const key = cache ? createStringCacheKey(source, optionsKey) : undefined

    if (key !== undefined) {
      const cached = stringCache.get(key)

      if (cached) {
        stringCache.delete(key)
        stringCache.set(key, cached)

        return cached
      }
    }

    const loadSource = cache ? source : addCacheBuster(source)
    const promise = loadImage(loadSource, redactSource(source), false, {
      timeout,
      decoding,
      crossOrigin,
    })

    if (key !== undefined) {
      cacheStringPromise(key, promise)
    }

    return promise
  }

  const cached = cache ? blobCache.get(source)?.get(optionsKey) : undefined

  if (cached) {
    return cached
  }

  const objectURL = URL.createObjectURL(source)
  const promise = loadImage(objectURL, 'blob', true, {
    timeout,
    decoding,
    crossOrigin,
  })

  if (cache) {
    cacheBlobPromise(source, optionsKey, promise)
  }

  return promise
}
