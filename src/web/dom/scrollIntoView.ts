/**
 * Native scrolling options plus an optional container for visibility checks.
 */
export interface ScrollElementIntoViewOptions extends ScrollIntoViewOptions {
  /**
   * Container whose bounds determine whether scrolling is needed. Using
   * the document body delegates directly to the native method.
   * @default `document.body`
   */
  parent?: HTMLElement
}

/**
 * Calls `scrollIntoView` unless a custom container fully encloses the element.
 * @param element - The target element to reveal.
 * @param options - Scrolling behavior and parent container options.
 * @returns Nothing.
 *
 * @example
 *
 * ```typescript
 * import { scrollElementIntoView } from '@ntnyq/utils'
 *
 * const element = document.getElementById('target')!
 * scrollElementIntoView(element, { behavior: 'smooth' })
 * ```
 */
export function scrollElementIntoView(
  element: HTMLElement,
  options: ScrollElementIntoViewOptions = {},
): void {
  const body = document.body
  const { parent = body, ...scrollIntoViewOptions } = options

  if (parent === body) {
    element.scrollIntoView(scrollIntoViewOptions)

    return
  }

  const parentRect = parent.getBoundingClientRect()
  const elementRect = element.getBoundingClientRect()
  const isOutOfView =
    elementRect.left < parentRect.left ||
    elementRect.right > parentRect.right ||
    elementRect.top < parentRect.top ||
    elementRect.bottom > parentRect.bottom

  if (isOutOfView) {
    element.scrollIntoView(scrollIntoViewOptions)
  }
}
