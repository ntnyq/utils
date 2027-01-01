import { isFunction, isNumber, isSymbol, isString } from '../predicate'
import type { PropertyKeyOf } from '../types'

/**
 * Groups items by a property or the result of a selector.
 * Numeric keys are normalized to strings, matching object property semantics.
 * @param array - Source items in their original order.
 * @param key - Property name or selector yielding a string, number, or symbol.
 * @returns An object mapping each group key to its items in source order.
 * @throws {TypeError} If a group key is not a property key.
 *
 * @example
 *
 * ```typescript
 * import { groupBy } from '@ntnyq/utils'
 *
 * const data = [
 *   { name: 'Alice', age: 30 },
 *   { name: 'Bob', age: 25 },
 *   { name: 'Charlie', age: 30 },
 * ]
 * const groupedByAge = groupBy(data, 'age')
 *
 * console.log(groupedByAge)
 * // Output:
 * // {
 * //   '25': [{ name: 'Bob', age: 25 }],
 * //   '30': [{ name: 'Alice', age: 30 }, { name: 'Charlie', age: 30 }],
 * // }
 *
 * const groupedByNameLength = groupBy(data, item => item.name.length)
 *
 * console.log(groupedByNameLength)
 * // Output:
 * // {
 * //   '3': [{ name: 'Bob', age: 25 }],
 * //   '5': [{ name: 'Alice', age: 30 }],
 * //   '7': [{ name: 'Charlie', age: 30 }],
 * // }
 * ```
 */
export function groupBy<T, Key extends PropertyKey>(
  array: readonly T[],
  key: (item: T) => Key,
): Partial<Record<Key, T[]>>

/**
 * Accepts any property key for an empty array.
 * @returns An empty object.
 */
export function groupBy<Key extends PropertyKey>(
  array: readonly never[],
  key: Key,
): Partial<Record<Key, never[]>>

/**
 * Groups items by a property, preserving source order within each group.
 * @param array - Source items.
 * @param key - Property whose values serve as object keys.
 * @returns A new object with numeric keys converted to strings.
 */
export function groupBy<T, Key extends PropertyKeyOf<T>>(
  array: readonly T[],
  key: Key,
): Partial<Record<Extract<T[Key], PropertyKey>, T[]>>

export function groupBy<T>(
  array: readonly T[],
  key: PropertyKey | ((item: T) => PropertyKey),
): Partial<Record<PropertyKey, T[]>> {
  const groups = new Map<PropertyKey, T[]>()

  for (const item of array) {
    const groupKey = isFunction(key)
      ? key(item)
      : (item as Record<PropertyKey, unknown>)[key]

    if (!isString(groupKey) && !isNumber(groupKey) && !isSymbol(groupKey)) {
      throw new TypeError('Group key must be a property key')
    }

    const propertyKey =
      typeof groupKey === 'number' ? String(groupKey) : groupKey
    const group = groups.get(propertyKey)

    if (group) {
      group.push(item)
    } else {
      groups.set(propertyKey, [item])
    }
  }

  return Object.fromEntries(groups)
}
