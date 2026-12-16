/**
 * Splits an array into smaller chunks of a given size.
 * @param array - The array to split.
 * @param size - Maximum number of items in each chunk.
 * @returns Chunks in source order. The final chunk may be shorter than `size`.
 * @throws {RangeError} If `size` is not a positive integer.
 *
 * @example
 *
 * ```typescript
 * import { chunk } from '@ntnyq/utils'
 *
 * const result = chunk([1, 2, 3], 2)
 * console.log(result) // => [[1, 2], [3]]
 * ```
 */
export function chunk<T>(array: readonly T[], size: number): T[][] {
  if (!Number.isInteger(size) || size <= 0) {
    throw new RangeError('Chunk size must be a positive integer')
  }

  const result: T[][] = []

  for (let i = 0; i < array.length; i += size) {
    result.push(array.slice(i, i + size))
  }

  return result
}
