// Separate overloads preserve callback contextual typing.
// oxlint-disable typescript/unified-signatures

/**
 * Ascending or descending order for a sort key.
 */
export type OrderByDirection = 'asc' | 'desc'

/**
 * Placement of missing values, NaN, and invalid dates in either direction.
 */
export type OrderByNulls = 'first' | 'last'

/**
 * Value types supported by the built-in sort comparator.
 */
export type OrderByComparable = bigint | boolean | Date | number | string

/**
 * A sort key that may be missing.
 */
export type OrderByValue = OrderByComparable | null | undefined

/**
 * Keys whose non-nullish property values can be compared by {@link orderBy}.
 */
type OrderableKey<T> = {
  [Key in keyof T]-?: Exclude<
    T[Key],
    null | undefined
  > extends OrderByComparable
    ? Key
    : never
}[keyof T]

/**
 * A property key or callback that extracts a sort value from an item.
 */
export type OrderBySelector<T> = OrderableKey<T> | ((item: T) => OrderByValue)

/**
 * Controls sort direction, empty values, and string comparison.
 */
export interface OrderByOptions {
  /**
   * Sort direction for every selector, or one direction per selector.
   *
   * Missing directions default to `asc`.
   *
   * @default `asc`
   */
  directions?: OrderByDirection | readonly OrderByDirection[]

  /**
   * Position of null, undefined, NaN, and invalid Date values.
   *
   * This position is not reversed for descending sorts.
   *
   * @default `last`
   */
  nulls?: OrderByNulls

  /**
   * Optional locale-aware string comparator.
   *
   * Without a collator, strings use JavaScript's deterministic UTF-16
   * lexicographic order.
   */
  collator?: Intl.Collator
}

/**
 * Ascending precedence for values of different types, without coercion.
 */
const ORDER_VALUE_RANK = {
  /**
   * Big integers follow booleans.
   */
  bigint: 1,
  /**
   * Booleans sort first.
   */
  boolean: 0,
  /**
   * Dates follow numbers.
   */
  date: 3,
  /**
   * Numbers follow big integers.
   */
  number: 2,
  /**
   * Strings sort last.
   */
  string: 4,
} as const

/**
 * Checks whether the configured null placement applies to a sort value.
 */
function isEmptyOrderValue(value: OrderByValue): boolean {
  return (
    value === null ||
    value === undefined ||
    (typeof value === 'number' && Number.isNaN(value)) ||
    (value instanceof Date && Number.isNaN(value.getTime()))
  )
}

/**
 * Looks up the type precedence of a non-empty sort value.
 */
function getValueRank(value: OrderByComparable): number {
  if (typeof value === 'boolean') {
    return ORDER_VALUE_RANK.boolean
  }

  if (typeof value === 'bigint') {
    return ORDER_VALUE_RANK.bigint
  }

  if (typeof value === 'number') {
    return ORDER_VALUE_RANK.number
  }

  if (value instanceof Date) {
    return ORDER_VALUE_RANK.date
  }

  return ORDER_VALUE_RANK.string
}

/**
 * Compares strings using the supplied collator or UTF-16 code unit order.
 */
function compareStrings(
  left: string,
  right: string,
  collator: Intl.Collator | undefined,
): number {
  if (collator) {
    return collator.compare(left, right)
  }

  if (left === right) {
    return 0
  }

  return left < right ? -1 : 1
}

/**
 * Compares non-empty values by type first, then by value within each type.
 */
function compareValues(
  left: OrderByComparable,
  right: OrderByComparable,
  collator: Intl.Collator | undefined,
): number {
  if (typeof left === 'string' && typeof right === 'string') {
    return compareStrings(left, right, collator)
  }

  if (left instanceof Date && right instanceof Date) {
    return left.getTime() - right.getTime()
  }

  const leftRank = getValueRank(left)
  const rightRank = getValueRank(right)

  if (leftRank !== rightRank) {
    return leftRank - rightRank
  }

  if (left === right) {
    return 0
  }

  return left < right ? -1 : 1
}

/**
 * Rejects unsupported selector results before sorting starts.
 */
function assertOrderByValue(value: unknown): asserts value is OrderByValue {
  if (
    value === null ||
    value === undefined ||
    typeof value === 'bigint' ||
    typeof value === 'boolean' ||
    typeof value === 'number' ||
    typeof value === 'string' ||
    value instanceof Date
  ) {
    return
  }

  throw new TypeError('Order selector must return a comparable value')
}

/**
 * Distinguishes a list of sort criteria from a single key or callback.
 */
function isSelectorList<T>(
  selectors: OrderBySelector<T> | readonly OrderBySelector<T>[],
): selectors is readonly OrderBySelector<T>[] {
  return Array.isArray(selectors)
}

/**
 * Rejects unknown sort directions and null placements.
 */
function validateOptions(options: OrderByOptions): void {
  const { directions = 'asc', nulls = 'last' } = options
  const values = Array.isArray(directions) ? directions : [directions]

  if (values.some(direction => direction !== 'asc' && direction !== 'desc')) {
    throw new TypeError('Sort direction must be "asc" or "desc"')
  }

  if (!['first', 'last'].includes(nulls)) {
    throw new TypeError('Null position must be "first" or "last"')
  }
}

