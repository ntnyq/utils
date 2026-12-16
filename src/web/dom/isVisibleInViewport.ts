/**
 * Checks whether the element's bounding rectangle intersects the viewport.
 * @param element - Element whose bounds are measured.
 * @param targetWindow - Window providing the viewport size. Defaults to the current window.
 * @returns True for partial or full overlap. Returns false without a window.
 *
 * @example
 *
 * ```typescript
 * import { isElementVisibleInViewport } from '@ntnyq/utils'
 *
 * const element = document.getElementById('app')!
 * const result = isElementVisibleInViewport(element)
 * console.log(result) // => true if any part of the element is in the viewport
 * ```
 */
export function isElementVisibleInViewport(
  element: HTMLElement,
  targetWindow?: Window,
): boolean {
  const activeWindow =
    targetWindow ?? (typeof window === 'undefined' ? undefined : window)

  if (!activeWindow) {
    return false
  }

  const { top, left, bottom, right } = element.getBoundingClientRect()
  const { innerWidth, innerHeight } = activeWindow

  return bottom > 0 && top < innerHeight && right > 0 && left < innerWidth
}
