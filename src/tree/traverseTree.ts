// oxlint-disable max-params

import { getTreeChildren, resolveChildrenKey } from './internals'
import type { TreeTraversalContext, TreeTraversalOptions } from './types'

/**
 * Continue by default, skip descendants, or stop traversal.
 */
export type TreeTraverseControl = 'continue' | 'skip' | 'stop' | undefined

/**
 * Visits a node with its context and a callback that builds a fresh path on
 * demand.
 */
export type TreeTraverseVisitor<Node> = (
  context: TreeTraversalContext<Node>,
  resolvePath: () => Node[],
) => TreeTraverseControl

/**
 * Visit count and termination details for a preorder traversal.
 */
export interface TreeTraverseResult<Node> {
  /**
   * Whether the visitor explicitly stopped traversal.
   */
  isStopped: boolean
  /**
   * Node that triggered `stop`, or `undefined` after normal completion.
   */
  stoppedNode: Node | undefined
  /**
   * Number of visitor calls, including the call that stopped traversal.
   */
  visitedCount: number
}

/**
 * Marker returned by a fold visitor to omit the current node from its output.
 */
export const TREE_FOLD_SKIP: unique symbol = Symbol('TREE_FOLD_SKIP')

/**
 * A result to append to the parent or a marker that omits the node.
 */
export type TreeFoldResult<Result> = Result | typeof TREE_FOLD_SKIP

/**
 * Computes state on descent and combines child results on ascent.
 * @template State - Information inherited by each child.
 * @template Result - Value contributed by a retained node.
 */
export interface TreeFoldVisitor<Node, Result, State> {
  /**
   * Derives state for the current node and its children. Omit to pass the
   * parent state through unchanged.
   */
  enter?: (context: TreeTraversalContext<Node>, parentState: State) => State
  /**
   * Combines retained child results with the current state. Return
   * `TREE_FOLD_SKIP` to omit this node.
   */
  leave: (
    context: TreeTraversalContext<Node>,
    children: Result[],
    state: State,
  ) => TreeFoldResult<Result>
}

/**
 * One link in a root-to-node path shared by sibling traversals.
 */
interface TreePathLink<Node> {
  /**
   * Node at this step of the path.
   */
  node: Node
  /**
   * Previous path link, or null at the root.
   */
  parent: TreePathLink<Node> | null
}

/**
 * Pending visit with the location of a node in its tree.
 */
interface TreeEnterFrame<Node> {
  /**
   * Number of edges from the root.
   */
  depth: number
  /**
   * Zero-based position in the sibling or root array.
   */
  index: number
  /**
   * Node awaiting its visit.
   */
  node: Node
  /**
   * Immediate parent, or null for a root.
   */
  parent: Node | null
  /**
   * Path ending at the parent, or null for a root.
   */
  parentPath: TreePathLink<Node> | null
  /**
   * Marks the start of a node visit.
   */
  phase: 'enter'
}

/**
 * Deferred removal of a node from the active path after its descendants
 * finish.
 */
interface TreeLeaveFrame<Node> {
  /**
   * Node whose descendants have been processed.
   */
  node: Node
  /**
   * Marks the end of a node visit.
   */
  phase: 'leave'
}

/**
 * Stack entry for entering or leaving a node during preorder traversal.
 */
type TreeFrame<Node> = TreeEnterFrame<Node> | TreeLeaveFrame<Node>

/**
 * Pending fold with the state and destination supplied by the parent.
 */
interface TreeFoldEnterFrame<Node, Result, State> extends TreeEnterFrame<Node> {
  /**
   * Destination for the result if the visitor retains this node.
   */
  output: Result[]
  /**
   * State passed down by the parent or the initial state for a root.
   */
  parentState: State
}

/**
 * Work deferred until the results of all children are available.
 */
interface TreeFoldLeaveFrame<Node, Result, State> {
  /**
   * Retained child results in source order.
   */
  children: Result[]
  /**
   * Visit context created on entry to this node.
   */
  context: TreeTraversalContext<Node>
  /**
   * Node to remove from the active path.
   */
  node: Node
  /**
   * Parent or root array receiving the result unless skipped.
   */
  output: Result[]
  /**
   * Marks the step that combines completed child results.
   */
  phase: 'leave'
  /**
   * State selected on entry to this node.
   */
  state: State
}

