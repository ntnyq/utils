/**
 * A property key or numeric index identifying one step in a nested path.
 */
export type PathSegment = string | number | symbol

/**
 * A delimited string or an explicit list of segments, which can include
 * symbols.
 */
export type PathInput = string | readonly PathSegment[]

/**
 * Controls string path splitting and the fallback for unresolved values.
 */
export interface GetInOptions<DefaultValue = undefined> {
  /**
   * Fallback when the value is missing or undefined. For an empty path,
   * this also applies to a nullish target.
   * @default undefined
   */
  defaultValue?: DefaultValue

  /**
   * String path separator.
   *
   * @default '.'
   */
  separator?: string
}

/**
 * Follows a tuple of keys through the source type, yielding `unknown` for an
 * unrecognized step.
 */
export type PathValue<
  T,
  P extends readonly PathSegment[],
> = P extends readonly [infer Head, ...infer Tail]
  ? Head extends keyof T
    ? Tail extends readonly PathSegment[]
      ? PathValue<T[Head], Tail>
      : T[Head]
    : Head extends number
      ? T extends readonly (infer Item)[]
        ? Tail extends readonly PathSegment[]
          ? PathValue<Item, Tail>
          : Item
        : unknown
      : unknown
  : T

/**
 * Copies segment arrays unchanged. For strings, drops empty segments and
 * converts digit-only segments to numbers.
 */
function normalizePath(path: PathInput, separator: string): PathSegment[] {
  if (typeof path !== 'string') {
    return [...path]
  }

  if (!path) {
    return []
  }

  return path
    .split(separator)
    .filter(Boolean)
    .map(segment => (/^\d+$/u.test(segment) ? Number(segment) : segment))
}

/**
 * Reads a nested value by following a sequence of property keys.
 * @param target - Source object.
 * @param path - Property keys in traversal order.
 * @returns The nested value or `undefined` when the path cannot be resolved.
 *
 * @example
 *
 * ```typescript
 * import { getIn } from '@ntnyq/utils'
 *
 * const data = { user: { name: 'Alice' } }
 * getIn(data, ['user', 'name']) // => 'Alice'
 * getIn(data, 'user.role', { defaultValue: 'guest' }) // => 'guest'
 * ```
 */
export function getIn<T, const P extends readonly PathSegment[]>(
  target: T,
  path: P,
): PathValue<T, P> | undefined

/**
 * Reads a segment path with a fallback for missing or undefined values.
 * @param target - Source object.
 * @param path - Property keys in traversal order.
 * @param options - Supplies the fallback value.
 * @returns The resolved value or the fallback for missing or undefined values.
 */
export function getIn<T, const P extends readonly PathSegment[], DefaultValue>(
  target: T,
  path: P,
  options: GetInOptions<DefaultValue>,
): PathValue<T, P> | DefaultValue

/**
 * Reads a delimited path, skipping empty segments and converting digit-only
 * segments to numbers.
 * @param target - Source object.
 * @param path - Delimited property names.
 * @param options - String separator and fallback for unresolved values.
 * @returns The resolved value, or the configured fallback if unresolved.
 */
export function getIn<T, DefaultValue = undefined>(
  target: T,
  path: string,
  options?: GetInOptions<DefaultValue>,
): unknown

export function getIn<T, DefaultValue = undefined>(
  target: T,
  path: PathInput,
  options: GetInOptions<DefaultValue> = {},
): unknown {
  const { defaultValue, separator = '.' } = options
  const segments = normalizePath(path, separator)

  if (segments.length === 0) {
    return target ?? defaultValue
  }

  let current: unknown = target

  for (const segment of segments) {
    if (current === null || current === undefined) {
      return defaultValue
    }

    if (typeof current !== 'object' && typeof current !== 'function') {
      return defaultValue
    }

    current = (current as Record<PathSegment, unknown>)[segment]
  }

  return current === undefined ? defaultValue : current
}
