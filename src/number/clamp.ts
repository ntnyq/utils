/**
 * Clamps a number to an inclusive range, swapping reversed bounds.
 * @param value - Number to constrain.
 * @param min - Lower bound. Defaults to negative infinity.
 * @param max - Upper bound. Defaults to positive infinity.
 * @returns The input within range, otherwise the nearest endpoint.
 *
 * @example
 *
 * ```typescript
 * import { clamp } from '@ntnyq/utils'
 *
 * const result = clamp(15, 0, 10)
 * console.log(result) // => 10
 * ```
 */
export function clamp(
  value: number,
  min: number = Number.NEGATIVE_INFINITY,
  max: number = Number.POSITIVE_INFINITY,
): number {
  const [low, high] = [Math.min(min, max), Math.max(min, max)]

  return Math.min(Math.max(value, low), high)
}
