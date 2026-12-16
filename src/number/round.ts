/**
 * Rounds a number to a specified number of decimal places.
 * @param value - The number to round.
 * @param decimal - Decimal places to retain. Defaults to 0 for integer rounding.
 * @returns The rounded number.
 *
 * @example
 *
 * ```typescript
 * import { round } from '@ntnyq/utils'
 *
 * round(1.2345) // => 1
 * round(1.2345, 2) // => 1.23
 * ```
 */
export function round(value: number, decimal: number = 0): number {
  const multiplier = Math.pow(10, decimal)

  if (Number.isNaN(multiplier)) {
    return Number.NaN
  }

  if (multiplier === 0) {
    if (!Number.isFinite(value)) {
      return value
    }

    return value < 0 || Object.is(value, -0) ? -0 : 0
  }

  const scaled = value * multiplier

  return Number.isFinite(scaled) ? Math.round(scaled) / multiplier : value
}
