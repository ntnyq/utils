/**
 * A pair of values awaiting comparison.
 */
interface ValueComparison {
  /**
   * Selects direct comparison of two values.
   */
  kind: 'value'
  /**
   * Value from the first input.
   */
  left: unknown
  /**
   * Corresponding value from the second input.
   */
  right: unknown
}

/**
 * An unordered group of map entries or set members that still need one-to-one
 * matches.
 */
interface CollectionComparison {
  /**
   * Selects unordered entry matching.
   */
  kind: 'collection'
  /**
   * Entries in their original traversal order.
   */
  left: readonly (readonly unknown[])[]
  /**
   * Candidates with already matched entries moved to the front.
   */
  right: (readonly unknown[])[]
  /**
   * Number of matched entries at the start of both arrays.
   */
  index: number
  /**
   * Index in `right` to try against the current left entry.
   */
  candidateIndex: number
}

/**
 * Linked stack so alternatives can retain pending comparisons even after
 * those comparisons have been consumed.
 */
type PendingComparison = CollectionComparison & {
  /**
   * Work to resume after this comparison.
   */
  next: PendingComparison | undefined
}

/**
 * A candidate choice to undo if a later comparison fails.
 */
interface Alternative {
  /**
   * Collection position, chosen candidate, and remaining work.
   */
  task: PendingComparison
  /**
   * Number of object pairs established before trying this candidate.
   */
  pairCount: number
}

/**
 * Pending comparisons and object pairings for one possible match.
 */
class ComparisonState {
  /**
   * Right object already paired with each visited left object.
   */
  readonly leftToRight = new Map<object, object>()
  /**
   * Reverse pairings that prevent distinct left objects from sharing one
   * match.
   */
  readonly rightToLeft = new Map<object, object>()
  /**
   * Deterministic comparisons are exhausted before each candidate choice.
   */
  readonly values: ValueComparison[] = []
  /**
   * Unordered matches retained across candidate retries.
   */
  pending: PendingComparison | undefined
  /**
   * New left objects in insertion order for undoing both directions of a match.
   */
  readonly paired: object[] = []

  /**
   * Adds work without changing the stack retained by earlier alternatives.
   */
  enqueue(task: ValueComparison | CollectionComparison): void {
    if (task.kind === 'value') {
      this.values.push(task)
    } else {
      this.pending = { ...task, next: this.pending }
    }
  }
}

/**
 * Compares only the bytes spanned by each view, respecting offsets and
 * lengths.
 */
function equalBytes(left: ArrayBufferView, right: ArrayBufferView): boolean {
  if (left.byteLength !== right.byteLength) {
    return false
  }

  const leftBytes = new Uint8Array(
    left.buffer,
    left.byteOffset,
    left.byteLength,
  )
  const rightBytes = new Uint8Array(
    right.buffer,
    right.byteOffset,
    right.byteLength,
  )

  return leftBytes.every((byte, index) => byte === rightBytes[index])
}

/**
 * Checks for a shared buffer in environments where the constructor is
 * available.
 */
function isSharedArrayBuffer(value: object): value is SharedArrayBuffer {
  return (
    typeof SharedArrayBuffer !== 'undefined' &&
    value instanceof SharedArrayBuffer
  )
}

/**
 * Identifies arrays, errors, and objects that can be compared by their own
 * properties.
 */
function isStructurallyComparable(value: object): boolean {
  const tag = Object.prototype.toString.call(value)

  return (
    tag === '[object Array]' ||
    tag === '[object Error]' ||
    tag === '[object Object]'
  )
}

/**
 * Checks own keys, descriptor flags, and accessor identities before queuing
 * data values for comparison.
 */
function queueOwnProperties(
  left: object,
  right: object,
  state: ComparisonState,
  startIndex = 0,
): boolean {
  const leftKeys = Reflect.ownKeys(left)

  if (leftKeys.length !== Reflect.ownKeys(right).length) {
    return false
  }

  for (let index = leftKeys.length - 1; index >= startIndex; index--) {
    // oxlint-disable-next-line typescript/no-non-null-assertion -- The index is within the dense own-key list.
    const key = leftKeys[index]!
    const leftDescriptor = Object.getOwnPropertyDescriptor(left, key)
    const rightDescriptor = Object.getOwnPropertyDescriptor(right, key)

    if (
      !leftDescriptor ||
      !rightDescriptor ||
      leftDescriptor.configurable !== rightDescriptor.configurable ||
      leftDescriptor.enumerable !== rightDescriptor.enumerable
    ) {
      return false
    }

    if ('value' in leftDescriptor && 'value' in rightDescriptor) {
      if (leftDescriptor.writable !== rightDescriptor.writable) {
        return false
      }

      state.enqueue({
        kind: 'value',
        left: leftDescriptor.value,
        right: rightDescriptor.value,
      })
    } else if (
      'value' in leftDescriptor ||
      'value' in rightDescriptor ||
      leftDescriptor.get !== rightDescriptor.get ||
      leftDescriptor.set !== rightDescriptor.set
    ) {
      return false
    }
  }

  return true
}

