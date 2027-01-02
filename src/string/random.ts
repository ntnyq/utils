import { randomInteger } from '../number'

/**
 * Default alphabet with one UTF-16 code unit per grapheme.
 */
const DEFAULT_ALPHABET =
  '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ'

/**
 * Shared segmenter initialized only for alphabets that require segmentation.
 */
let segmenter: Intl.Segmenter | undefined

/**
 * Splits the sampling alphabet into graphemes so combined characters stay
 * together.
 */
function splitGraphemes(value: string): string[] {
  segmenter ??= new Intl.Segmenter()

  return Array.from(segmenter.segment(value), item => item.segment)
}

/**
 * Generates a random string using the provided characters.
 *
 * @param length - Number of graphemes to sample. Defaults to 16.
 * @param chars - Sampling alphabet. Defaults to ASCII digits and letters.
 * @returns A random string.
 * @throws {RangeError} Unless the length is a non-negative safe integer and
 * the alphabet is non-empty whenever samples are requested.
 *
 * @example
 *
 * ```typescript
 * import { randomString } from '@ntnyq/utils'
 *
 * const result = randomString(8)
 * console.log(result.length) // => 8
 * ```
 */
export function randomString(
  length = 16,
  chars: string = DEFAULT_ALPHABET,
): string {
  if (!Number.isSafeInteger(length) || length < 0) {
    throw new RangeError('Random string length must be a non-negative integer')
  }

  if (length === 0) {
    return ''
  }

  if (chars.length === 0) {
    throw new RangeError('Random string characters must not be empty')
  }

  // Printable ASCII can be indexed directly. CRLF must stay one grapheme.
  const characters =
    chars === DEFAULT_ALPHABET || /^[\u0020-\u007E]+$/u.test(chars)
      ? chars
      : splitGraphemes(chars)
  const result: string[] = []

  for (let i = length; i > 0; --i) {
    const matchedChar = characters[randomInteger(characters.length)]

    if (matchedChar !== undefined) {
      result.push(matchedChar)
    }
  }

  return result.join('')
}
