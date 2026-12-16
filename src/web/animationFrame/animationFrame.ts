/**
 * @file animationFrame.ts
 */

import { isBrowser } from '../environment'

/**
 * Gets the active global root object.
 * @returns The browser window or `globalThis` outside the browser.
 *
 * @example
 *
 * ```typescript
 * import { getGlobalRoot } from '@ntnyq/utils'
 *
 * const root = getGlobalRoot()
 * console.log(root === globalThis) // => true
 * ```
 */
export function getGlobalRoot(): Window | typeof globalThis {
  return isBrowser() ? window : globalThis
}

/**
 * Schedules a callback for the next animation frame.
 *
 * @param fn - Callback receiving the frame timestamp in milliseconds.
 * @returns A request ID that can be passed to {@link cancelFrame}.
 *
 * @example
 *
 * ```typescript
 * import { requestFrame } from '@ntnyq/utils'
 *
 * const id = requestFrame(() => console.log('paint'))
 * console.log(typeof id) // => 'number'
 * ```
 */
export function requestFrame(fn: FrameRequestCallback): number {
  const root = getGlobalRoot()
  const raf = root.requestAnimationFrame

  return raf.call(root, fn)
}

/**
 * Cancels a pending animation frame callback.
 *
 * @param id - Request ID returned by {@link requestFrame}.
 *
 * @example
 *
 * ```typescript
 * import { cancelFrame, requestFrame } from '@ntnyq/utils'
 *
 * const id = requestFrame(() => console.log('paint'))
 * cancelFrame(id) // Prevents the pending callback from logging.
 * ```
 */
export function cancelFrame(id: number): void {
  const root = getGlobalRoot()
  const caf = root.cancelAnimationFrame

  return caf.call(root, id)
}