/**
 * Identifies non-null objects that require reference tracking during
 * comparison.
 */
function isObjectReference(value: unknown): value is object {
  return typeof value === 'object' && value !== null
}

/**
 * Matches non-object keys directly and queues object keys together with their
 * corresponding values.
 */
function queueMapEntries(
  left: Map<unknown, unknown>,
  right: Map<unknown, unknown>,
  state: ComparisonState,
): boolean {
  if (left.size !== right.size) {
    return false
  }

  const remaining = new Map(right)
  const entries: unknown[][] = []

  for (const [key, value] of left) {
    if (isObjectReference(key)) {
      entries.push([key, value])
    } else {
      if (!remaining.has(key)) {
        return false
      }

      state.enqueue({
        kind: 'value',
        left: value,
        right: remaining.get(key),
      })
      remaining.delete(key)
    }
  }

  if (entries.length > 0) {
    state.enqueue({
      kind: 'collection',
      left: entries,
      right: [...remaining.entries()],
      index: 0,
      candidateIndex: 0,
    })
  }

  return true
}

/**
 * Matches non-object members directly and queues the remaining objects for
 * unordered comparison.
 */
function queueSetEntries(
  left: Set<unknown>,
  right: Set<unknown>,
  state: ComparisonState,
): boolean {
  if (left.size !== right.size) {
    return false
  }

  const remaining = new Set(right)
  const entries: unknown[][] = []

  for (const value of left) {
    if (isObjectReference(value)) {
      entries.push([value])
    } else if (!remaining.delete(value)) {
      return false
    }
  }

  if (entries.length > 0) {
    state.enqueue({
      kind: 'collection',
      left: entries,
      right: Array.from(remaining, value => [value]),
      index: 0,
      candidateIndex: 0,
    })
  }

  return true
}

/**
 * Moves a candidate into the matched prefix, or reverses that move on rollback.
 */
function swapCandidate(task: CollectionComparison): void {
  const { right, index, candidateIndex } = task

  if (index !== candidateIndex) {
    // oxlint-disable-next-line typescript/no-non-null-assertion -- Both indices are in the unmatched suffix.
    const candidate = right[candidateIndex]!

    // oxlint-disable-next-line typescript/no-non-null-assertion -- The matched prefix has not reached the end.
    right[candidateIndex] = right[index]!
    right[index] = candidate
  }
}

/**
 * Retains alternative pairings until every pending comparison succeeds,
 * including properties outside the collection that constrain its aliases.
 */
function queueCollectionCandidate(
  task: PendingComparison,
  state: ComparisonState,
  alternatives: Alternative[],
): void {
  const { index, left, right } = task

  if (index + 1 < left.length) {
    alternatives.push({ task, pairCount: state.paired.length })
    swapCandidate(task)
    state.enqueue({
      kind: 'collection',
      left,
      right,
      index: index + 1,
      candidateIndex: index + 1,
    })
  }

  // oxlint-disable-next-line typescript/no-non-null-assertion -- Only nonempty collections are queued.
  const leftEntry = left[index]!
  // oxlint-disable-next-line typescript/no-non-null-assertion -- The chosen candidate now occupies the same index.
  const rightEntry = right[index]!

  for (let offset = leftEntry.length - 1; offset >= 0; offset--) {
    state.enqueue({
      kind: 'value',
      left: leftEntry[offset],
      right: rightEntry[offset],
    })
  }
}

/**
 * Undoes candidate swaps in reverse order and restores the pairings and
 * pending comparisons for the next untried candidate.
 */
function retryCandidate(
  state: ComparisonState,
  alternatives: Alternative[],
): PendingComparison | undefined {
  while (alternatives.length > 0) {
    // oxlint-disable-next-line typescript/no-non-null-assertion -- The stack is nonempty.
    const { task, pairCount } = alternatives.pop()!

    swapCandidate(task)

    if (task.candidateIndex + 1 === task.right.length) {
      continue
    }

    while (state.paired.length > pairCount) {
      // oxlint-disable-next-line typescript/no-non-null-assertion -- Each logged object has a live pairing.
      const left = state.paired.pop()!

      // oxlint-disable-next-line typescript/no-non-null-assertion -- Both maps are updated together.
      state.rightToLeft.delete(state.leftToRight.get(left)!)
      state.leftToRight.delete(left)
    }

    return {
      ...task,
      candidateIndex: task.candidateIndex + 1,
    }
  }

  return undefined
}

