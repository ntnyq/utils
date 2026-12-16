import { isUndefined } from '../predicate'

/**
 * Controls which values to exclude in addition to the omitted keys.
 */
export interface ObjectOmitOptions {
  /**
   * Whether to omit properties with undefined values.
   * @default false
   */
  omitUndefined?: boolean
}

/**
 * Creates a new object without the selected keys.
 * @param object - The source object.
 * @param keys - The keys to omit.
 * @param options - Omission options.
 * @returns A new object without the selected keys.
 *
 * @example
 *
 * ```typescript
 * import { omit } from '@ntnyq/utils'
 *
 * const result = omit({ a: 1, b: 2, c: 3 }, ['b'])
 * console.log(result) // => { a: 1, c: 3 }
 * ```
 */
export function omit<T extends object, K extends keyof T = never>(
  object: T,
  keys: readonly K[] = [],
  options: ObjectOmitOptions = {},
): Omit<T, K> {
  const { omitUndefined = false } = options
  const result = Object.create(Reflect.getPrototypeOf(object)) as T
  const omittedKeys = new Set<PropertyKey>(keys)

  for (const key of Reflect.ownKeys(object)) {
    if (!omittedKeys.has(key)) {
      const descriptor = Object.getOwnPropertyDescriptor(object, key)

      if (
        descriptor &&
        (!omitUndefined ||
          !('value' in descriptor) ||
          !isUndefined(descriptor.value))
      ) {
        Object.defineProperty(result, key, descriptor)
      }
    }
  }

  return result
}

/**
 * Removes the selected keys from an object in place.
 * @param object - The source object to mutate.
 * @param keys - The keys to remove.
 * @returns The source object with the selected keys removed.
 *
 * @example
 *
 * ```typescript
 * import { omitInPlace } from '@ntnyq/utils'
 *
 * const item = { id: 1, draft: true, revision: 2 }
 * omitInPlace(item, 'draft', 'revision')
 * console.log(item) // => { id: 1 }
 * ```
 */
export function omitInPlace<T, K extends keyof T>(
  object: T,
  ...keys: K[]
): Omit<T, K> {
  keys.forEach(key => delete object[key])

  return object
}
