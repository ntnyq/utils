import type { Awaitable } from '../types'
import { raceWithSignal } from './raceWithSignal'

/**
 * Largest supported timer delay in milliseconds. Node.js resets larger delays
 * to 1 ms.
 */
const MAX_TIMER_DELAY = 2_147_483_647

/**
 * Attempt details shared by the operation, retry predicate, and backoff
 * callback.
 */
export interface RetryContext {
  /**
   * Current attempt number, starting at 1.
   */
  attempt: number

  /**
   * Maximum number of attempts.
   */
  maxAttempts: number

  /**
   * Signal provided to {@link retry}.
   */
  signal: AbortSignal | undefined
}

/**
 * Computes the delay in milliseconds after a failed attempt. The result must
 * be between 0 and 2,147,483,647 inclusive.
 */
export type RetryBackoff = (error: unknown, context: RetryContext) => number

/**
 * Performs one attempt and returns its result directly or through a promise.
 */
export type RetryOperation<Value> = (context: RetryContext) => Awaitable<Value>

/**
 * Decides whether to retry a failure while attempts remain.
 */
export type RetryPredicate = (
  error: unknown,
  context: RetryContext,
) => Awaitable<boolean>

/**
 * Controls which failures to retry, how often to retry, and when to stop.
 */
export interface RetryOptions {
  /**
   * Delay in milliseconds between attempts. A callback can vary the delay
   * based on the error and attempt number. Both forms accept delays from
   * 0 to 2,147,483,647 ms inclusive.
   *
   * @default 0
   */
  backoff?: number | RetryBackoff

  /**
   * Maximum number of attempts, including the initial call.
   *
   * @default 3
   */
  maxAttempts?: number

  /**
   * Decides whether a failed operation should be attempted again.
   *
   * @default () => true
   */
  shouldRetry?: RetryPredicate

  /**
   * Stops waiting for the operation, retry decision, or backoff delay.
   * Active operations can observe this signal to cancel their own work.
   */
  signal?: AbortSignal
}

/**
 * Rejects backoff delays outside the supported timer range.
 */
function assertValidDelay(delay: number): void {
  if (!Number.isFinite(delay) || delay < 0 || delay > MAX_TIMER_DELAY) {
    throw new RangeError(
      `Retry backoff must be between 0 and ${MAX_TIMER_DELAY} ms inclusive`,
    )
  }
}

/**
 * Requires a positive integer count that includes the first attempt.
 */
function assertValidMaxAttempts(maxAttempts: number): void {
  if (!Number.isInteger(maxAttempts) || maxAttempts <= 0) {
    throw new RangeError('Retry maxAttempts must be a positive integer')
  }
}

/**
 * Skips work if already aborted and stops waiting when the signal aborts.
 */
async function runWithAbort<Value>(
  operation: () => Awaitable<Value>,
  signal: AbortSignal | undefined,
): Promise<Value> {
  signal?.throwIfAborted()

  if (!signal) {
    return await operation()
  }

  return raceWithSignal(
    Promise.resolve().then(() => {
      signal.throwIfAborted()

      return operation()
    }),
    signal,
  )
}

/**
 * Waits for the requested milliseconds, clearing the timer on cancellation. A
 * zero delay skips the timer.
 */
async function waitForBackoff(
  delay: number,
  signal: AbortSignal | undefined,
): Promise<void> {
  signal?.throwIfAborted()

  if (delay === 0) {
    return
  }

  await new Promise<void>((resolve, reject) => {
    const timeout = {
      id: undefined as ReturnType<typeof setTimeout> | undefined,
    }

    function handleAbort() {
      if (timeout.id !== undefined) {
        clearTimeout(timeout.id)
      }

      signal?.removeEventListener('abort', handleAbort)
      // oxlint-disable-next-line typescript/prefer-promise-reject-errors -- Preserve the caller's exact abort reason.
      reject(signal?.reason)
    }

    timeout.id = setTimeout(() => {
      signal?.removeEventListener('abort', handleAbort)
      resolve()
    }, delay)

    signal?.addEventListener('abort', handleAbort, { once: true })

    if (signal?.aborted === true) {
      handleAbort()
    }
  })
}

/**
 * Retries a synchronous or asynchronous operation.
 *
 * The operation receives a 1-based attempt number and the configured signal.
 * A backoff callback can derive the next delay from the failure and attempt
 * context.
 *
 * @param operation - Operation to execute.
 * @param options - Attempt, backoff, filtering, and cancellation options.
 * @returns The first successful result. Rejects with the last operation error
 * when attempts run out or the retry predicate returns false.
 * Invalid attempt counts or delays reject with a `RangeError`. Cancellation
 * rejects with the signal's reason.
 *
 * @example
 *
 * ```typescript
 * import { retry } from '@ntnyq/utils'
 *
 * const result = await retry(
 *   ({ signal }) => fetch('/api/data', { signal: signal ?? null }),
 *   {
 *     backoff: (_error, { attempt }) => 100 * 2 ** (attempt - 1),
 *     maxAttempts: 3,
 *     shouldRetry: error => error instanceof TypeError,
 *   },
 * )
 * console.log(result.status) // HTTP status of the first fulfilled request.
 * ```
 */
export async function retry<Value>(
  operation: RetryOperation<Value>,
  options: RetryOptions = {},
): Promise<Value> {
  const {
    backoff = 0,
    maxAttempts = 3,
    shouldRetry = () => true,
    signal,
  } = options

  assertValidMaxAttempts(maxAttempts)

  if (typeof backoff === 'number') {
    assertValidDelay(backoff)
  }

  signal?.throwIfAborted()

  for (let attempt = 1; ; attempt++) {
    const context: RetryContext = {
      attempt,
      maxAttempts,
      signal,
    }

    try {
      // Retry attempts are intentionally sequential.
      // oxlint-disable-next-line no-await-in-loop
      return await runWithAbort(() => operation(context), signal)
    } catch (error) {
      if (signal?.aborted === true) {
        throw signal.reason
      }

      if (attempt >= maxAttempts) {
        throw error
      }

      // A retry decision must complete before the next attempt is scheduled.
      // oxlint-disable-next-line no-await-in-loop
      const canRetry = await runWithAbort(
        () => shouldRetry(error, context),
        signal,
      )

      if (!canRetry) {
        throw error
      }

      const delay =
        typeof backoff === 'function' ? backoff(error, context) : backoff

      assertValidDelay(delay)
      // Backoff is part of the sequential retry lifecycle.
      // oxlint-disable-next-line no-await-in-loop
      await waitForBackoff(delay, signal)
    }
  }
}
