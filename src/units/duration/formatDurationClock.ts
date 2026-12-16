/**
 * Selects the largest time unit shown by {@link formatDurationClock}.
 */
export interface FormatDurationClockOptions {
  /**
   * Displays cumulative hours or cumulative minutes.
   * @default 'hours'
   */
  mode?: 'hours' | 'totalMinutes'
}

/**
 * Formats elapsed seconds as a clock, with cumulative hours or minutes.
 * Fractional seconds are rounded down. Negative and non-finite inputs use zero.
 *
 * @param seconds - Elapsed time in seconds. Values above Number.MAX_SAFE_INTEGER may lose precision.
 * @param options - Clock display mode.
 * @returns An `HH:mm:ss` or cumulative `mm:ss` string.
 *
 * @example
 *
 * ```typescript
 * import { formatDurationClock } from '@ntnyq/utils'
 *
 * formatDurationClock(90_061) // '25:01:01'
 * formatDurationClock(3_661, { mode: 'totalMinutes' }) // '61:01'
 * ```
 */
export function formatDurationClock(
  seconds: number,
  options: FormatDurationClockOptions = {},
): string {
  const wholeSeconds = Number.isFinite(seconds)
    ? Math.max(0, Math.floor(seconds))
    : 0
  const minutes = Math.floor(wholeSeconds / 60)
  const remainingSeconds = wholeSeconds % 60
  const parts =
    options.mode === 'totalMinutes'
      ? [minutes, remainingSeconds]
      : [Math.floor(minutes / 60), minutes % 60, remainingSeconds]

  return parts.map(value => value.toString().padStart(2, '0')).join(':')
}
