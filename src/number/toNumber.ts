import { isNaN, isNumber, isString } from '../predicate'

/**
 * Converts `value` to a number.
 * @param value - Number or string with a numeric prefix.
 * @returns The number itself or the result of `Number.parseFloat` for strings.
 * @throws {TypeError} When the value is unsupported or resolves to NaN.
 *
 * @example
 *
 * ```typescript
 * import { toNumber } from '@ntnyq/utils'
 *
 * const result = toNumber('3.14')
 * console.log(result) // => 3.14
 * ```
 */
export function toNumber(value: string | number): number {
  if (!isString(value) && !isNumber(value)) {
    throw new TypeError(`Expected a string or number, got ${typeof value}`)
  }

  if (isNaN(value)) {
    throw new TypeError(`Expected a valid number, got NaN`)
  }

  if (isString(value)) {
    const result = Number.parseFloat(value)

    if (isNaN(result)) {
      throw new TypeError(`Expected a valid number, got NaN`)
    }

    return result
  }

  return value
}
