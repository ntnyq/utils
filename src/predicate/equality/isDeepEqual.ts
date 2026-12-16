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
   * Unmatched entries, with the next entry to compare first.
   */
  left: readonly (readonly unknown[])[]
  /**
   * Remaining candidate entries from the second collection.
   */
  right: readonly (readonly unknown[])[]
  /**
   * Index in `right` to try against the first unmatched left entry.
   */
  candidateIndex: number
}

/**
 * Pending comparisons and object pairings for one possible match.
 */
interface ComparisonState {
  /**
   * Right object already paired with each visited left object.
   */
  leftToRight: Map<object, object>
  /**
   * Reverse pairings that prevent distinct left objects from sharing one
   * match.
   */
  rightToLeft: Map<object, object>
  /**
   * Stack of value and collection comparisons still to perform.
   */
  pending: (ValueComparison | CollectionComparison)[]
}

/**
 * Copies the pending work and pairings so an alternative collection match can
 * be tried independently.
 */
function forkState(state: ComparisonState): ComparisonState {
  return {
    leftToRight: new Map(state.leftToRight),
    rightToLeft: new Map(state.rightToLeft),
    pending: [...state.pending],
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
): boolean {
  const leftKeys = Reflect.ownKeys(left)

  if (leftKeys.length !== Reflect.ownKeys(right).length) {
    return false
  }

  for (const key of leftKeys.reverse()) {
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

      state.pending.push({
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

      state.pending.push({
        kind: 'value',
        left: value,
        right: remaining.get(key),
      })
      remaining.delete(key)
    }
  }

  if (entries.length > 0) {
    state.pending.push({
      kind: 'collection',
      left: entries,
      right: [...remaining.entries()],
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
    state.pending.push({
      kind: 'collection',
      left: entries,
      right: Array.from(remaining, value => [value]),
      candidateIndex: 0,
    })
  }

  return true
}

/**
 * Retains alternative pairings until every pending comparison succeeds,
 * including properties outside the collection that constrain its aliases.
 */
function queueCollectionCandidate(
  task: CollectionComparison,
  state: ComparisonState,
  alternatives: ComparisonState[],
): void {
  const { candidateIndex, left, right } = task

  if (candidateIndex + 1 < right.length) {
    const alternative = forkState(state)

    alternative.pending.push({ ...task, candidateIndex: candidateIndex + 1 })
    alternatives.push(alternative)
  }

  if (left.length > 1) {
    const remainingCandidates = [...right]

    remainingCandidates.splice(candidateIndex, 1)
    state.pending.push({
      kind: 'collection',
      left: left.slice(1),
      right: remainingCandidates,
      candidateIndex: 0,
    })
  }

  // oxlint-disable-next-line typescript/no-non-null-assertion -- Only nonempty collections are queued.
  const leftEntry = left[0]!
  // oxlint-disable-next-line typescript/no-non-null-assertion -- An alternative is queued only for an existing candidate.
  const rightEntry = right[candidateIndex]!

  for (let index = leftEntry.length - 1; index >= 0; index--) {
    state.pending.push({
      kind: 'value',
      left: leftEntry[index],
      right: rightEntry[index],
    })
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
    return (
      left.constructor === right.constructor &&
      equalBytes(left, right) &&
      queueOwnProperties(left, right, state)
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
  let state: ComparisonState | undefined = {
    leftToRight: new Map(),
    rightToLeft: new Map(),
    pending: [{ kind: 'value', left: value1, right: value2 }],
  }
  const alternatives: ComparisonState[] = []

  while (state) {
    const task = state.pending.pop()

    if (!task) {
      return true
    }

    if (task.kind === 'collection') {
      queueCollectionCandidate(task, state, alternatives)
    } else if (!compare(task.left, task.right, state)) {
      state = alternatives.pop()
    }
  }

  return false
}
