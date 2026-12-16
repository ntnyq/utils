import { defineTreeChildren } from './defineTreeChildren'

/**
 * Whether to promote every member of a parent cycle to a root or throw.
 */
export type FlatTreeCycleStrategy = 'root' | 'throw'

/**
 * Selects the public builder whose error types and messages should be used.
 */
export type FlatTreeErrorMode = 'buildTree' | 'listToTree'

/**
 * Discard a node with a missing parent, make it a root, or throw.
 */
export type FlatTreeOrphanStrategy = 'discard' | 'root' | 'throw'

/**
 * Source item with the selected child property replaced by a recursive array
 * of nodes.
 */
export type FlatTreeNode<Item, ChildrenKey extends PropertyKey> = Omit<
  Item,
  Extract<keyof Item, ChildrenKey>
> & {
  [Key in ChildrenKey]: FlatTreeNode<Item, ChildrenKey>[]
}

/**
 * Resolved policies and selectors shared by the two flat-list tree builders.
 */
export interface BuildFlatTreeOptions<
  Item extends object,
  Identifier extends PropertyKey,
  ChildrenKey extends PropertyKey,
> {
  /**
   * Property replaced with the generated child array.
   */
  childrenKey: ChildrenKey
  /**
   * Copy enumerable values or preserve the prototype and own descriptors.
   */
  cloneStrategy: 'descriptors' | 'enumerable'
  /**
   * Policy for nodes that belong to a parent cycle.
   */
  cycleStrategy: FlatTreeCycleStrategy
  /**
   * Public API whose errors the shared builder must produce.
   */
  errorMode: FlatTreeErrorMode
  /**
   * Reads the node identifier before validation.
   */
  getId: (item: Item) => unknown
  /**
   * Reads the parent identifier or a nullish root marker.
   */
  getParentId: (item: Item) => unknown
  /**
   * Policy for a node whose parent is absent from the index.
   */
  orphanStrategy: FlatTreeOrphanStrategy
  /**
   * Parent values that mark roots, compared with `Object.is`.
   */
  rootParentIds: readonly (Identifier | null | undefined)[]
}

/**
 * Validated identifiers and cloned node used during parent linking.
 */
interface FlatTreeEntry<
  Item extends object,
  Identifier extends PropertyKey,
  ChildrenKey extends PropertyKey,
> {
  /**
   * Array attached to the clone and populated during linking.
   */
  children: FlatTreeNode<Item, ChildrenKey>[]
  /**
   * Unique key in the node index.
   */
  id: Identifier
  /**
   * Cloned item with the generated child property.
   */
  node: FlatTreeNode<Item, ChildrenKey>
  /**
   * Parent lookup key or a configured root marker.
   */
  parentId: Identifier | null | undefined
}

/**
 * Checks that an identifier is a string, number, or symbol.
 */
function isPropertyKey(value: unknown): value is PropertyKey {
  return (
    typeof value === 'string' ||
    typeof value === 'number' ||
    typeof value === 'symbol'
  )
}

/**
 * Describes an invalid node or parent identifier using the calling builder's
 * terminology.
 */
function createInvalidIdentifierError(
  errorMode: FlatTreeErrorMode,
  isParent: boolean,
): TypeError {
  if (errorMode === 'buildTree') {
    return new TypeError(
      isParent
        ? 'Parent identifier must be a property key or nullish'
        : 'Node identifier must be a property key',
    )
  }

  return new TypeError(
    isParent
      ? 'Tree item parent identifier must be a property key or nullish'
      : 'Tree item identifier must be a property key',
  )
}

/**
 * Reports a repeated node identifier using the calling builder's error type.
 */
function createDuplicateIdentifierError(
  errorMode: FlatTreeErrorMode,
  id: PropertyKey,
): Error {
  return errorMode === 'buildTree'
    ? new RangeError(`Duplicate tree identifier: ${String(id)}`)
    : new TypeError(`Duplicate tree item identifier: ${String(id)}`)
}

/**
 * Reports a parent cycle using the calling builder's error type.
 */
function createCycleError(
  errorMode: FlatTreeErrorMode,
  id: PropertyKey,
): Error {
  return errorMode === 'buildTree'
    ? new RangeError(`Tree parent cycle detected at identifier: ${String(id)}`)
    : new TypeError('Tree contains a circular parent relationship')
}

/**
 * Reports the identifier of the node whose parent is missing.
 */
