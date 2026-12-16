/**
 * Waits for a timer to expire.
 *
 * @param ms - Delay in milliseconds.
 * @returns A promise that resolves when the timer fires.
 *
 * @example
 *
 * ```typescript
 * import { waitFor } from '@ntnyq/utils'
 * await waitFor(3e3)
 * // Execution resumes after about three seconds.
 * ```
 */
export async function waitFor(ms: number): Promise<void> {
  // oxlint-disable-next-line no-promise-executor-return
  return new Promise<void>(resolve => setTimeout(resolve, ms))
}
