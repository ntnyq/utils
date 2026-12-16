import type { LiteralUnion } from '../../types'

/**
 * Target and allowed protocols for {@link openExternalURL}.
 */
export interface OpenExternalURLOptions {
  /**
   * Target name passed to `window.open`.
   *
   * @default `_blank`
   */
  target?: LiteralUnion<'_self' | '_top' | '_blank' | '_parent'>

  /**
   * Allowed protocols, with or without the trailing colon.
   *
   * @default ['http:', 'https:']
   */
  allowedProtocols?: readonly string[]
}

/**
 * Opens an allowed URL with `noopener,noreferrer` for new browsing contexts.
 * @param url - URL or string resolved against the current page when available.
 * @param options - Target and allowed protocols.
 * @returns The window proxy or `null` if the browser provides no reference.
 * @throws {TypeError} When the URL is invalid or its protocol is disallowed.
 *
 * @example
 *
 * ```typescript
 * import { openExternalURL } from '@ntnyq/utils'
 *
 * // Requests a new tab or window without an opener or referrer.
 * openExternalURL('https://github.com', { target: '_blank' })
 * ```
 */
export function openExternalURL(
  url: string | URL,
  options: OpenExternalURLOptions = {},
): WindowProxy | null {
  const { target = '_blank', allowedProtocols = ['http:', 'https:'] } = options
  // Embedded browser environments can omit location.
  const browser: { location?: { href?: string } } = window
  const parsedURL =
    url instanceof URL
      ? url
      : new URL(url, browser.location?.href ?? 'http://localhost')
  const normalizedProtocols = allowedProtocols.map(protocol =>
    protocol.endsWith(':') ? protocol : `${protocol}:`,
  )

  if (!normalizedProtocols.includes(parsedURL.protocol)) {
    throw new TypeError(`URL protocol is not allowed: ${parsedURL.protocol}`)
  }

  const opensNewContext =
    target === '_blank' ||
    !['_self', '_top', '_parent'].includes(target.toLowerCase())
  const proxy = window.open(
    parsedURL,
    target,
    opensNewContext ? 'noopener,noreferrer' : undefined,
  )

  return proxy
}
