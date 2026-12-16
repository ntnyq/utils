/**
 * @copyright {@link https://github.com/stephenjjbrown/string-similarity-js}
 */

/**
 * Controls n-gram length and case sensitivity for string comparison.
 */
export interface CalculateNGramSimilarityOptions {
  /**
   * Length of each n-gram in UTF-16 code units.
   * @default 2
   */
  sliceLength?: number
  /**
   * Whether uppercase and lowercase letters are treated as distinct.
   * @default false
   */
  caseSensitive?: boolean
}

/**
 * Calculates the n-gram similarity score between two strings.
 * @param str1 - The first string to compare.
 * @param str2 - The second string to compare.
 * @param options - Options for controlling the comparison behavior.
 * @returns A similarity score from 0 to 1, or 0 if either input is shorter
 * than one n-gram.
 * @throws {RangeError} When sliceLength is not a positive integer.
 *
 * @example
 *
 * ```typescript
 * import { calculateNGramSimilarity } from '@ntnyq/utils'
 *
 * const result = calculateNGramSimilarity('hello', 'hallo')
 * console.log(result) // => 0.5
 * ```
 */
export function calculateNGramSimilarity(
  str1: string,
  str2: string,
  options: CalculateNGramSimilarityOptions = {},
): number {
  const { sliceLength = 2, caseSensitive = false } = options

  if (!Number.isInteger(sliceLength) || sliceLength <= 0) {
    throw new RangeError('N-gram slice length must be a positive integer')
  }

  const left = caseSensitive ? str1 : str1.toLowerCase()
  const right = caseSensitive ? str2 : str2.toLowerCase()

  if (left.length < sliceLength || right.length < sliceLength) {
    return 0
  }

  const map = new Map<string, number>()

  for (let i = 0; i < left.length - (sliceLength - 1); i++) {
    const subStr1 = left.slice(i, i + sliceLength)

    map.set(subStr1, (map.get(subStr1) ?? 0) + 1)
  }

  let match = 0

  for (let i = 0; i < right.length - (sliceLength - 1); i++) {
    const subStr2 = right.slice(i, i + sliceLength)
    const count = map.get(subStr2) ?? 0

    if (count > 0) {
      match++
      map.set(subStr2, count - 1)
    }
  }

  return (match * 2) / (left.length + right.length - (sliceLength - 1) * 2)
}
