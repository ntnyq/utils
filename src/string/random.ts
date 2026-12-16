import { randomInteger } from '../number'

/**
 * Reusable segmenter initialized on the first call to {@link randomString}.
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
  chars = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ',
): string {
  if (!Number.isSafeInteger(length) || length < 0) {
    throw new RangeError('Random string length must be a non-negative integer')
  }

  if (length > 0 && chars.length === 0) {
    throw new RangeError('Random string characters must not be empty')
  }

  const characters = splitGraphemes(chars)
  const result: string[] = []

  for (let i = length; i > 0; --i) {
    const matchedChar = characters[randomInteger(characters.length)]

    if (matchedChar !== undefined) {
      result.push(matchedChar)
    }
  }

  return result.join('')
}
