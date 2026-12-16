import type { PathInput, PathSegment } from './getIn'

/**
 * ASCII digit recognized by the string path parser.
 */
type DecimalDigit = '0' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9'

/**
 * Tests whether a non-empty segment consists entirely of decimal digits.
 */
type IsDecimalDigits<Value extends string> = Value extends ''
  ? false
  : Value extends `${DecimalDigit}${infer Rest}`
    ? Rest extends ''
      ? true
      : IsDecimalDigits<Rest>
    : false

/**
 * Converts digit-only string literals to numeric keys for path inference.
 */
type NormalizeStringSegment<Value extends string> =
  IsDecimalDigits<Value> extends true
    ? Value extends `${infer NumericValue extends number}`
      ? NumericValue
      : number
    : Value

/**
 * Splits a literal path into typed segments, ignoring empty components as the
 * runtime parser does.
 */
type SplitStringPath<
  Path extends string,
  Separator extends string,
  Segments extends readonly PathSegment[] = [],
> = Path extends `${infer Head}${Separator}${infer Tail}`
  ? SplitStringPath<
      Tail,
      Separator,
      Head extends '' ? Segments : [...Segments, NormalizeStringSegment<Head>]
    >
  : Path extends ''
    ? Segments
    : [...Segments, NormalizeStringSegment<Path>]

/**
 * Looks up one key or array index, using `unknown` when its type cannot be
 * inferred.
 */
type PathValueAt<T, Key extends PathSegment> = Key extends keyof T
  ? T[Key]
  : Key extends number
    ? T extends readonly (infer Item)[]
      ? Item
      : unknown
    : unknown

/**
 * Updates the selected tuple position or widens the element type of a
 * variable-length array.
 */
type SetArrayItem<
  Items extends readonly unknown[],
  Index extends number,
  Value,
> = number extends Items['length']
  ? Items extends unknown[]
    ? (Items[number] | Value)[]
    : readonly (Items[number] | Value)[]
  : {
      [Key in keyof Items]: Key extends `${Index}` ? Value : Items[Key]
    }

/**
 * Adds or replaces one property, preserving array and tuple structure for
 * numeric indexes.
 */
type SetObjectProperty<
  T,
  Key extends PathSegment,
  Value,
> = T extends readonly unknown[]
  ? Key extends number
    ? SetArrayItem<T, Key, Value>
    : T & { [Property in Key]: Value }
  : T extends object
    ? Simplify<Omit<T, Extract<keyof T, Key>> & { [Property in Key]: Value }>
    : { [Property in Key]: Value }

/**
 * Expands intersected properties into a single object type for display.
 */
type Simplify<T> = { [Key in keyof T]: T[Key] }

/**
 * Rebuilds each level of a path with the new value at the final key.
 */
type SetPathValue<
  T,
  Path extends readonly PathSegment[],
  Value,
> = Path extends readonly [
  infer Head extends PathSegment,
  ...infer Tail extends readonly PathSegment[],
]
  ? SetObjectProperty<
      T,
      Head,
      Tail extends readonly []
        ? Value
        : SetPathValue<PathValueAt<T, Head>, Tail, Value>
    >
  : T

/**
 * Infers a literal separator when available and uses a dot for omitted
 * separators.
 */
type ResolveSetInSeparator<Options extends SetInOptions> = Options extends {
  separator: infer Separator
}
  ? Separator extends string
    ? Separator
    : '.'
  : 'separator' extends keyof Options
    ? string
    : '.'

/**
 * Shape after writing a known path. Dynamic paths and unsupported separators
 * fall back to `object`.
 */
export type SetInResult<
  T extends object,
  Path extends PathInput,
  Value,
  Separator extends string = '.',
> = Path extends string
  ? string extends Path
    ? object
    : string extends Separator
      ? object
      : Separator extends ''
        ? object
        : SetPathValue<T, SplitStringPath<Path, Separator>, Value>
  : Path extends readonly PathSegment[]
    ? number extends Path['length']
      ? object
      : SetPathValue<T, Path, Value>
    : object

/**
 * Includes the original type when creating missing intermediate containers
 * may be disabled.
 */
type SetInReturn<
  T extends object,
  Path extends PathInput,
  Value,
  Options extends SetInOptions,
> =
  SetInResult<
    T,
    Path,
    Value,
    ResolveSetInSeparator<Options>
  > extends infer Result
    ? object extends Result
      ? Result
      : 'createIntermediate' extends keyof Options
        ? false extends Options['createIntermediate']
          ? T | Result
          : Result
        : Result
    : never

/**
 * Configures path parsing, intermediate containers, and in-place updates.
 */
export interface SetInOptions {
  /**
   * String path separator.
   *
   * @default '.'
   */
  separator?: string

  /**
   * Whether to create missing intermediate containers.
   *
   * @default true
   */
  createIntermediate?: boolean