/**
 * Stack entry for the descent or ascent phase of a tree fold.
 */
type TreeFoldFrame<Node, Result, State> =
  | TreeFoldEnterFrame<Node, Result, State>
  | TreeFoldLeaveFrame<Node, Result, State>

/**
 * Extends the current path by one node without copying the list of ancestors.
 */
function createTreePath<Node>(
  node: Node,
  parent: TreePathLink<Node> | null,
): TreePathLink<Node> {
  return {
    node,
    parent,
  }
}

/**
 * Follows parent links to produce a fresh array ordered from the root to the
 * current node.
 */
function toTreePath<Node>(path: TreePathLink<Node>): Node[] {
  const nodes: Node[] = []
  let currentPath: TreePathLink<Node> | null = path

  while (currentPath) {
    nodes.push(currentPath.node)
    currentPath = currentPath.parent
  }

  return nodes.reverse()
}

/**
 * Builds the visit context and materializes its path only on first access.
 */
function createTraversalContext<Node>(
  node: Node,
  parent: Node | null,
  depth: number,
  index: number,
  path: TreePathLink<Node>,
): TreeTraversalContext<Node> {
  let pathSnapshot: Node[] | undefined

  return {
    depth,
    index,
    node,
    parent,
    get path(): Node[] {
      pathSnapshot ??= toTreePath(path)

      return pathSnapshot
    },
    set path(nextPath: Node[]) {
      pathSnapshot = nextPath
    },
  }
}

/**
 * Pushes siblings in reverse order so the stack visits them in source order.
 */
function pushTreeEntries<Node extends object>(
  stack: TreeFrame<Node>[],
  nodes: readonly Node[],
  parent: Node | null,
  depth: number,
  parentPath: TreePathLink<Node> | null,
): void {
  for (let index = nodes.length - 1; index >= 0; index--) {
    const node = nodes[index]

    if (node) {
      stack.push({
        depth,
        index,
        node,
        parent,
        parentPath,
        phase: 'enter',
      })
    }
  }
}

/**
 * Schedules siblings in reverse order with a shared result array and
 * inherited state.
 */
function pushTreeFoldEntries<Node extends object, Result, State>(
  stack: TreeFoldFrame<Node, Result, State>[],
  nodes: readonly Node[],
  parent: Node | null,
  depth: number,
  parentPath: TreePathLink<Node> | null,
  parentState: State,
  output: Result[],
): void {
  for (let index = nodes.length - 1; index >= 0; index--) {
    const node = nodes[index]

    if (node) {
      stack.push({
        depth,
        index,
        node,
        output,
        parent,
        parentPath,
        parentState,
        phase: 'enter',
      })
    }
  }
}

/**
 * Traverses tree nodes iteratively in depth-first preorder.
 *
 * The visitor may skip descendants or stop traversal, while cycle handling is
 * controlled through the traversal options.
 *
 * @param roots - Root nodes to traverse.
 * @param visitor - Called once for each visited node.
 * @param options - Child-key and cycle options.
 * @param createCycleError - Creates the caller-specific cycle error.
 * @returns Traversal status and visit count.
 *
 * @example
 *
 * ```typescript
 * import { traverseTree } from './traverseTree'
 *
 * const tree = [{ id: 1, children: [{ id: 2 }] }]
 * const result = traverseTree(
 *   tree,
 *   ({ node }) => (node.id === 2 ? 'stop' : 'continue'),
 *   {},
 *   () => new TypeError('Circular tree'),
 * )
 * console.log(result.stoppedNode?.id) // => 2
 * console.log(result.visitedCount) // => 2
 * ```
 */
export function traverseTree<
  Node extends object,
  ChildrenKey extends keyof Node = keyof Node,
