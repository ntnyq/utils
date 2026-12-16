import { buildFlatTree } from './buildFlatTree'
import type { FlatTreeNode } from './buildFlatTree'

/**
 * Whether to promote every member of a parent cycle to a root or throw.
 */
export type ListToTreeCycleStrategy = 'root' | 'throw'

/**
 * Discard a node with a missing parent, make it a root, or throw.
 */
export type ListToTreeOrphanStrategy = 'discard' | 'root' | 'throw'

/**
 * A cloned list item with a generated child array, including an empty array
 * for leaves.
 */
export type ListToTreeNode<
  Item extends object,
  ChildrenKey extends PropertyKey,
> = FlatTreeNode<Item, ChildrenKey>

/**
 * Configures identifier selectors, root markers, and handling of orphans and
 * cycles.
 */
export interface ListToTreeOptions<
  Item extends object,
  Identifier extends PropertyKey,
  ChildrenKey extends PropertyKey = 'children',
> {
  /**
   * Property used for generated child arrays.
   *
   * @default 'children'
   */
  childrenKey?: ChildrenKey

  /**
   * Set to `root` to promote each member of a parent cycle to a root.
   *
   * @default 'throw'
   */
  cycleStrategy?: ListToTreeCycleStrategy

  /**
   * Returns the unique identifier for an item.
   *
   * @default item => item.id
   */
  getId?: (item: Item) => Identifier

  /**
   * Returns the parent identifier for an item.
   *
   * @default item => item.parentId
   */
  getParentId?: (item: Item) => Identifier | null | undefined

  /**
   * Handling for items whose parent cannot be found.
   *
   * @default 'root'
   */
  orphanStrategy?: ListToTreeOrphanStrategy

  /**
   * Parent identifiers that mark root items.
   *
   * @default [null, undefined]
   */
  rootParentIds?: readonly (Identifier | null | undefined)[]
}

/**
 * Builds a tree from a flat list without mutating source items.
 *
 * Clones preserve prototypes and own property descriptors except for the
 * generated child key. Root and sibling order follows the input list.
 *
 * @param items - Flat source items.
 * @param options - Identifier, child-key, root, orphan, and cycle options.
 * @returns Built root nodes.
 * @throws {TypeError} For invalid or duplicate identifiers, invalid policies,
 * or cycles and missing parents configured to throw.
 *
 * @example
 *
 * ```typescript
 * import { listToTree } from '@ntnyq/utils'
 *
 * const tree = listToTree([
 *   { id: 1, parentId: null },
 *   { id: 2, parentId: 1 },
 * ])
 * console.log(tree[0]?.children[0]?.id) // => 2
 * ```
 */
export function listToTree<
  Item extends object,
  Identifier extends PropertyKey = Item extends {
    id: infer Id extends PropertyKey
  }
    ? Id
    : PropertyKey,
  ChildrenKey extends PropertyKey = 'children',
>(
  items: readonly Item[],
  options: ListToTreeOptions<Item, Identifier, ChildrenKey> = {},
): ListToTreeNode<Item, ChildrenKey>[] {
  const {
    childrenKey = 'children' as ChildrenKey,
    cycleStrategy = 'throw',
    getId = item => Reflect.get(item, 'id') as Identifier,
    getParentId = item =>
      Reflect.get(item, 'parentId') as Identifier | null | undefined,
    orphanStrategy = 'root',
    rootParentIds = [null, undefined],
  } = options

  return buildFlatTree(items, {
    childrenKey,
    cloneStrategy: 'descriptors',
    cycleStrategy,
    errorMode: 'listToTree',
    getId,
    getParentId,
    orphanStrategy,
    rootParentIds,
  })
}
