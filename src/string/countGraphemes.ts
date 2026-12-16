/**
 * Lazily initialized grapheme segmenter shared across calls.
 */
let segmenter: Intl.Segmenter | undefined

/**
 * Checks for U+0020–U+007F, where each UTF-16 code unit forms one grapheme.
 * The range excludes CRLF, which forms a single grapheme.
 */
function isASCII(value: string): boolean {
  return /^[\u0020-\u007F]*$/u.test(value)
}

/**
 * Counts graphemes in a given string.
 * @param value - A string to count graphemes.
 * @returns The number of graphemes in `value`.
 *
 * @example
 *
 * ```typescript
 * import { countGraphemes } from '@ntnyq/utils'
 *
 * const result = countGraphemes('👋🌍')
 * console.log(result) // => 2
 * ```
 */
export function countGraphemes(value: string): number {
  if (isASCII(value)) {
    return value.length
  }

  segmenter ??= new Intl.Segmenter()

  return [...segmenter.segment(value)].length
}
