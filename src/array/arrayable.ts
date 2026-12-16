import type { Nullable } from '../types'
import { toArray } from './toArray'

/**
 * Wraps a scalar or flattens an array by one level.
 * @param array - Scalar, array, or nullish input.
 * @returns A new array, empty for nullish input.
 *
 * @example
 *
 * ```typescript
 * import { flattenArrayable } from '@ntnyq/utils'
 *
 * const result = flattenArrayable([1, [2, 3], 4])
 * console.log(result) // => [1, 2, 3, 4]
 * ```
 */
export function flattenArrayable<T>(
  array?: Nullable<T | readonly (T | readonly T[])[]>,
): T[] {
  return toArray(array).flat() as T[]
}

/**
 * Combines scalars and arrays, skipping nullish arguments.
 * @param args - Values and arrays in the desired output order.
 * @returns A new array containing the scalars and array elements.
 *
 * @example
 *
 * ```typescript
 * import { mergeArrayable } from '@ntnyq/utils'
 *
 * const result = mergeArrayable(1, [2, 3], null, 4)
 * console.log(result) // => [1, 2, 3, 4]
 * ```
 */
export function mergeArrayable<T>(
  ...args: (Nullable<T | readonly T[]> | undefined)[]
): T[] {
  return args.flatMap(item => item ?? [])
}
