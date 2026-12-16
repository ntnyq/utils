/**
 * How traversal handles a reference to an ancestor.
 */
export type TreeCycleStrategy = 'skip' | 'throw'

/**
 * Information about the current visit in a tree traversal.
 */
export interface TreeTraversalContext<Node> {
  /**
   * Node currently being visited.
   */
  node: Node

  /**
   * Immediate parent, or null for a root.
   */
  parent: Node | null

  /**
   * Number of edges from the root to this node.
   */
  depth: number

  /**
   * Zero-based index in the parent's child array or in the root array.
   */
  index: number

  /**
   * Root-to-node path snapshot for the current callback.
   */
  path: Node[]
}

/**
 * Settings for locating child nodes and handling cycles.
 */
export interface TreeTraversalOptions<
  Node,
  ChildrenKey extends keyof Node = keyof Node,
> {
  /**
   * Property containing child nodes.
   *
   * @default 'children'
   */
  childrenKey?: ChildrenKey

  /**
   * Behavior when a node references one of its ancestors.
   *
   * @default 'throw'
   */
  onCycle?: TreeCycleStrategy
}
