/**
 * Gets the intersection of two arrays.
 * @param a - The first array.
 * @param b - The second array.
 * @returns Matching items from `a` in their original order, including duplicates.
 *
 * @example
 *
 * ```typescript
 * import { intersect } from '@ntnyq/utils'
 *
 * const result = intersect([1, 2, 3], [2, 3, 4])
 * console.log(result) // => [2, 3]
 * ```
 */
export function intersect<T>(a: readonly T[], b: readonly T[]): T[] {
  const matches = new Set(b)

  return a.filter(item => matches.has(item))
}
