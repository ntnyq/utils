import { traverseTree } from './traverseTree'
import type { TreeTraversalContext } from './types'

/**
 * Location and path of the node passed to the flattening callback.
 */
export interface FlattenTreeContext<T> extends TreeTraversalContext<T> {}

/**
 * Controls which child property to traverse and how to produce each output
 * value.
 */
export interface FlattenTreeOptions<
  T extends Record<PropertyKey, any>,
  K extends keyof T,
> {
  /**
   * Property containing each node's children.
   *
   * @default `children`
   */
  childrenKey?: K

  /**
   * Include visited nodes in the result. When false, traversal continues
   * without calling `map` and the result is empty.
   * @default true
   */
  includeSelf?: boolean

  /**
   * Produces one output value per included node.
   * @default Return the original node.
   */
  map?: (ctx: FlattenTreeContext<T>) => unknown
}

/**
 * Flattens a tree in depth-first preorder.
 *
 * Calls `map` once per node unless `includeSelf` is false.
 *
 * @param roots - Root nodes of the tree.
 * @param options - Flatten options.
 * @returns Mapped values in preorder, or an empty array if `includeSelf` is false.
 *
 * @example
 *
 * ```typescript
 * import { flattenTree } from '@ntnyq/utils'
 *
 * const tree = [{ id: 1, children: [{ id: 2, children: [] }] }]
 * const result = flattenTree(tree, { map: ({ node }) => node.id })
 * console.log(result) // => [1, 2]
 * ```
 */
export function flattenTree<T extends Record<PropertyKey, any>, R>(
  roots: readonly T[],
  options: Omit<FlattenTreeOptions<T, keyof T>, 'map'> & {
    map: (ctx: FlattenTreeContext<T>) => R
  },
): R[]

/**
 * Flattens tree nodes without mapping them.
 * @param roots - Root nodes of the tree.
 * @param options - Flatten options without a map callback.
 * @returns Original nodes in preorder, or an empty array if `includeSelf`
 * is false.
 *
 * @example
 *
 * ```typescript
 * import { flattenTree } from '@ntnyq/utils'
 *
 * const tree = [{ id: 1, children: [{ id: 2 }] }]
 * console.log(flattenTree(tree).map(node => node.id)) // => [1, 2]
 * ```
 */
export function flattenTree<T extends Record<PropertyKey, any>>(
  roots: readonly T[],
  options?: Omit<FlattenTreeOptions<T, keyof T>, 'map'>,
): T[]

/**
 * Internal implementation for the flattenTree overloads.
 * @param roots - Root nodes of the tree.
 * @param options - Flattening options.
 * @returns A flattened array of original nodes or mapped values.
 */
export function flattenTree<T extends Record<PropertyKey, any>>(
  roots: readonly T[],
  options: FlattenTreeOptions<T, keyof T> = {},
): unknown[] {
  const { childrenKey = 'children', includeSelf = true, map } = options

  const out: unknown[] = []

  traverseTree(
    roots,
    context => {
      if (includeSelf) {
        out.push(map ? map(context) : context.node)
      }

      return 'continue'
    },
    {
      childrenKey,
      onCycle: 'throw',
    },
    () => new TypeError('Tree contains a circular reference'),
  )

  return out
}