/**
 * Resolves a shared or per-selector direction, using ascending order for
 * omitted entries.
 */
function getDirection(
  directions: OrderByDirection | readonly OrderByDirection[],
  index: number,
): OrderByDirection {
  return typeof directions === 'string'
    ? directions
    : (directions[index] ?? 'asc')
}

/**
 * Evaluates a selector and validates its result. Property access on a nullish
 * item yields `undefined`.
 */
function selectValue<T>(item: T, selector: OrderBySelector<T>): OrderByValue {
  let value: unknown

  if (typeof selector === 'function') {
    value = selector(item)
  } else if (item === null || item === undefined) {
    value = undefined
  } else {
    value = (item as Record<PropertyKey, unknown>)[selector]
  }

  assertOrderByValue(value)

  return value
}

/**
 * Applies null placement before reversing non-empty comparisons for
 * descending order.
 */
function compareSelectedValues(
  left: OrderByValue,
  right: OrderByValue,
  direction: OrderByDirection,
  nulls: OrderByNulls,
  collator: Intl.Collator | undefined,
): number {
  const leftIsEmpty = isEmptyOrderValue(left)
  const rightIsEmpty = isEmptyOrderValue(right)

  if (leftIsEmpty && rightIsEmpty) {
    return 0
  }

  if (leftIsEmpty) {
    return nulls === 'first' ? -1 : 1
  }

  if (rightIsEmpty) {
    return nulls === 'first' ? 1 : -1
  }

  const compared = compareValues(
    left as OrderByComparable,
    right as OrderByComparable,
    collator,
  )

  return direction === 'desc' ? -compared : compared
}

/**
 * Stably sorts an array by one or more property keys or selectors.
 *
 * The source array is never mutated. Sparse slots are read as undefined.
 * Nullish values, NaN, and invalid dates use the configured null position
 * independently of sort direction.
 *
 * @param array - Source array.
 * @param selector - Callback that extracts a sort value from each item.
 * @param options - Direction, null placement, and string comparison options.
 * @returns A sorted copy of the source array.
 * @throws {TypeError} For invalid values, directions, or null placement.
 *
 * @example
 *
 * ```typescript
 * import { orderBy } from '@ntnyq/utils'
 *
 * orderBy([2, 1, 3], value => value) // => [1, 2, 3]
 *
 * const rows = [
 *   { team: 'b', score: 1 },
 *   { team: 'a', score: 2 },
 *   { team: 'a', score: 1 },
 * ]
 *
 * const result = orderBy(rows, ['team', 'score'], {
 *   directions: ['asc', 'desc'],
 * })
 * console.log(result.map(row => row.score)) // => [2, 1, 1]
 * ```
 */
export function orderBy<T>(
  array: readonly T[],
  selector: (item: T) => OrderByValue,
  options?: OrderByOptions,
): T[]

/**
 * Stably sorts a copy of the array by the selected property.
 * @param array - Source array.
 * @param selector - Property to compare on each item.
 * @param options - Direction, null placement, and string comparison options.
 * @returns A new array with equal values in source order.
 */
export function orderBy<T>(
  array: readonly T[],
  selector: OrderableKey<T>,
  options?: OrderByOptions,
): T[]

/**
 * Stably sorts a copy of the array by multiple criteria.
 * @param array - Source array.
 * @param selectors - Keys or callbacks in priority order. An empty list
 * preserves the input order.
 * @param options - Directions, null placement, and string comparison options.
 * @returns A new array with ties resolved in source order.
 */
export function orderBy<T>(
  array: readonly T[],
  selectors: readonly OrderBySelector<T>[],
  options?: OrderByOptions,
): T[]

export function orderBy<T>(
  array: readonly T[],
  selectors: OrderBySelector<T> | readonly OrderBySelector<T>[],
  options: OrderByOptions = {},
): T[] {
  validateOptions(options)

  const normalizedSelectors = isSelectorList(selectors)
    ? selectors
    : [selectors]

  if (normalizedSelectors.length === 0) {
    return [...array]
  }

  const { collator, directions = 'asc', nulls = 'last' } = options

  const entries = Array.from(array, (item, index) => ({
    index,
    item,
    values: normalizedSelectors.map(selector => selectValue(item, selector)),
  }))

  return entries
    .sort((leftEntry, rightEntry) => {
      for (
        let selectorIndex = 0;
        selectorIndex < normalizedSelectors.length;
        selectorIndex++
      ) {
        const leftValue = leftEntry.values[selectorIndex]
        const rightValue = rightEntry.values[selectorIndex]
        const compared = compareSelectedValues(
          leftValue,
          rightValue,
          getDirection(directions, selectorIndex),
          nulls,
          collator,
        )

        if (compared !== 0) {
          return compared
        }
      }

      return leftEntry.index - rightEntry.index
    })
    .map(entry => entry.item)
}