>(
  roots: readonly Node[],
  visitor: TreeTraverseVisitor<Node>,
  options: TreeTraversalOptions<Node, ChildrenKey>,
  createCycleError: () => Error,
): TreeTraverseResult<Node> {
  const childrenKey = resolveChildrenKey(options.childrenKey)
  const { onCycle = 'throw' } = options
  const activeNodes = new Set<Node>()
  const stack: TreeFrame<Node>[] = []
  let visitedCount = 0

  pushTreeEntries(stack, roots, null, 0, null)

  while (stack.length > 0) {
    const frame = stack.pop()

    if (!frame) {
      break
    }

    if (frame.phase === 'leave') {
      activeNodes.delete(frame.node)
      continue
    }

    if (activeNodes.has(frame.node)) {
      if (onCycle === 'throw') {
        throw createCycleError()
      }

      continue
    }

    const path = createTreePath(frame.node, frame.parentPath)

    activeNodes.add(frame.node)
    visitedCount++

    const control = visitor(
      createTraversalContext(
        frame.node,
        frame.parent,
        frame.depth,
        frame.index,
        path,
      ),
      () => toTreePath(path),
    )

    if (control === 'stop') {
      return {
        isStopped: true,
        stoppedNode: frame.node,
        visitedCount,
      }
    }

    stack.push({
      node: frame.node,
      phase: 'leave',
    })

    if (control !== 'skip') {
      pushTreeEntries(
        stack,
        getTreeChildren(frame.node, childrenKey),
        frame.node,
        frame.depth + 1,
        path,
      )
    }
  }

  return {
    isStopped: false,
    stoppedNode: undefined,
    visitedCount,
  }
}

/**
 * Folds tree nodes iteratively in depth-first postorder.
 *
 * State flows from parents to children, and each leave callback receives the
 * already-folded child results.
 *
 * @param roots - Root nodes to fold.
 * @param visitor - Enter and leave callbacks for each node.
 * @param rootState - State supplied to each root node.
 * @param options - Child-key and cycle options.
 * @param createCycleError - Creates the caller-specific cycle error.
 * @returns Folded root results.
 *
 * @example
 *
 * ```typescript
 * import { foldTree } from './traverseTree'
 *
 * const tree = [{ id: 1, children: [{ id: 2 }] }]
 * const sizes = foldTree(
 *   tree,
 *   {
 *     leave: (_context, childSizes: number[]) =>
 *       1 + childSizes.reduce((sum, size) => sum + size, 0),
 *   },
 *   undefined,
 *   {},
 *   () => new TypeError('Circular tree'),
 * )
 * console.log(sizes) // => [2]
 * ```
 */
export function foldTree<
  Node extends object,
  Result,
  State,
  ChildrenKey extends keyof Node = keyof Node,
>(
  roots: readonly Node[],
  visitor: TreeFoldVisitor<Node, Result, State>,
  rootState: State,
  options: TreeTraversalOptions<Node, ChildrenKey>,
  createCycleError: () => Error,
): Result[] {
  const childrenKey = resolveChildrenKey(options.childrenKey)
  const { onCycle = 'throw' } = options
  const activeNodes = new Set<Node>()
  const results: Result[] = []
  const stack: TreeFoldFrame<Node, Result, State>[] = []

  pushTreeFoldEntries(stack, roots, null, 0, null, rootState, results)

  while (stack.length > 0) {
    const frame = stack.pop()

    if (!frame) {
      break
    }

    if (frame.phase === 'leave') {
      activeNodes.delete(frame.node)
      const result = visitor.leave(frame.context, frame.children, frame.state)

      if (result !== TREE_FOLD_SKIP) {
        frame.output.push(result)
      }

      continue
    }

    if (activeNodes.has(frame.node)) {
      if (onCycle === 'throw') {
        throw createCycleError()
      }

      continue
    }

    const path = createTreePath(frame.node, frame.parentPath)
    const context = createTraversalContext(
      frame.node,
      frame.parent,
      frame.depth,
      frame.index,
      path,
    )
    const state = visitor.enter
      ? visitor.enter(context, frame.parentState)
      : frame.parentState
    const children: Result[] = []

    activeNodes.add(frame.node)
    stack.push({
      children,
      context,
      node: frame.node,
      output: frame.output,
      phase: 'leave',
      state,
    })
    pushTreeFoldEntries(
      stack,
      getTreeChildren(frame.node, childrenKey),
      frame.node,
      frame.depth + 1,
      path,
      state,
      children,
    )
  }

  return results
}
