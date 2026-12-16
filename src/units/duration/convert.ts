/**
 * @file time utils
 * @module Time
 */

/**
 * Time unit conversion constants (in milliseconds)
 */
export const TIME_UNITS = {
  /**
   * Base unit for duration conversions.
   */
  MILLISECOND: 1,
  /**
   * Milliseconds in one second.
   */
  SECOND: 1000,
  /**
   * Milliseconds in 60 seconds.
   */
  MINUTE: 60_000,
  /**
   * Milliseconds in 60 minutes.
   */
  HOUR: 3_600_000,
  /**
   * Milliseconds in a fixed 24-hour day.
   */
  DAY: 86_400_000,
  /**
   * Milliseconds in seven 24-hour days.
   */
  WEEK: 604_800_000,
} as const

/**
 * Unit key for fixed-duration conversions.
 */
export type TimeUnit = keyof typeof TIME_UNITS

/**
 * Converts time units to milliseconds.
 * @param value - The time value.
 * @param fromUnit - The source unit (default: 'SECOND').
 * @returns The time in milliseconds.
 *
 * @example
 *
 * ```typescript
 * import { convertToMilliseconds } from '@ntnyq/utils'
 *
 * convertToMilliseconds(5, 'SECOND') // 5000
 * convertToMilliseconds(2, 'MINUTE') // 120000
 * convertToMilliseconds(1, 'HOUR') // 3600000
 * ```
 */
export function convertToMilliseconds(
  value: number,
  fromUnit: TimeUnit = 'SECOND',
): number {
  return value * TIME_UNITS[fromUnit]
}

/**
 * Converts milliseconds to specified time unit.
 * @param milliseconds - The time in milliseconds.
 * @param toUnit - The target unit (default: 'SECOND').
 * @returns The time in the specified unit.
 *
 * @example
 *
 * ```typescript
 * import { convertFromMilliseconds } from '@ntnyq/utils'
 *
 * convertFromMilliseconds(5000, 'SECOND') // 5
 * convertFromMilliseconds(120000, 'MINUTE') // 2
 * convertFromMilliseconds(3600000, 'HOUR') // 1
 * ```
 */
export function convertFromMilliseconds(
  milliseconds: number,
  toUnit: TimeUnit = 'SECOND',
): number {
  return milliseconds / TIME_UNITS[toUnit]
}

/**
 * Converts between time units.
 * @param value - The time value.
 * @param fromUnit - The source unit.
 * @param toUnit - The target unit.
 * @returns The converted time.
 *
 * @example
 *
 * ```typescript
 * import { convertTimeUnit } from '@ntnyq/utils'
 *
 * convertTimeUnit(1, 'HOUR', 'MINUTE') // 60
 * convertTimeUnit(120, 'SECOND', 'MINUTE') // 2
 * convertTimeUnit(2, 'WEEK', 'DAY') // 14
 * ```
 */
export function convertTimeUnit(
  value: number,
  fromUnit: TimeUnit,
  toUnit: TimeUnit,
): number {
  const milliseconds = convertToMilliseconds(value, fromUnit)

  return convertFromMilliseconds(milliseconds, toUnit)
}
