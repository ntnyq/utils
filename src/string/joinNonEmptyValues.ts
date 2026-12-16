/**
 * Input entry accepted by {@link joinNonEmptyValues}, including nullish
 * placeholders.
 */
type JoinableValue = string | number | null | undefined

/**
 * Controls how retained entries are joined.
 */
export interface JoinNonEmptyValuesOptions {
  /**
   * Text inserted between consecutive retained values.
   * @default ''
   */
  separator?: string
}

/**
 * Joins non-empty strings and numbers into a single string.
 * @param array - Values to join. Empty strings, nullish entries, and NaN are skipped.
 * @param options - An object of options.
 * @returns The joined values, including zero, or an empty string if none remain.
 *
 * @example
 *
 * ```typescript
 * import { joinNonEmptyValues } from '@ntnyq/utils'
 *
 * const result = joinNonEmptyValues(['hello', '', 'world'], {
 *   separator: ' ',
 * })
 * console.log(result) // => 'hello world'
 * ```
 */
export function joinNonEmptyValues(
  array: readonly JoinableValue[],
  options: JoinNonEmptyValuesOptions = {},
): string {
  const { separator = '' } = options

  if (!Array.isArray(array) || !array.length) {
    return ''
  }

  return array.filter(i => Boolean(i) || i === 0).join(separator)
}
