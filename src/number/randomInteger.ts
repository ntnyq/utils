/**
 * Controls whether the upper endpoint is eligible for sampling.
 */
export interface RandomIntegerOptions {
  /**
   * Include the larger bound when it is an integer.
   *
   * @default false
   */
  includeMax?: boolean
}

/**
 * Samples an integer between the bounds, swapping them if reversed.
 * Equal safe integer bounds always return that integer.
 * Integer bounds and the number of possible results must fit safe precision.
 *
 * @param min - First bound, paired with zero when used alone.
 * @param max - Second bound. The larger bound is excluded by default.
 * @param options - Controls inclusion of the upper bound.
 * @returns A random integer within the range.
 * @throws {RangeError} If the bounds are non-finite, the range contains no
 * integers, or the integer bounds or range size exceed safe precision.
 *
 * @example
 *
 * ```typescript
 * import { randomInteger } from '@ntnyq/utils'
 *
 * const result = randomInteger(10)
 * console.log(result) // => a number between 0 and 9
 * ```
 */
export function randomInteger(
  min: number,
  max?: number,
  options: RandomIntegerOptions = {},
): number {
  const [start, end] = max === undefined ? [0, min] : [min, max]

  if (!Number.isFinite(start) || !Number.isFinite(end)) {
    throw new RangeError('Random integer bounds must be finite')
  }

  const [minimum, maximum] = start > end ? [end, start] : [start, end]

  if (minimum === maximum && Number.isSafeInteger(minimum)) {
    return minimum
  }

  const lower = Math.ceil(minimum)
  const { includeMax = false } = options
  const upper = includeMax ? Math.floor(maximum) : Math.ceil(maximum) - 1

  if (lower > upper) {
    throw new RangeError('Random integer range contains no integers')
  }

  const size = upper - lower + 1

  if (
    !Number.isSafeInteger(lower) ||
    !Number.isSafeInteger(upper) ||
    !Number.isSafeInteger(size)
  ) {
    throw new RangeError(
      'Random integer bounds and range size must be safe integers',
    )
  }

  return Math.floor(Math.random() * size) + lower
}
