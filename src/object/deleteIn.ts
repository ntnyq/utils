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
 * Applies a nested deletion to the selected tuple element or the element type
 * of a variable-length array.
 */
type DeleteArrayNestedValue<
  Items extends readonly unknown[],
  Index extends number,
  Path extends readonly PathSegment[],
> = number extends Items['length']
  ? Items extends unknown[]
    ? DeletePathValue<Items[number], Path>[]
    : readonly DeletePathValue<Items[number], Path>[]
  : {
      [Key in keyof Items]: Key extends `${Index}`
        ? DeletePathValue<Items[Key], Path>
        : Items[Key]
    }

/**
 * Follows one object property or array index and applies the remaining
 * deletion path.
 */
type DeleteNestedValue<
  T,
  Key extends PathSegment,
  Path extends readonly PathSegment[],
> = T extends readonly unknown[]
  ? Key extends number
    ? DeleteArrayNestedValue<T, Key, Path>
    : T
  : T extends object
    ? {
        [Property in keyof T]: Property extends Key
          ? DeletePathValue<T[Property], Path>
          : T[Property]
      }
    : T

/**
 * Removes an object key from the type. Array types keep their shape because
 * deletion leaves a hole.
 */
type DeleteProperty<T, Key extends PathSegment> = T extends readonly unknown[]
  ? T
  : T extends object
    ? {
        [
          Property in keyof T as Property extends Key ? never : Property
        ]: T[Property]
      }
    : T

/**
 * Follows a tuple of segments and omits the final property. Empty paths
 * preserve the input type.
 */
type DeletePathValue<
  T,
  Path extends readonly PathSegment[],
> = Path extends readonly [
  infer Head extends PathSegment,
  ...infer Tail extends readonly PathSegment[],
]
  ? Tail extends readonly []
    ? DeleteProperty<T, Head>
    : DeleteNestedValue<T, Head, Tail>
  : T

/**
 * Infers the configured path separator or a dot when omitted.
 */
type ResolveDeleteInSeparator<Options extends DeleteInOptions> =
  Options extends {
    separator: infer Separator
  }
    ? Separator extends string
      ? Separator
      : '.'
    : 'separator' extends keyof Options
      ? string
      : '.'

/**
 * Shape after deleting a known path. Dynamic paths and unsupported separators
 * fall back to `object`.
 */
export type DeleteInResult<
  T extends object,
  Path extends PathInput,
  Separator extends string = '.',
> = Path extends string
  ? string extends Path
    ? object
    : string extends Separator
      ? object
      : Separator extends ''
        ? object
        : DeletePathValue<T, SplitStringPath<Path, Separator>>
  : Path extends readonly PathSegment[]
    ? number extends Path['length']
      ? object
      : DeletePathValue<T, Path>
    : object

/**
 * Controls path splitting and whether deletion modifies the source object.
 */
export interface DeleteInOptions {
  /**
   * Whether to mutate the original object.
   *
   * @default false
   */
  mutate?: boolean

  /**
   * String path separator.
   *
   * @default '.'
   */
  separator?: string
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
 * Checks whether a value is a non-null object that can contain nested
 * properties.
 */
function isObjectLike(value: unknown): value is Record<PathSegment, unknown> {
  return typeof value === 'object' && value !== null
}

/**
 * Requires every segment, including the final key, to be an own property.
 */
function hasOwnPath(target: object, segments: readonly PathSegment[]): boolean {
  let current: unknown = target

  for (const segment of segments) {
    if (!isObjectLike(current) || !Object.hasOwn(current, segment)) {
      return false
    }

    current = current[segment]
  }

  return true
}

/**
 * Shallow-copies one container along the deletion path, preserving holes in
 * arrays.
 */
function cloneContainer(value: object): Record<PathSegment, unknown> {
  // `slice` preserves sparse array slots while spread materializes them.
  return (Array.isArray(value) ? value.slice() : { ...value }) as Record<
    PathSegment,
    unknown
  >
}

/**
 * Deletes a nested own property by path.
 *
 * Immutable mode clones only containers along the deleted path. Deleting an
 * array index preserves the array length and leaves an empty slot.
 *
 * @param target - Source object.
 * @param path - Dot-path string or path segments.
 * @param options - Separator and mutation options.
 * @returns The updated object, or the original object when the path is absent or empty.
 * @throws {TypeError} If the path contains a reserved prototype key.
 *
 * @example
 *
 * ```typescript
 * import { deleteIn } from '@ntnyq/utils'
 *
 * const source = { user: { name: 'Alice', role: 'admin' } }
 * const result = deleteIn(source, 'user.role')
 * console.log(result) // => { user: { name: 'Alice' } }
 * ```
 */
export function deleteIn<
  T extends object,
  const Path extends PathInput,
  const Options extends DeleteInOptions = {},
>(
  target: T,
  path: Path,
  options?: Options,
): DeleteInResult<T, Path, ResolveDeleteInSeparator<Options>>

export function deleteIn<T extends object>(
  target: T,
  path: PathInput,
  options: DeleteInOptions = {},
): object {
  const { mutate = false, separator = '.' } = options
  const segments = normalizePath(path, separator)

  if (segments.length === 0) {
    return target
  }

  assertSafePath(segments)

  if (!hasOwnPath(target, segments)) {
    return target
  }

  if (mutate) {
    let current = target as Record<PathSegment, unknown>

    for (const [index, key] of segments.entries()) {
      if (index === segments.length - 1) {
        delete current[key]

        return target
      }

      current = current[key] as Record<PathSegment, unknown>
    }
  }

  const root = cloneContainer(target)
  let current = root
  let sourceCurrent = target as Record<PathSegment, unknown>

  for (const [index, key] of segments.entries()) {
    if (index === segments.length - 1) {
      delete current[key]

      return root
    }

    const sourceNext = sourceCurrent[key] as object
    const clonedNext = cloneContainer(sourceNext)

    current[key] = clonedNext
    current = clonedNext
    sourceCurrent = sourceNext as Record<PathSegment, unknown>
  }

  return root
}
