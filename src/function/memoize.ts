import type { AnyFn } from '../types'

/**
 * Controls cache key selection and eviction for {@link memoize}.
 * @template Args - Arguments passed to the original function.
 * @template Key - Key produced by the custom resolver.
 */
export interface MemoizeOptions<Args extends unknown[], Key> {
  /**
   * Resolves a cache key from arguments. By default the cache compares both
   * the receiver and arguments using `Object.is`.
   */
  resolver?: (...args: Args) => Key

  /**
   * Maximum cache size. When exceeded, the oldest entry is evicted. Supply a
   * positive integer or omit the limit for an unbounded cache.
   */
  maxSize?: number
}

/**
 * A callable with access to its cached results and a method to clear them.
 */
export type MemoizedFunction<Fn extends AnyFn> = ((
  this: ThisParameterType<Fn>,
  ...args: Parameters<Fn>
) => ReturnType<Fn>) & {
  /**
   * Cached results indexed by resolver keys or opaque default keys.
   */
  cache: Map<unknown, ReturnType<Fn>>

  /**
   * Clears all cached results.
   *
   * @example
   *
   * ```typescript
   * import { memoize } from '@ntnyq/utils'
   *
   * const square = memoize((value: number) => value ** 2)
   * square(4)
   * square.clear()
   * console.log(square.cache.size) // => 0
   * ```
   */
  clear: () => void
}

/**
 * Associates one receiver and argument list with an opaque cache key.
 */
interface DefaultCacheEntry {
  /**
   * Argument values in call order.
   */
  args: readonly unknown[]
  /**
   * The `this` value used for the call.
   */
  receiver: unknown
  /**
   * Object used as the key in the exposed cache.
   */
  key: object
}

/**
 * Keeps argument identities in sync with mutations of the exposed cache.
 */
class MemoizeCache<Value> extends Map<unknown, Value> {
  /**
   * Call identities retained while their keys remain cached.
   */
  readonly #defaultEntries: DefaultCacheEntry[]

  /**
   * Shares the identity list used to look up default keys.
   */
  constructor(entries: DefaultCacheEntry[]) {
    super()
    this.#defaultEntries = entries
  }

  /**
   * Releases all results and their corresponding call identities.
   */
  override clear(): void {
    super.clear()
    this.#defaultEntries.length = 0
  }

  /**
   * Removes a cached result and releases its receiver and arguments.
   */
  override delete(key: unknown): boolean {
    const isDeleted = super.delete(key)
    const entryIndex = this.#defaultEntries.findIndex(
      entry => entry.key === key,
    )

    if (entryIndex !== -1) {
      this.#defaultEntries.splice(entryIndex, 1)
    }

    return isDeleted
  }
}

/**
 * Finds a key by comparing the receiver and each argument with `Object.is`.
 * Returns `undefined` for a new call.
 */
function findDefaultKey(
  entries: readonly DefaultCacheEntry[],
  receiver: unknown,
  args: readonly unknown[],
): object | undefined {
  return entries.find(
    entry =>
      Object.is(entry.receiver, receiver) &&
      entry.args.length === args.length &&
      entry.args.every((arg, index) => Object.is(arg, args[index])),
  )?.key
}

/**
 * Memoizes a function with collision-free default argument identity matching,
 * optional custom key resolution, and an optional cache size limit.
 * @param func - Function to memoize.
 * @param options - Memoize options.
 * @returns Memoized function with cache helpers.
 * @throws {RangeError} When a supplied `maxSize` is not a positive integer.
 *
 * @example
 *
 * ```typescript
 * import { memoize } from '@ntnyq/utils'
 *
 * const createPoint = memoize((x: number, y: number) => ({ x, y }))
 * const point = createPoint(2, 3)
 * console.log(createPoint(2, 3) === point) // => true
 * ```
 */
export function memoize<Fn extends AnyFn, Key = unknown>(
  func: Fn,
  options: MemoizeOptions<Parameters<Fn>, Key> = {},
): MemoizedFunction<Fn> {
  const { resolver, maxSize } = options

  if (maxSize !== undefined && (!Number.isInteger(maxSize) || maxSize <= 0)) {
    throw new RangeError('Memoize maxSize must be a positive integer')
  }

  const defaultEntries: DefaultCacheEntry[] = []
  const cache = new MemoizeCache<ReturnType<Fn>>(defaultEntries)

  const memoized = function memoizedFn(
    this: ThisParameterType<Fn>,
    ...args: Parameters<Fn>
  ) {
    let key: unknown
    let newEntry: DefaultCacheEntry | undefined

    if (resolver) {
      key = resolver(...args)
    } else {
      key = findDefaultKey(defaultEntries, this, args)

      if (key === undefined) {
        const newKey = {}

        key = newKey
        newEntry = { args: [...args], receiver: this, key: newKey }
      }
    }

    if (cache.has(key)) {
      return cache.get(key) as ReturnType<Fn>
    }

    const value = func.apply(this, args) as ReturnType<Fn>

    cache.set(key, value)

    if (newEntry) {
      defaultEntries.push(newEntry)
    }

    if (maxSize !== undefined && cache.size > maxSize) {
      const oldestKey = cache.keys().next().value

      cache.delete(oldestKey)
    }

    return value
  } as MemoizedFunction<Fn>

  memoized.cache = cache
  memoized.clear = () => {
    cache.clear()
  }

  return memoized
}