function createMissingParentError(
  errorMode: FlatTreeErrorMode,
  id: PropertyKey,
): Error {
  return errorMode === 'buildTree'
    ? new RangeError(`Missing parent for tree identifier: ${String(id)}`)
    : new TypeError(`Missing parent for tree item identifier: ${String(id)}`)
}

/**
 * Copies an item using the selected strategy and attaches a fresh, empty
 * array for its children.
 */
function cloneFlatTreeItem<
  Item extends object,
  ChildrenKey extends PropertyKey,
>(
  item: Item,
  childrenKey: ChildrenKey,
  cloneStrategy: BuildFlatTreeOptions<
    Item,
    PropertyKey,
    ChildrenKey
  >['cloneStrategy'],
): {
  children: FlatTreeNode<Item, ChildrenKey>[]
  node: FlatTreeNode<Item, ChildrenKey>
} {
  if (cloneStrategy === 'enumerable') {
    const node = { ...item } as FlatTreeNode<Item, ChildrenKey>
    const children: FlatTreeNode<Item, ChildrenKey>[] = []

    defineTreeChildren(node, childrenKey, children)

    return {
      children,
      node,
    }
  }

  const node = Object.create(Reflect.getPrototypeOf(item)) as FlatTreeNode<
    Item,
    ChildrenKey
  >

  for (const key of Reflect.ownKeys(item)) {
    if (key !== childrenKey) {
      const descriptor = Object.getOwnPropertyDescriptor(item, key)

      if (descriptor) {
        Object.defineProperty(node, key, descriptor)
      }
    }
  }

  const children: FlatTreeNode<Item, ChildrenKey>[] = []

  defineTreeChildren(node, childrenKey, children)

  return {
    children,
    node,
  }
}

/**
 * Validates identifiers and indexes cloned nodes before linking, so children
 * can precede their parents.
 */
function createFlatTreeEntries<
  Item extends object,
  Identifier extends PropertyKey,
  ChildrenKey extends PropertyKey,
>(
  items: readonly Item[],
  options: BuildFlatTreeOptions<Item, Identifier, ChildrenKey>,
): {
  entries: FlatTreeEntry<Item, Identifier, ChildrenKey>[]
  entriesById: Map<Identifier, FlatTreeEntry<Item, Identifier, ChildrenKey>>
} {
  const entries: FlatTreeEntry<Item, Identifier, ChildrenKey>[] = []
  const entriesById = new Map<
    Identifier,
    FlatTreeEntry<Item, Identifier, ChildrenKey>
  >()

  for (const item of items) {
    const idValue = options.getId(item)
    const parentIdValue = options.getParentId(item)

    if (!isPropertyKey(idValue)) {
      throw createInvalidIdentifierError(options.errorMode, false)
    }

    if (
      parentIdValue !== null &&
      parentIdValue !== undefined &&
      !isPropertyKey(parentIdValue)
    ) {
      throw createInvalidIdentifierError(options.errorMode, true)
    }

    const id = idValue as Identifier
    const parentId = parentIdValue as Identifier | null | undefined

    if (entriesById.has(id)) {
      throw createDuplicateIdentifierError(options.errorMode, id)
    }

    const { children, node } = cloneFlatTreeItem(
      item,
      options.childrenKey,
      options.cloneStrategy,
    )
    const entry = { children, id, node, parentId }

    entries.push(entry)
    entriesById.set(id, entry)
  }

  return {
    entries,
    entriesById,
  }
}

/**
 * Follows parent links and collects only identifiers inside cycles, excluding
 * paths that lead into them.
 */
function collectCycleIds<
  Item extends object,
  Identifier extends PropertyKey,
  ChildrenKey extends PropertyKey,
>(
  entriesById: ReadonlyMap<
    Identifier,
    FlatTreeEntry<Item, Identifier, ChildrenKey>
  >,
  isRootParent: (parentId: Identifier | null | undefined) => boolean,
): Set<Identifier> {
  const cycleIds = new Set<Identifier>()
  const resolvedIds = new Set<Identifier>()

  for (const entry of entriesById.values()) {
    const path: Identifier[] = []
    const pathIndexes = new Map<Identifier, number>()
    let current: FlatTreeEntry<Item, Identifier, ChildrenKey> | undefined =
      entry

    while (
      current &&
      !resolvedIds.has(current.id) &&
      !isRootParent(current.parentId)
    ) {
      const cycleIndex = pathIndexes.get(current.id)

      // Only the path from the first occurrence to this repeat forms a cycle.
      if (cycleIndex !== undefined) {
        for (const id of path.slice(cycleIndex)) {
          cycleIds.add(id)
        }

        break
      }

      pathIndexes.set(current.id, path.length)
      path.push(current.id)
      current =
        current.parentId === null || current.parentId === undefined
          ? undefined
          : entriesById.get(current.parentId)
    }

    for (const id of path) {
      resolvedIds.add(id)
    }
  }

  return cycleIds
}

