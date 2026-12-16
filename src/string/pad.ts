/**
 * Fixed width and fill string for {@link createPadString}.
 */
export interface CreatePadStringOptions {
  /**
   * Target width in UTF-16 code units. Zero produces an empty string.
   */
  length: number
  /**
   * Fill string repeated to the left of the input.
   */
  char: string
}

/**
 * Creates a function that left-pads a string to a fixed length.
 * @param options - Padding options including target length and fill character.
 * @returns A function that keeps the rightmost `length` code units after padding.
 *
 * @example
 *
 * ```typescript
 * import { createPadString } from '@ntnyq/utils'
 *
 * const pad = createPadString({ length: 5, char: '0' })
 * console.log(pad('42')) // => '00042'
 * ```
 */
export function createPadString(
  options: CreatePadStringOptions,
): (value: string) => string {
  const { length, char } = options

  return (value: string) =>
    length === 0 ? '' : (char.repeat(length) + value).slice(-length)
}
