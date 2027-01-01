import {
  isEmptyString,
  isNaN,
  isNullOrUndefined,
  isNumber,
  isString,
  isUndefined,
} from '../predicate'

/**
 * Controls integer conversion, fallback values, and range enforcement.
 */
export interface ToIntegerOptions {
  /**
   * Fallback returned when a conversion or range policy uses `useDefault`.
   *
   * @default 0
   */
  defaultValue?: number

  /**
   * Truncate fractional values toward zero instead of treating them as errors.
   *
   * @default false
   */
  allowDecimal?: boolean

  /**
   * Return NaN directly when numeric conversion produces NaN.
   *
   * @default false
   */
  allowNaN?: boolean

  /**
   * Return the default, throw, or preserve the input on conversion failure.
   *
   * @default `useDefault`
   */
  onError?: 'useDefault' | 'throwError' | 'returnOriginal'

  /**
   * Inclusive lower bound, rounded up to an integer.
   */
  min?: number

  /**
   * Inclusive upper bound, rounded down to an integer.
   */
  max?: number

  /**
   * Clamp out-of-range values, return the default, or throw.
   *
   * @default `clamp`
   */
  outOfRange?: 'clamp' | 'useDefault' | 'throwError'
}

/**
 * Converts a value to an integer using the provided conversion options.
 * @param value - The value to convert.
 * @param options - Conversion, error handling, and range options.
 * @returns The integer or an allowed NaN. On failure, the selected policy
 * can return the fallback or original input.
 * @throws {TypeError} When conversion fails and `onError` is `throwError`.
 * @throws {RangeError} For inverted integer bounds or a range violation
 * when `outOfRange` is `throwError`.
 *
 * @example
 *
 * ```typescript
 * import { toInteger } from '@ntnyq/utils'
 *
 * const result = toInteger('42')
 * console.log(result) // => 42
 * ```
 */
export function toInteger(
  value: unknown,
  options?: ToIntegerOptions & {
    onError?: 'useDefault' | 'throwError'
  },
): number

/**
 * Converts a value with an error policy that may preserve the input.
 * @param value - Input to convert.
 * @param options - Conversion, error handling, and range options.
 * @returns The original input on conversion failure with `returnOriginal`,
 * or the numeric result selected by the conversion and range policies.
 *
 * @example
 *
 * ```typescript
 * import { toInteger } from '@ntnyq/utils'
 *
 * const result = toInteger('abc', { onError: 'returnOriginal' })
 * console.log(result) // => 'abc'
 * ```
 */
export function toInteger<T>(
  value: T,
  options: ToIntegerOptions | undefined,
): number | T

// oxlint-disable-next-line complexity
export function toInteger(
  value: unknown,
  options: ToIntegerOptions = {},
): unknown {
  const {
    defaultValue = 0,
    allowDecimal = false,
    allowNaN = false,
    onError = 'useDefault',
    min,
    max,
    outOfRange = 'clamp',
  } = options

  const handleError = (error: Error): unknown => {
    if (onError === 'throwError') {
      throw error
    }

    return onError === 'returnOriginal' ? value : defaultValue
  }

  let numberValue: number

  if (isNumber(value)) {
    numberValue = value
  } else if (isString(value)) {
    const trimmed = value.trim()

    if (isEmptyString(trimmed)) {
      return handleError(
        new TypeError('Cannot convert empty string to an integer'),
      )
    }

    numberValue = Number(trimmed)
  } else if (isNullOrUndefined(value)) {
    return handleError(new TypeError(`Cannot convert ${value} to an integer`))
  } else {
    try {
      numberValue = Number(value)
    } catch {
      return handleError(new TypeError('Cannot convert value to an integer'))
    }
  }

  if (isNaN(numberValue)) {
    if (allowNaN) {
      return numberValue
    }

    return handleError(new TypeError('Cannot convert NaN to an integer'))
  }

  if (!Number.isFinite(numberValue)) {
    return handleError(
      new TypeError('Cannot convert an infinite value to an integer'),
    )
  }

  let result: number

  if (allowDecimal) {
    result = Math.trunc(numberValue)
  } else {
    if (!Number.isInteger(numberValue)) {
      return handleError(new TypeError('Decimal values are not allowed'))
    }

    result = numberValue
  }

  if (!isUndefined(min) || !isUndefined(max)) {
    const minVal = Math.ceil(min ?? -Infinity)
    const maxVal = Math.floor(max ?? Infinity)

    if (minVal > maxVal) {
      throw new RangeError('Minimum value must not exceed maximum value')
    }

    if (result < minVal || result > maxVal) {
      switch (outOfRange) {
        case 'throwError':
          throw new RangeError(
            `Value ${result} is out of range [${minVal}, ${maxVal}]`,
          )
        case 'useDefault':
          return defaultValue
        case 'clamp':
          return Math.max(minVal, Math.min(maxVal, result))
      }
    }
  }

  return result
}
