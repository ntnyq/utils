/**
 * HTML entities for ampersands, angle brackets, and both kinds of quotes.
 */
const htmlEscapeMap: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  "'": '&#39;',
  '"': '&quot;',
}

/**
 * Matches the characters encoded by {@link escapeHTML}.
 */
const htmlEscapeRegexp = /[&<>'"]/gu

/**
 * Escapes HTML special characters in a string.
 * @param str - The string to escape.
 * @returns The escaped HTML string.
 *
 * @example
 *
 * ```typescript
 * import { escapeHTML } from '@ntnyq/utils'
 *
 * const result = escapeHTML('<div>Hello</div>')
 * console.log(result) // => '&lt;div&gt;Hello&lt;/div&gt;'
 * ```
 */
export function escapeHTML(str: string): string {
  return str.replaceAll(htmlEscapeRegexp, char => htmlEscapeMap[char] ?? char)
}

/**
 * Named and decimal references supported by {@link unescapeHTML}.
 */
const htmlUnescapeMap: Record<string, string> = {
  '&amp;': '&',
  '&#38;': '&',
  '&lt;': '<',
  '&#60;': '<',
  '&gt;': '>',
  '&#62;': '>',
  '&apos;': "'",
  '&#39;': "'",
  '&quot;': '"',
  '&#34;': '"',
}

/**
 * Matches complete supported references, including the terminating semicolon.
 */
const htmlUnescapeRegexp = /&(?:amp|#38|lt|#60|gt|#62|apos|#39|quot|#34);/gu

/**
 * Unescapes HTML entities in a string.
 * @param str - The HTML-escaped string.
 * @returns The unescaped string.
 *
 * @example
 *
 * ```typescript
 * import { unescapeHTML } from '@ntnyq/utils'
 *
 * const result = unescapeHTML('&lt;div&gt;Hello&lt;/div&gt;')
 * console.log(result) // => '<div>Hello</div>'
 * ```
 */
export function unescapeHTML(str: string): string {
  return str.replaceAll(
    htmlUnescapeRegexp,
    char => htmlUnescapeMap[char] ?? char,
  )
}
