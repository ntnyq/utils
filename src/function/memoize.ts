import type { AnyFn } from '../types'

/**
 * Controls cache key selection and eviction for {@link memoize}.
 * @template Args - Arguments passed to the original function.
 * @template Key - Key produced by the custom resolver.
 */
export interface MemoizeOptions<Args extends unknown[], Key> {
  /**
   * Resolves a cache key from arguments alone.
   * @default Compare the receiver and each argument using `Object.is`.
   */
  resolver?: (...args: Args) => Key

  /**
   * Maximum cache size. When exceeded, the oldest entry is evicted. Supply a
   * positive integer.
   * @default No size limit.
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
 * Distinguishes -0 from +0 because Map treats both as the same key.
 */
const NEGATIVE_ZERO = Symbol('negative zero')

/**
 * Each path starts with the receiver and continues with one edge per argument.
 * A node can hold a result key and also be a prefix of longer calls.
 */
interface CacheNode {
  /**
   * Next nodes indexed by the receiver at the root and by arguments below it.
   */
  children?: Map<unknown, CacheNode>

  /**
   * Opaque result key for a call ending at this node.
   */
  key?: object

  /**
   * Previous node on the path, used to prune unused prefixes on deletion.
   */
  parent?: CacheNode

  /**
   * Key under which the parent stores this node, including the -0 sentinel.
   */
  part?: unknown
}

/**
 * Keeps argument identities in sync with mutations of the exposed cache.
 */
class MemoizeCache<Value> extends Map<unknown, Value> {
  /**
   * Starting point shared by all calls using default keys.
   */
  readonly #root: CacheNode = {}

  /**
   * Locates the path to prune when a caller deletes a default key.
   */
  readonly #nodes = new Map<unknown, CacheNode>()

  /**
   * Looks up a call by receiver and argument identity.
   * @param receiver - The call's `this` value, compared before the arguments.
   * @param args - Arguments in call order.
   * @param create - Allocate missing nodes after a successful call.
   * @returns The cache key, or `undefined` on a lookup miss.
   */
  defaultKey(
    receiver: unknown,
    args: readonly unknown[],
    create = false,
  ): object | undefined {
    let node = this.#root

    for (let index = -1; index < args.length; index++) {
      const value = index === -1 ? receiver : args[index]
      const part = Object.is(value, -0) ? NEGATIVE_ZERO : value
      let child = node.children?.get(part)

      if (!child) {
        if (!create) {
          return undefined
        }

        child = { parent: node, part }
        node.children ??= new Map()
        node.children.set(part, child)
      }

      node = child
    }

    if (create && !node.key) {
      node.key = {}
      this.#nodes.set(node.key, node)
    }

    return node.key
  }

  /**
   * Releases all results and their corresponding call identities.
   */
  override clear(): void {
    super.clear()
    this.#root.children?.clear()
    this.#nodes.clear()
  }

  /**
   * Prune the path up to the first shared prefix or shorter cached call.
   */
  override delete(key: unknown): boolean {
    const isDeleted = super.delete(key)
    let node = this.#nodes.get(key)

    if (!node) {
      return isDeleted
    }

    this.#nodes.delete(key)
    delete node.key

    while (node.parent && !node.key && (node.children?.size ?? 0) === 0) {
      node.parent.children?.delete(node.part)
      node = node.parent
    }

    return isDeleted
  }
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

  const cache = new MemoizeCache<ReturnType<Fn>>()

  const memoized = function memoizedFn(
    this: ThisParameterType<Fn>,
    ...args: Parameters<Fn>
  ) {
    const key = resolver ? resolver(...args) : cache.defaultKey(this, args)

    if (resolver ? cache.has(key) : key !== undefined) {
      return cache.get(key) as ReturnType<Fn>
    }

    const value = func.apply(this, args) as ReturnType<Fn>

    cache.set(resolver ? key : cache.defaultKey(this, args, true), value)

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
