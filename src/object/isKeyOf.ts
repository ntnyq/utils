/**
 * Narrows a property key using the `in` operator.
 *
 * @param obj - Object to search, including its prototype chain.
 * @param k - Property key to check.
 * @returns True for either an own or inherited property.
 *
 * @example
 *
 * ```typescript
 * import { isKeyOf } from '@ntnyq/utils'
 *
 * const object = { a: 1, b: 2 }
 * const key = 'a' as string
 *
 * if (isKeyOf(object, key)) {
 *   console.log(object[key]) // => 1
 * }
 * ```
 */
export function isKeyOf<T extends object>(
  obj: T,
  k: PropertyKey,
): k is keyof T {
  return k in obj
}
