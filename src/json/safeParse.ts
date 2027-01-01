import type { JsonValue } from '../types'

/**
 * Transforms parsed values from the innermost properties up to the root,
 * whose key is the empty string.
 */
export type SafeParseReviver = (
  this: unknown,
  key: string,
  value: unknown,
) => unknown

/**
 * Optional value transformation for {@link safeParse}.
 */
export interface SafeParseOptions {
  /**
   * Transforms parsed values using the same traversal semantics as
   * `JSON.parse`.
   */
  reviver?: SafeParseReviver | undefined
}

/**
 * Result of parsing and applying any supplied reviver successfully.
 */
export interface SafeParseSuccess<Value> {
  /**
   * Indicates that the parsed value is available.
   */
  success: true
  /**
   * Root value after any reviver transformations.
   */
  value: Value
}

/**
 * Failure captured while parsing JSON or applying the reviver.
 */
export interface SafeParseFailure {
  /**
   * Original value thrown by the JSON parser or reviver.
   */
  error: unknown
  /**
   * Indicates that parsing or the reviver failed.
   */
  success: false
}

/**
 * Result discriminated by `success`. A reviver can change the root value to a
 * non-JSON type.
 */
export type SafeParseResult<Value = JsonValue> =
  | SafeParseFailure
  | SafeParseSuccess<Value>

/**
 * Parses JSON without throwing for invalid input or reviver failures.
 *
 * @param input - JSON text to parse.
 * @param options - Parse options.
 * @returns A success result containing the parsed value, or a failure result
 * containing the thrown error.
 *
 * @example
 *
 * ```typescript
 * import { safeParse } from '@ntnyq/utils'
 *
 * const result = safeParse('{"name":"Alice"}')
 * if (result.success) {
 *   console.log(result.value) // => { name: 'Alice' }
 * }
 * ```
 */
export function safeParse(
  input: string,
  options?: { reviver?: undefined },
): SafeParseResult

/**
 * Parses JSON with a reviver that can replace the root with any value.
 * @param input - JSON text to parse.
 * @param options - Optional transformation applied from the leaves to the root.
 * @returns The transformed result or the original error thrown during parsing
 * or transformation.
 *
 * @example
 *
 * ```typescript
 * import { safeParse } from '@ntnyq/utils'
 *
 * const result = safeParse('{"count":2}', {
 *   reviver: (key, value) => key === 'count' ? String(value) : value,
 * })
 * if (result.success) {
 *   console.log(result.value) // => { count: '2' }
 * }
 * ```
 */
export function safeParse(
  input: string,
  options: SafeParseOptions,
): SafeParseResult<unknown>

export function safeParse(
  input: string,
  options: SafeParseOptions = {},
): SafeParseResult<unknown> {
  try {
    return {
      success: true,
      value: JSON.parse(input, options.reviver) as unknown,
    }
  } catch (error) {
    return {
      error,
      success: false,
    }
  }
}
