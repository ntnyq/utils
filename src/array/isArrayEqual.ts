/**
 * Compares corresponding items with strict equality. Holes read as `undefined`.
 * @param array1 - First array.
 * @param array2 - Second array.
 * @returns True when lengths match and each pair satisfies `===`.
 *
 * @example
 *
 * ```typescript
 * import { isArrayEqual } from '@ntnyq/utils'
 *
 * const result = isArrayEqual([1, 2], [1, 2])
 * console.log(result) // => true
 * ```
 */
export function isArrayEqual(
  array1: readonly unknown[],
  array2: readonly unknown[],
): boolean {
  if (array1.length !== array2.length) {
    return false
  }

  for (let index = 0; index < array1.length; index++) {
    if (array1[index] !== array2[index]) {
      return false
    }
  }

  return true
}
