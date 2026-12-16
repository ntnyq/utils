/**
 * Controls where text is shortened and how the omission is marked.
 */
export interface TruncateOptions {
  /**
   * Maximum output length in UTF-16 code units, including the suffix.
   */
  maxLength: number

  /**
   * Text inserted where characters are removed.
   *
   * @default '...'
   */
  suffix?: string

  /**
   * Truncation position.
   *
   * @default 'end'
   */
  position?: 'end' | 'start' | 'middle'

  /**
   * Try to keep whole words for end and start truncation.
   *
   * @default false
   */
  preserveWords?: boolean
}

/**
 * Drops a partial word at the cut unless doing so would remove the entire
 * fragment.
 */
function trimByWordBoundary(input: string, position: 'start' | 'end'): string {
  if (!/\s/u.test(input)) {
    return input
  }

  if (position === 'end') {
    const candidate = input.replace(/\s+\S*$/u, '')

    return candidate || input
  }

  const candidate = input.replace(/^\S*\s+/u, '')

  return candidate || input
}

/**
 * Shortens text at the start, middle, or end to fit the requested length.
 * @param input - Source string.
 * @param options - Truncation options.
 * @returns The original text if it fits, an empty string for non-positive
 * lengths, or the shortened text with the suffix clipped to fit.
 *
 * @example
 *
 * ```typescript
 * import { truncate } from '@ntnyq/utils'
 *
 * const result = truncate('The quick brown fox', { maxLength: 10 })
 * console.log(result) // => 'The qui...'
 * ```
 */
export function truncate(input: string, options: TruncateOptions): string {
  const {
    maxLength,
    suffix = '...',
    position = 'end',
    preserveWords = false,
  } = options

  if (maxLength <= 0) {
    return ''
  }

  if (input.length <= maxLength) {
    return input
  }

  if (suffix.length >= maxLength) {
    return suffix.slice(0, maxLength)
  }

  const available = maxLength - suffix.length

  if (position === 'start') {
    let tail = input.slice(-available)

    if (preserveWords) {
      const previousCharacter = input.charAt(input.length - tail.length - 1)

      tail =
        /^\s/u.test(tail) || /\s/u.test(previousCharacter)
          ? tail.trimStart()
          : trimByWordBoundary(tail, 'start')
    }

    return `${suffix}${tail}`
  }

  if (position === 'middle') {
    const leftLength = Math.ceil(available / 2)
    const rightLength = Math.floor(available / 2)

    return `${input.slice(0, leftLength)}${suffix}${input.slice(input.length - rightLength)}`
  }

  let head = input.slice(0, available)

  if (preserveWords) {
    const nextCharacter = input.charAt(head.length)

    head =
      /\s$/u.test(head) || /\s/u.test(nextCharacter)
        ? head.trimEnd()
        : trimByWordBoundary(head, 'end')
  }

  return `${head}${suffix}`
}