/**
 * Reads the actual span and element count even when custom properties hide
 * view accessors. DataView has no element keys, including across realms.
 */
function viewSpan(view: ArrayBufferView) {
  const tag: unknown = Reflect.get(
    Uint8Array.prototype,
    Symbol.toStringTag,
    view,
  )
  const prototype =
    tag === undefined ? DataView.prototype : Uint8Array.prototype

  return {
    buffer: Reflect.get(prototype, 'buffer', view),
    byteLength: Reflect.get(prototype, 'byteLength', view),
    byteOffset: Reflect.get(prototype, 'byteOffset', view),
    length:
      tag === undefined ? 0 : Reflect.get(Uint8Array.prototype, 'length', view),
    tag,
  }
}

/**
 * Checks a pair for immediate mismatches and queues nested comparisons while
 * preserving object identity relationships.
 */
// oxlint-disable-next-line complexity
function compare(
  left: unknown,
  right: unknown,
  state: ComparisonState,
): boolean {
  if (!isObjectReference(left) || !isObjectReference(right)) {
    return Object.is(left, right)
  }

  if (Object.getPrototypeOf(left) !== Object.getPrototypeOf(right)) {
    return false
  }

  const knownRight = state.leftToRight.get(left)
  const knownLeft = state.rightToLeft.get(right)

  if (knownRight || knownLeft) {
    return knownRight === right && knownLeft === left
  }

  state.leftToRight.set(left, right)
  state.rightToLeft.set(right, left)
  state.paired.push(left)

  if (left instanceof Date && right instanceof Date) {
    return (
      (left === right || left.getTime() === right.getTime()) &&
      queueOwnProperties(left, right, state)
    )
  }

  if (left instanceof RegExp && right instanceof RegExp) {
    return (
      left.source === right.source &&
      left.flags === right.flags &&
      left.lastIndex === right.lastIndex &&
      queueOwnProperties(left, right, state)
    )
  }

  if (left instanceof Map && right instanceof Map) {
    return (
      queueOwnProperties(left, right, state) &&
      queueMapEntries(left, right, state)
    )
  }

  if (left instanceof Set && right instanceof Set) {
    return (
      queueOwnProperties(left, right, state) &&
      queueSetEntries(left, right, state)
    )
  }

  if (left instanceof ArrayBuffer && right instanceof ArrayBuffer) {
    return (
      equalBytes(new Uint8Array(left), new Uint8Array(right)) &&
      queueOwnProperties(left, right, state)
    )
  }

  if (isSharedArrayBuffer(left) && isSharedArrayBuffer(right)) {
    return (
      equalBytes(new Uint8Array(left), new Uint8Array(right)) &&
      queueOwnProperties(left, right, state)
    )
  }

  if (ArrayBuffer.isView(left) && ArrayBuffer.isView(right)) {
    const leftSpan = viewSpan(left)
    const rightSpan = viewSpan(right)

    return (
      left.constructor === right.constructor &&
      leftSpan.tag === rightSpan.tag &&
      equalBytes(leftSpan, rightSpan) &&
      // Typed array element keys precede any custom own properties.
      queueOwnProperties(left, right, state, leftSpan.length)
    )
  }

  if (!isStructurallyComparable(left) || !isStructurallyComparable(right)) {
    return Object.is(left, right)
  }

  return queueOwnProperties(left, right, state)
}

/**
 * Checks whether two values are deeply equal, including supported built-in
 * collections and buffers, property descriptors, symbol keys, and cyclic
 * object graphs. Opaque built-ins such as Promise and WeakMap are equal only
 * when they are the same instance.
 * @param value1 - The first value to compare.
 * @param value2 - The second value to compare.
 * @returns Whether the values are deeply equal.
 *
 * @example
 *
 * ```typescript
 * import { isDeepEqual } from '@ntnyq/utils'
 *
 * const first = { items: [{ id: 1 }] }
 * const second = { items: [{ id: 1 }] }
 * console.log(isDeepEqual(first, second)) // => true
 * ```
 */
export function isDeepEqual(value1: unknown, value2: unknown): boolean {
  const state = new ComparisonState()
  const alternatives: Alternative[] = []

  state.enqueue({ kind: 'value', left: value1, right: value2 })

  while (state.values.length || state.pending) {
    const value = state.values.pop()

    if (value) {
      if (!compare(value.left, value.right, state)) {
        // All remaining values belong to the failed candidate.
        state.values.length = 0
        state.pending = retryCandidate(state, alternatives)

        if (!state.pending) {
          return false
        }
      }
    } else if (state.pending) {
      const task = state.pending

      state.pending = task.next
      queueCollectionCandidate(task, state, alternatives)
    }
  }

  return true
}
