import type { AnyFn } from '../types'

/**
 * Selects how {@link throttle} schedules calls during the delay interval.
 */
export interface ThrottleDebounceOptions {
  /**
   * Use debounce behavior when calling {@link throttle}.
   *
   * @default false
   */
  isDebounce?: boolean
}

/**
 * Rejects negative or non-finite delays in milliseconds.
 */
function assertValidDelay(delay: number): void {
  if (!Number.isFinite(delay) || delay < 0) {
    throw new RangeError('Delay must be a non-negative finite number')
  }
}

/**
 * Invokes the first call immediately and keeps the latest pending call
 * for the end of the interval by default.
 *
 * @param delay - Non-negative, finite interval in milliseconds.
 * @param callback - Function to throttle.
 * @param options - Scheduling options.
 * @returns A wrapper with a cancel method for the pending call.
 * @throws {RangeError} If the delay is negative or non-finite.
 *
 * @example
 *
 * ```typescript
 * import { throttle } from '@ntnyq/utils'
 *
 * const onResize = throttle(200, () => console.log('resized'))
 * onResize() // Logs 'resized' immediately.
 * ```
 */
export function throttle<
  // oxlint-disable-next-line typescript/no-invalid-void-type
  T extends AnyFn<undefined | void> | undefined | null,
>(
  delay: number,
  callback: Exclude<T, undefined | null>,
  options: ThrottleDebounceOptions = {},
): T & {
  /**
   * Cancels a pending trailing call.
   *
   * @example
   *
   * ```typescript
   * import { throttle } from '@ntnyq/utils'
   *
   * const update = throttle(200, (value: number) => console.log(value))
   * update(1) // logs 1 immediately
   * update(2) // schedules a trailing call
   * update.cancel()
   * ```
   */
  cancel: () => void
} {
  const { isDebounce = false } = options

  if (isDebounce) {
    return debounce(delay, callback)
  }

  assertValidDelay(delay)

  let lastExec = Number.NEGATIVE_INFINITY
  let timeoutId: ReturnType<typeof setTimeout> | undefined
  let pendingArgs: Parameters<Exclude<T, null | undefined>> | undefined
  let pendingReceiver: unknown

  function clearExistingTimeout() {
    if (timeoutId !== undefined) {
      clearTimeout(timeoutId)
      timeoutId = undefined
    }
  }

  function cancel() {
    clearExistingTimeout()
    pendingArgs = undefined
    pendingReceiver = undefined
  }

  function setPendingCall(
    receiver: unknown,
    args: Parameters<Exclude<T, null | undefined>>,
  ) {
    pendingArgs = args
    pendingReceiver = receiver
  }

  function exec(timestamp = Date.now()) {
    const args = pendingArgs

    if (!args) {
      return
    }

    const receiver = pendingReceiver

    pendingArgs = undefined
    pendingReceiver = undefined
    timeoutId = undefined
    lastExec = timestamp
    callback.apply(receiver, args)
  }

  function wrapper(
    this: unknown,
    ...args: Parameters<Exclude<T, null | undefined>>
  ) {
    const now = Date.now()
    const remaining = delay - (now - lastExec)

    setPendingCall(this, args)

    if (remaining <= 0) {
      clearExistingTimeout()
      exec(now)

      return
    }

    timeoutId ??= setTimeout(exec, remaining)
  }

  wrapper.cancel = cancel

  return wrapper as T & { cancel: () => void }
}

/**
 * Creates a trailing-edge debounced version of a function. The latest call is
 * invoked after no new calls have arrived for the configured delay.
 * @param delay - The debounce delay in milliseconds.
 * @param callback - The function to debounce.
 * @param _options - Accepted for compatibility. Debouncing always uses the trailing edge.
 * @returns A debounced function with a cancel method.
 * @throws {RangeError} If the delay is negative or non-finite.
 *
 * @example
 *
 * ```typescript
 * import { debounce } from '@ntnyq/utils'
 *
 * const onSearch = debounce(300, () => console.log('search'))
 * onSearch() // Logs 'search' after 300 ms without another call.
 * ```
 */
export function debounce<
  // oxlint-disable-next-line typescript/no-invalid-void-type
  T extends AnyFn<undefined | void> | undefined | null,
>(
  delay: number,
  callback: Exclude<T, undefined | null>,
  _options: ThrottleDebounceOptions = {},
): T & {
  /**
   * Cancels the pending debounced call.
   *
   * @example
   *
   * ```typescript
   * import { debounce } from '@ntnyq/utils'
   *
   * const save = debounce(300, () => console.log('saved'))
   * save()
   * save.cancel() // cancels the scheduled save
   * ```
   */
  cancel: () => void
} {
  assertValidDelay(delay)

  let timeoutId: ReturnType<typeof setTimeout> | undefined

  function cancel() {
    if (timeoutId !== undefined) {
      clearTimeout(timeoutId)
      timeoutId = undefined
    }
  }

  function wrapper(
    this: unknown,
    ...args: Parameters<Exclude<T, null | undefined>>
  ) {
    cancel()
    timeoutId = setTimeout(() => {
      timeoutId = undefined
      callback.apply(this, args)
    }, delay)
  }

  wrapper.cancel = cancel

  return wrapper as T & { cancel: () => void }
}
