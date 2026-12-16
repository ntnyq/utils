import {
  isEmptyArray,
  isEmptyString,
  isNaN,
  isNull,
  isRecord,
  isUndefined,
  isZero,
} from '../predicate'
import { cloneDeepInternal } from './cloneDeepInternal'
import { isPlainObject } from './isPlainObject'

/**
 * Preserves array types and models nested object properties as potentially
 * removed.
 */
type CleanObjectValue<Value> = Value extends readonly unknown[]
  ? Value
  : Value extends object
    ? CleanObjectResult<Value>
    : Value

/**
 * An object whose keys are optional because cleaning can remove values at any
 * depth.
 */
export type CleanObjectResult<T extends object> = {
  [Key in keyof T]?: CleanObjectValue<T[Key]>
}

/**
 * Selects which values to remove from enumerable string-keyed data
 * properties.
 */
export interface CleanObjectOptions {
  /**
   * Remove properties with the value `undefined`.
   *
   * @default true
   */
  cleanUndefined?: boolean

  /**
   * Remove properties with the value `null`.
   *
   * @default true
   */
  cleanNull?: boolean

  /**
   * Remove numeric zeros.
   *
   * @default false
   */
  cleanZero?: boolean

  /**
   * Remove properties with the value `NaN`.
   *
   * @default true
   */
  cleanNaN?: boolean

  /**
   * Remove empty strings.
   *
   * @default false
   */
  cleanEmptyString?: boolean

  /**
   * Remove empty arrays.
   *
   * @default false
   */
  cleanEmptyArray?: boolean

  /**
   * Remove plain objects with no own keys, including those emptied by cleaning.
   *
   * @default false
   */
  cleanEmptyObject?: boolean

  /**
   * Clean nested records recursively while preserving circular references.
   *
   * @default true
   */
  recursive?: boolean
}

/**
 * Checks whether a value matches any enabled removal rule.
 */
function shouldCleanValue(
  value: unknown,
  options: Required<CleanObjectOptions>,
): boolean {
  return (
    (options.cleanUndefined && isUndefined(value)) ||
    (options.cleanNull && isNull(value)) ||
    (options.cleanZero && isZero(value)) ||
    (options.cleanNaN && isNaN(value)) ||
    (options.cleanEmptyString && isEmptyString(value)) ||
    (options.cleanEmptyArray && isEmptyArray(value)) ||
    (options.cleanEmptyObject &&
      isPlainObject(value) &&
      Reflect.ownKeys(value).length === 0)
  )
}

/**
 * Removes matching data properties without invoking accessors. Skips visited
 * records and references retained from the source.
 */
function cleanRecordInPlace(
  object: Record<string, unknown>,
  options: Required<CleanObjectOptions>,
  seen: WeakSet<object>,
  source?: Record<string, unknown>,
): void {
  if (object === source || seen.has(object)) {
    return
  }

  seen.add(object)

  for (const key of Object.keys(object)) {
    const descriptor = Object.getOwnPropertyDescriptor(object, key)

    if (descriptor && 'value' in descriptor) {
      const value: unknown = descriptor.value

      if (shouldCleanValue(value, options)) {
        delete object[key]
      } else if (options.recursive && isRecord(value)) {
        const sourceValue: unknown = source
          ? Object.getOwnPropertyDescriptor(source, key)?.value
          : undefined

        cleanRecordInPlace(
          value,
          options,
          seen,
          isRecord(sourceValue) ? sourceValue : undefined,
        )

        if (
          options.cleanEmptyObject &&
          isPlainObject(value) &&
          Reflect.ownKeys(value).length === 0
        ) {
          delete object[key]
        }
      }
    }
  }
}

/**
 * Creates a deep-cloned object without the selected empty values.
 * Accessors are preserved without invocation. Values retained by identity
 * during cloning are not recursively cleaned.
 * @param obj - Source record.
 * @param options - Removal and recursion options.
 * @returns A cleaned copy, or an empty object for non-record inputs.
 *
 * @example
 *
 * ```typescript
 * import { cleanObject } from '@ntnyq/utils'
 *
 * const result = cleanObject({
 *   name: 'Alice',
 *   age: undefined,
 *   meta: { active: true, note: null },
 * })
 *
 * console.log(result) // => { name: 'Alice', meta: { active: true } }
 * ```
 */
export function cleanObject<T extends object>(
  obj?: T | null,
  options: CleanObjectOptions = {},
): CleanObjectResult<T> {
  if (!isRecord(obj)) {
    return {}
  }

  const cloned = cloneDeepInternal(obj, new WeakMap(), {
    descriptorsConfigurable: true,
  })

  return cleanObjectWithOptions(cloned, options, obj)
}

/**
 * Cleans selected empty values from an object in place.
 * @param obj - Object to mutate.
 * @param options - Clean options.
 * @returns The source record after cleaning, or an empty object for other inputs.
 *
 * @example
 *
 * ```typescript
 * import { cleanObjectInPlace } from '@ntnyq/utils'
 *
 * const profile = { name: 'Alice', age: undefined, note: null }
 * cleanObjectInPlace(profile)
 * console.log(profile) // => { name: 'Alice' }
 * ```
 */
export function cleanObjectInPlace<T extends object>(
  obj?: T | null,
  options: CleanObjectOptions = {},
): CleanObjectResult<T> {
  return cleanObjectWithOptions(obj, options)
}

/**
 * Applies the shared defaults and cleans the supplied record, returning an
 * empty object for other inputs.
 */
function cleanObjectWithOptions<T extends object>(
  obj: T | undefined | null,
  options: CleanObjectOptions,
  source?: Record<string, unknown>,
): CleanObjectResult<T> {
  const resolvedOptions: Required<CleanObjectOptions> = {
    cleanUndefined: true,
    cleanNull: true,
    cleanNaN: true,
    cleanZero: false,
    cleanEmptyString: false,
    cleanEmptyArray: false,
    cleanEmptyObject: false,
    recursive: true,
    ...options,
  }

  if (!isRecord(obj)) {
    return {}
  }

  cleanRecordInPlace(obj, resolvedOptions, new WeakSet(), source)

  return obj
}