/**
 * Attaches children in source order and applies root, cycle, and orphan
 * policies to unlinked nodes.
 */
function linkFlatTreeEntries<
  Item extends object,
  Identifier extends PropertyKey,
  ChildrenKey extends PropertyKey,
>(
  entries: readonly FlatTreeEntry<Item, Identifier, ChildrenKey>[],
  entriesById: ReadonlyMap<
    Identifier,
    FlatTreeEntry<Item, Identifier, ChildrenKey>
  >,
  cycleIds: ReadonlySet<Identifier>,
  options: BuildFlatTreeOptions<Item, Identifier, ChildrenKey>,
  isRootParent: (parentId: Identifier | null | undefined) => boolean,
): FlatTreeNode<Item, ChildrenKey>[] {
  const roots: FlatTreeNode<Item, ChildrenKey>[] = []

  for (const entry of entries) {
    if (cycleIds.has(entry.id) || isRootParent(entry.parentId)) {
      roots.push(entry.node)
      continue
    }

    const parent =
      entry.parentId === null || entry.parentId === undefined
        ? undefined
        : entriesById.get(entry.parentId)

    if (parent) {
      parent.children.push(entry.node)
    } else if (options.orphanStrategy === 'root') {
      roots.push(entry.node)
    } else if (options.orphanStrategy === 'throw') {
      throw createMissingParentError(options.errorMode, entry.id)
    }
  }

  return roots
}

/**
 * Builds a tree from flat items through normalized selector and policy options.
 *
 * The implementation owns identifier validation, cloning, cycle detection,
 * orphan handling, source ordering, and parent-child linking.
 *
 * @param items - Flat source items.
 * @param options - Identifier, cloning, root, cycle, and orphan policies.
 * @returns Newly allocated root nodes.
 *
 * @example
 *
 * ```typescript
 * import { buildFlatTree } from './buildFlatTree'
 *
 * const items = [
 *   { id: 1, parentId: null },
 *   { id: 2, parentId: 1 },
 * ]
 * const tree = buildFlatTree(items, {
 *   childrenKey: 'children',
 *   cloneStrategy: 'enumerable',
 *   cycleStrategy: 'throw',
 *   errorMode: 'listToTree',
 *   getId: item => item.id,
 *   getParentId: item => item.parentId,
 *   orphanStrategy: 'root',
 *   rootParentIds: [null, undefined],
 * })
 * console.log(tree[0]?.children[0]?.id) // => 2
 * ```
 */
export function buildFlatTree<
  Item extends object,
  Identifier extends PropertyKey,
  ChildrenKey extends PropertyKey,
>(
  items: readonly Item[],
  options: BuildFlatTreeOptions<Item, Identifier, ChildrenKey>,
): FlatTreeNode<Item, ChildrenKey>[] {
  if (!['root', 'throw'].includes(options.cycleStrategy)) {
    throw new TypeError('Invalid cycle strategy')
  }

  if (!['discard', 'root', 'throw'].includes(options.orphanStrategy)) {
    throw new TypeError('Invalid orphan strategy')
  }

  const { entries, entriesById } = createFlatTreeEntries(items, options)
  const isRootParent = (parentId: Identifier | null | undefined): boolean =>
    options.rootParentIds.some(rootParentId =>
      Object.is(rootParentId, parentId),
    )
  const cycleIds = collectCycleIds(entriesById, isRootParent)

  if (cycleIds.size > 0 && options.cycleStrategy === 'throw') {
    const firstCycleId = cycleIds.values().next().value

    if (firstCycleId !== undefined) {
      throw createCycleError(options.errorMode, firstCycleId)
    }
  }

  return linkFlatTreeEntries(
    entries,
    entriesById,
    cycleIds,
    options,
    isRootParent,
  )
}