  /**
   * Whether to mutate the original object.
   *
   * @default false
   */
  mutate?: boolean
}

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
 * Property names rejected in update paths to prevent changes through the
 * prototype chain.
 */
const UNSAFE_PATH_SEGMENTS = new Set(['__proto__', 'constructor', 'prototype'])

/**
 * Rejects a path containing a reserved property name before any changes are
 * made.
 */
function assertSafePath(segments: readonly PathSegment[]): void {
  const unsafeSegment = segments.find(
    segment => typeof segment === 'string' && UNSAFE_PATH_SEGMENTS.has(segment),
  )

  if (unsafeSegment !== undefined) {
    throw new TypeError(`Unsafe path segment: ${String(unsafeSegment)}`)
  }
}

/**
 * Creates an array for a numeric next key or an object for other keys.
 */
function createContainer(nextKey: PathSegment | undefined): unknown {
  return typeof nextKey === 'number' ? [] : {}
}

/**
 * Checks whether a value is a non-null object that can contain nested
 * properties.
 */
function isObjectLike(value: unknown): value is Record<PathSegment, unknown> {
  return typeof value === 'object' && value !== null
}

/**
 * Updates an own property or defines a new one without invoking inherited
 * setters.
 */
function setOwnValue(
  target: Record<PathSegment, unknown>,
  key: PathSegment,
  value: unknown,
): void {
  if (Object.hasOwn(target, key)) {
    target[key] = value

    return
  }

  Object.defineProperty(target, key, {
    configurable: true,
    enumerable: true,
    value,
    writable: true,
  })
}

/**
 * Shallow-copies the current container or creates one to hold the next key.
 */
function cloneContainer(
  value: unknown,
  nextKey: PathSegment | undefined,
): unknown {
  if (Array.isArray(value)) {
    // Preserve unrelated sparse slots during an immutable update.
    return value.slice()
  }

  if (isObjectLike(value)) {
    return {
      ...value,
    }
  }

  return createContainer(nextKey)
}

/**
 * Sets a nested own value by path. Inherited intermediates are treated as
 * missing, so mutable updates cannot change objects on the prototype chain.
 * @param target - Source object.
 * @param path - Dot-path string or path segments.
 * @param value - Value to set.
 * @param options - Set options.
 * @returns The updated object, or the original for an empty path or a missing
 * container when creation is disabled.
 * @throws {TypeError} If the path contains a reserved prototype key.
 *
 * @example
 *
 * ```typescript
 * import { setIn } from '@ntnyq/utils'
 *
 * const result = setIn({ user: {} }, 'user.profile.name', 'Alice')
 * console.log(result.user.profile.name) // => 'Alice'
 * ```
 */
export function setIn<
  T extends object,
  const Path extends PathInput,
  Value,
  const Options extends SetInOptions = {},
>(
  target: T,
  path: Path,
  value: Value,
  options?: Options,
): SetInReturn<T, Path, Value, Options>

export function setIn<T extends object, Value>(
  target: T,
  path: PathInput,
  value: Value,
  options: SetInOptions = {},
): object {
  const { separator = '.', createIntermediate = true, mutate = false } = options

  const segments = normalizePath(path, separator)

  if (segments.length === 0) {
    return target
  }

  assertSafePath(segments)

  if (mutate) {
    let current: Record<PathSegment, unknown> = target as Record<
      PathSegment,
      unknown
    >

    for (const [index, key] of segments.entries()) {
      const isLast = index === segments.length - 1

      if (isLast) {
        setOwnValue(current, key, value)

        return target
      }

      const nextKey = segments[index + 1]
      const nextValue = Object.hasOwn(current, key) ? current[key] : undefined

      if (!isObjectLike(nextValue) && !Array.isArray(nextValue)) {
        if (!createIntermediate) {
          return target
        }

        setOwnValue(current, key, createContainer(nextKey))
      }

      current = current[key] as Record<PathSegment, unknown>
    }

    return target
  }

  const root = cloneContainer(target, segments[0]) as Record<
    PathSegment,
    unknown
  >
  let current: Record<PathSegment, unknown> = root
  let sourceCurrent: unknown = target

  for (const [index, key] of segments.entries()) {
    const isLast = index === segments.length - 1

    if (isLast) {
      setOwnValue(current, key, value)

      return root
    }

    const nextKey = segments[index + 1]
    const sourceNext =
      isObjectLike(sourceCurrent) && Object.hasOwn(sourceCurrent, key)
        ? sourceCurrent[key]
        : undefined

    if (!createIntermediate && !isObjectLike(sourceNext)) {
      return target
    }

    const clonedNext = cloneContainer(sourceNext, nextKey)

    setOwnValue(current, key, clonedNext)
    current = clonedNext as Record<PathSegment, unknown>
    sourceCurrent = sourceNext
  }

  return root
}
