import { buildFlatTree } from './buildFlatTree'
import type { FlatTreeNode } from './buildFlatTree'

/**
 * Property key used to link a node to its parent.
 */
export type TreeIdentifier = string | number | symbol

/**
 * Discard a node with a missing parent, make it a root, or throw.
 */
export type BuildTreeOrphanStrategy = 'discard' | 'root' | 'throw'

/**
 * Keys whose non-nullish values can serve as node or parent identifiers.
 */
type TreeIdentifierKeyOf<T> = {
  [Key in keyof T]-?: Exclude<T[Key], null | undefined> extends TreeIdentifier
    ? Key
    : never
}[keyof T]

/**
 * Copy of a source node with a recursively typed child array at the selected
 * key.
 */
export type BuiltTreeNode<
  T,
  ChildrenKey extends PropertyKey = 'children',
> = FlatTreeNode<T, ChildrenKey>

/**
 * Selects identifier and child properties and controls how roots and orphans
 * are identified.
 */
export interface BuildTreeOptions<
  T extends object,
  ChildrenKey extends PropertyKey = 'children',
> {
  /**
   * Property containing the unique node identifier.
   *
   * @default `id`
   */
  idKey?: TreeIdentifierKeyOf<T>

  /**
   * Property containing the parent identifier.
   *
   * @default `parentId`
   */
  parentIdKey?: TreeIdentifierKeyOf<T>

  /**
   * Property used for generated child arrays.
   *
   * @default `children`
   */
  childrenKey?: ChildrenKey

  /**
   * Explicit parent identifier used by root nodes.
   *
   * @default Nodes with a null or undefined parent identifier are roots.
   */
  rootParentId?: TreeIdentifier | null

  /**
   * Handling for nodes whose parent identifier cannot be found.
   *
   * @default `root`
   */
  orphanStrategy?: BuildTreeOrphanStrategy
}

/**
 * Rejects child keys that overwrite identifiers and unsupported orphan
 * policies.
 */
function validateBuildTreeOptions<T extends object>(
  childrenKey: PropertyKey,
  idKey: TreeIdentifierKeyOf<T>,
  parentIdKey: TreeIdentifierKeyOf<T>,
  orphanStrategy: unknown,
): void {
  if (childrenKey === idKey || childrenKey === parentIdKey) {
    throw new TypeError('Children key must differ from identifier keys')
  }

  if (
    orphanStrategy !== 'discard' &&
    orphanStrategy !== 'root' &&
    orphanStrategy !== 'throw'
  ) {
    throw new TypeError('Invalid orphan strategy')
  }
}

/**
 * Builds a tree from flat nodes without mutating the source array or nodes.
 *
 * Node and sibling order follows the source array. Duplicate identifiers and
 * parent cycles are rejected.
 *
 * @param nodes - Flat source nodes.
 * @param options - Identifier, child-key, root, and orphan options.
 * @returns Newly allocated root nodes with child arrays.
 * @throws {TypeError} For invalid identifiers, conflicting keys, or invalid options.
 * @throws {RangeError} For duplicate identifiers, parent cycles, or missing
 * parents when the orphan strategy is `throw`.
 *
 * @example
 *
 * ```typescript
 * import { buildTree } from '@ntnyq/utils'
 *
 * const tree = buildTree([
 *   { id: 1, parentId: null, name: 'Root' },
 *   { id: 2, parentId: 1, name: 'Child' },
 * ])
 * console.log(tree[0]?.children[0]?.name) // => 'Child'
 * ```
 */
export function buildTree<
  T extends object,
  ChildrenKey extends PropertyKey = 'children',
>(
  nodes: readonly T[],
  options: BuildTreeOptions<T, ChildrenKey> = {},
): BuiltTreeNode<T, ChildrenKey>[] {
  const {
    childrenKey = 'children' as ChildrenKey,
    idKey = 'id' as TreeIdentifierKeyOf<T>,
    orphanStrategy = 'root',
    parentIdKey = 'parentId' as TreeIdentifierKeyOf<T>,
  } = options

  validateBuildTreeOptions(childrenKey, idKey, parentIdKey, orphanStrategy)

  const hasExplicitRoot = Object.hasOwn(options, 'rootParentId')
  const rootParentId = options.rootParentId

  return buildFlatTree(nodes, {
    childrenKey,
    cloneStrategy: 'enumerable',
    cycleStrategy: 'throw',
    errorMode: 'buildTree',
    getId: node => Reflect.get(node, idKey),
    getParentId: node => Reflect.get(node, parentIdKey),
    orphanStrategy,
    rootParentIds: hasExplicitRoot ? [rootParentId] : [null, undefined],
  })
}
