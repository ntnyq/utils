/**
 * Transforms each value before built-in serialization, with the containing
 * object as `this`.
 */
export type SafeStringifyReplacer = (
  this: unknown,
  key: string,
  value: unknown,
) => unknown

/**
 * Conversion, indentation, and fallback options for {@link safeStringify}.
 */
export interface SafeStringifyOptions {
  /**
   * Serializes BigInt values.
   *
   * @default value => `${value}n`
   */
  bigintSerializer?: (value: bigint) => unknown

  /**
   * Replacement used for circular references.
   *
   * @default '[Circular]'
   */
  circularValue?: string | null

  /**
   * Converts errors to serializable values. The default includes enumerable
   * fields, cause, message, name, and stack.
   * @default serializeError
   */
  errorSerializer?: (error: Error) => unknown

  /**
   * Value returned when serialization fails or produces undefined.
   *
   * @default '[Unserializable]'
   */
  fallback?: string | ((error: unknown) => string)

  /**
   * Applies a user-defined replacement before built-in normalization.
   */
  replacer?: SafeStringifyReplacer

  /**
   * JSON indentation.
   */
  space?: number | string
}

/**
 * Text returned by default when JSON serialization fails or yields no string.
 */
const DEFAULT_FALLBACK = '[Unserializable]'

/**
 * Copies custom enumerable properties and standard error details into a plain
 * object.
 */
function serializeError(error: Error): Record<string, unknown> {
  return {
    // oxlint-disable-next-line typescript/no-misused-spread -- Preserve enumerable custom error fields in the plain JSON object.
    ...error,
    cause: error.cause,
    message: error.message,
    name: error.name,
    stack: error.stack,
  }
}

/**
 * Returns the fallback text or passes the error to the fallback callback.
 */
function resolveFallback(
  fallback: NonNullable<SafeStringifyOptions['fallback']>,
  error?: unknown,
): string {
  return typeof fallback === 'function' ? fallback(error) : fallback
}

/**
 * Serializes a value while handling values unsupported by JSON.stringify.
 *
 * BigInt values become suffixed strings, errors become plain objects, and
 * circular references become a configurable replacement. Repeated references
 * that are not circular are serialized normally.
 *
 * @param value - Value to serialize.
 * @param options - Serialization options.
 * @returns Serialized value or the configured fallback.
 *
 * @example
 *
 * ```typescript
 * import { safeStringify } from '@ntnyq/utils'
 *
 * const value: Record<string, unknown> = { count: 1n }
 * value['self'] = value
 *
 * safeStringify(value)
 * // => '{"count":"1n","self":"[Circular]"}'
 * ```
 */
export function safeStringify(
  value: unknown,
  options: SafeStringifyOptions = {},
): string {
  const {
    bigintSerializer = bigint => `${bigint}n`,
    circularValue = '[Circular]',
    errorSerializer = serializeError,
    fallback = DEFAULT_FALLBACK,
    replacer,
    space,
  } = options
  const ancestors: object[] = []
  const active = new Set<object>()
  const serializedErrors = new WeakMap<Error, unknown>()

  function stringifyReplacer(
    this: unknown,
    key: string,
    nestedValue: unknown,
  ): unknown {
    let normalizedValue = replacer
      ? replacer.call(this, key, nestedValue)
      : nestedValue

    if (typeof normalizedValue === 'bigint') {
      normalizedValue = bigintSerializer(normalizedValue)
    } else if (normalizedValue instanceof Error) {
      if (serializedErrors.has(normalizedValue)) {
        normalizedValue = serializedErrors.get(normalizedValue)
      } else {
        const serializedError = errorSerializer(normalizedValue)

        serializedErrors.set(normalizedValue, serializedError)
        normalizedValue = serializedError
      }
    }

    if (typeof normalizedValue !== 'object' || normalizedValue === null) {
      return normalizedValue
    }

    // Keep only the current path so siblings can share objects without forming a cycle.
    while (ancestors.length > 0 && ancestors.at(-1) !== this) {
      // oxlint-disable-next-line typescript/no-non-null-assertion -- The ancestor stack is nonempty.
      active.delete(ancestors.pop()!)
    }

    if (active.has(normalizedValue)) {
      return circularValue
    }

    ancestors.push(normalizedValue)
    active.add(normalizedValue)

    return normalizedValue
  }

  try {
    const serialized = JSON.stringify(value, stringifyReplacer, space)

    return typeof serialized === 'string'
      ? serialized
      : resolveFallback(fallback)
  } catch (error) {
    return resolveFallback(fallback, error)
  }
}
