/**
 * Combining marks removed after Unicode decomposition.
 */
const rCombining = /[\u0300-\u036F]/gu

/**
 * ASCII control characters discarded before creating separators.
 */
// oxlint-disable-next-line no-control-regex
const rControl = /[\u0000-\u001F]/gu

/**
 * Runs of whitespace and punctuation replaced with a single hyphen.
 */
const rSpecial = /[\s~`!@#$%^&*()\-_+=[\]{}|\\;:"'“”‘’<>,.?/]+/gu

/**
 * Converts a string into a URL-friendly slug.
 * @param str - The string to convert.
 * @returns A normalized, lowercase slug string.
 *
 * @example
 *
 * ```typescript
 * import { slugify } from '@ntnyq/utils'
 *
 * const result = slugify('Hello, World!')
 * console.log(result) // => 'hello-world'
 * ```
 */
export function slugify(str: string): string {
  return (
    str
      .normalize('NFKD')
      // Remove accents
      .replaceAll(rCombining, '')
      // Remove control characters
      .replaceAll(rControl, '')
      // Replace special characters
      .replaceAll(rSpecial, '-')
      // Collapse consecutive separators
      .replaceAll(/-{2,}/gu, '-')
      // Remove prefixing and trailing separators
      .replaceAll(/^-+|-+$/gu, '')
      // ensure it doesn't start with a number (#121)
      .replace(/^\d/u, digit => `_${digit}`)
      // lowercase
      .toLowerCase()
  )
}
