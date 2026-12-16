/**
 * Calls `func` at most once, forwarding the receiver and arguments.
 * The first call counts even if `func` throws.
 *
 * @param func - The function to restrict.
 * @returns A wrapper that returns `true` when the first call completes and
 * `false` on subsequent calls.
 *
 * @example
 *
 * ```typescript
 * import { once } from '@ntnyq/utils'
 *
 * const initialize = once(() => {
 *   console.log('Initialized')
 * })
 *
 * initialize() // Logs 'Initialized' and returns true.
 * initialize() // => false
 * ```
 */
export function once<T extends unknown[]>(
  func: (...args: T) => void,
): (...args: T) => boolean {
  let called = false

  return function (this: unknown, ...args: T): boolean {
    if (called) {
      return false
    }

    called = true
    func.apply(this, args)

    return true
  }
}
