/**
 * Reads an array item by index, counting negative indexes from the end.
 * @param array - Source array.
 * @param index - Zero-based index. Use `-1` for the last item.
 * @returns The indexed item, or `undefined` for a missing index.
 *
 * @example
 *
 * ```typescript
 * import { at } from '@ntnyq/utils'
 *
 * const result = at(['a', 'b', 'c'], -1)
 * console.log(result) // => 'c'
 * ```
 */
export function at<T>(array: readonly T[], index: number): T | undefined {
  const length = array.length

  if (!length) {
    return undefined
  }

  return array[index < 0 ? index + length : index]
}

/**
 * Reads the final item of an array.
 * @param array - Source array.
 * @returns The last item, or `undefined` for an empty array.
 *
 * @example
 *
 * ```typescript
 * import { last } from '@ntnyq/utils'
 *
 * const result = last([1, 2, 3])
 * console.log(result) // => 3
 * ```
 */
export function last<T>(array: readonly T[]): T | undefined {
  return at(array, -1)
}
