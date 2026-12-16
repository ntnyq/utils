import { isPlainObject } from './isPlainObject'

/**
 * Controls string key ordering and recursive sorting of plain objects.
 */
export interface SortObjectKeysOptions {
  /**
   * Sort nested plain objects recursively.
   * @default false
   */
  deep?: boolean

  /**
   * Comparator for string keys. Symbol keys retain their relative order.
   * @default (a, b) => a.localeCompare(b)
   */
  compareFn?: (left: string, right: string) => number
}

/**
 * Sorts an object's keys and optionally sorts nested plain objects recursively.
 * @param object - The object to sort.
 * @param options - Sorting options such as recursion and a custom compare function.
 * @returns A new object with keys sorted according to the provided options.
 *
 * @example
 *
 * ```typescript
 * import { sortObjectKeys } from '@ntnyq/utils'
 *
 * const result = sortObjectKeys({ c: 3, a: 1, b: 2 })
 * console.log(Object.keys(result)) // => ['a', 'b', 'c']
 * ```
 */
export function sortObjectKeys<T extends Record<string, any>>(
  object: T,
  options: SortObjectKeysOptions = {},
): T {
  const { compareFn = (a: string, b: string) => a.localeCompare(b) } = options
  const sortedObjects = new WeakMap<object, object>()

  function sortKeys<R extends object>(obj: R): R {
    const cached = sortedObjects.get(obj)

    if (cached) {
      return cached as R
    }

    const ownKeys = Reflect.ownKeys(obj)
    const sortedKeys = ownKeys
      .filter((key): key is string => typeof key === 'string')
      .sort(compareFn)
    const symbolKeys = ownKeys.filter(
      (key): key is symbol => typeof key === 'symbol',
    )
    const result = Object.create(Reflect.getPrototypeOf(obj)) as R

    sortedObjects.set(obj, result)

    for (const key of [...sortedKeys, ...symbolKeys]) {
      const descriptor = Object.getOwnPropertyDescriptor(obj, key)

      if (descriptor) {
        if (
          options.deep === true &&
          'value' in descriptor &&
          isPlainObject(descriptor.value)
        ) {
          descriptor.value = sortKeys(descriptor.value)
        }

        Object.defineProperty(result, key, descriptor)
      }
    }

    return result
  }

  return sortKeys(object)
}
