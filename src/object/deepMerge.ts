import { isPlainObject } from './isPlainObject'

/**
 * Controls how {@link deepMergeWithOptions} handles overlapping array values.
 */
export interface DeepMergeOptions {
  /**
   * Strategy for merging arrays.
   *
   * @default 'replace'
   */
  arrayStrategy?: 'replace' | 'concat'
}

/**
 * Replace an earlier array with a copy of the later one or append the later
 * items.
 */
export type DeepMergeArrayStrategy = NonNullable<
  DeepMergeOptions['arrayStrategy']
>

/**
 * Infers the selected strategy, defaulting to replacement when the option is
 * omitted.
 */
type ResolveDeepMergeArrayStrategy<Options extends DeepMergeOptions> =
  Options extends { arrayStrategy: 'concat' }
    ? 'concat'
    : Options extends { arrayStrategy?: 'replace' | undefined }
      ? 'replace'
      : DeepMergeArrayStrategy

/**
 * Record with arbitrary property keys used by the merge helpers.
 */
type AnyRecord = Record<PropertyKey, unknown>

/**
 * Resolves a property shared by two inputs, applying the array strategy or
 * recursively merging records.
 */
type DeepMergeValue<
  Left,
  Right,
  ArrayStrategy extends DeepMergeArrayStrategy,
> = Left extends readonly unknown[]
  ? Right extends readonly unknown[]
    ? ArrayStrategy extends 'concat'
      ? [...Left, ...Right]
      : Right
    : Right
  : Left extends AnyRecord
    ? Right extends AnyRecord
      ? DeepMergeTwo<Left, Right, ArrayStrategy>
      : Right
    : Right

/**
 * Merged shape of two records. Later values take precedence for incompatible
 * property types.
 */
export type DeepMergeTwo<
  Left,
  Right,
  ArrayStrategy extends DeepMergeArrayStrategy = 'replace',
> = Left extends AnyRecord
  ? Right extends AnyRecord
    ? {
        [K in keyof Left | keyof Right]: K extends keyof Right
          ? K extends keyof Left
            ? DeepMergeValue<Left[K], Right[K], ArrayStrategy>
            : Right[K]
          : K extends keyof Left
            ? Left[K]
            : never
      }
    : Right
  : Right

/**
 * Applies pairwise merging to a tuple of source objects in order.
 * @template Accumulator - Shape merged from the inputs processed so far.
 */
export type DeepMergeResult<
  Objects extends readonly unknown[],
  Accumulator = {},
  ArrayStrategy extends DeepMergeArrayStrategy = 'replace',
> = Objects extends readonly [infer First, ...infer Rest]
  ? DeepMergeResult<
      Rest,
      DeepMergeTwo<Accumulator, First, ArrayStrategy>,
      ArrayStrategy
    >
  : Accumulator

/**
 * Tracks reference identity and completed merges across source objects.
 */
interface MergeContext {
  /**
   * Sources on the current merge path used to detect cycles.
   */
  active: WeakSet<object>
  /**
   * Sources already applied to each destination for the current operand.
   */
  merged: WeakMap<object, WeakSet<object>>
  /**
   * Resolved merge policies shared by all nested values.
   */
  options: Required<DeepMergeOptions>
  /**
   * Maps source objects to their clones or the destination currently being
   * merged.
   */
  seen: WeakMap<object, unknown>
}

/**
 * Resolves cycles against the active destination while allowing a shared
 * source to contribute to other destinations independently.
 */
function mergeInto<Output extends object>(
  output: Output,
  source: object,
  context: MergeContext,
  merge: () => void,
): Output {
  const cached = context.seen.get(source)

  if (context.active.has(source)) {
    return cached as Output
  }

  const mergedSources = context.merged.get(output) ?? new WeakSet()

  if (mergedSources.has(source)) {
    return output
  }

  mergedSources.add(source)
  context.merged.set(output, mergedSources)
  context.active.add(source)
  context.seen.set(source, output)

  try {
    merge()
  } finally {
    context.active.delete(source)

    if (cached !== undefined) {
      context.seen.set(source, cached)
    }
  }

  return output
}

/**
 * Limits recursive property merging to plain objects.
 */
function isMergeableRecord(value: unknown): value is AnyRecord {
  return isPlainObject(value)
}

/**
 * Copies array descriptors and nested values, keeping the length writable
 * when later inputs may append items.
 */
function cloneArray(value: unknown[], context: MergeContext): unknown[] {
  const cached = context.seen.get(value)

  if (cached !== undefined) {
    return cached as unknown[]
  }

  const output: unknown[] = []

  output.length = value.length
  context.seen.set(value, output)

  for (const key of Reflect.ownKeys(value)) {
    const descriptor = Object.getOwnPropertyDescriptor(value, key)

    if (descriptor) {
      const clonedDescriptor =
        'value' in descriptor
          ? { ...descriptor, value: cloneValue(descriptor.value, context) }
          : descriptor

      Object.defineProperty(
        output,
        key,
        key === 'length' && context.options.arrayStrategy === 'concat'
          ? { ...clonedDescriptor, writable: true }
          : clonedDescriptor,
      )
    }
  }

  return output
}

/**
 * Copies plain object descriptors without reading accessors and allows later
 * sources to redefine properties.
 */
function cloneRecord(value: AnyRecord, context: MergeContext): AnyRecord {
  const cached = context.seen.get(value)

  if (cached !== undefined) {
    return cached as AnyRecord
  }

  const output = Object.create(Reflect.getPrototypeOf(value)) as AnyRecord

  context.seen.set(value, output)

  for (const key of Reflect.ownKeys(value)) {
    const descriptor = Object.getOwnPropertyDescriptor(value, key)

    if (descriptor) {
      Object.defineProperty(
        output,
        key,
        'value' in descriptor
          ? {
              ...descriptor,
              configurable: true,
              value: cloneValue(descriptor.value, context),
            }
          : { ...descriptor, configurable: true },
      )
    }
  }

  return output
}

/**
 * Copies arrays and plain objects, retaining all other values by identity.
 */
function cloneValue(value: unknown, context: MergeContext): unknown {
  if (Array.isArray(value)) {
    return cloneArray(value, context)
  }

  if (isMergeableRecord(value)) {
    return cloneRecord(value, context)
  }

  return value
}

/**
 * Combines matching arrays or records and otherwise takes a copy of the later
 * value.
 */
function mergeValue(
  leftValue: unknown,
  rightValue: unknown,
  context: MergeContext,
): unknown {
  if (Array.isArray(leftValue) && Array.isArray(rightValue)) {
    if (context.options.arrayStrategy === 'concat') {
      return mergeInto(leftValue, rightValue, context, () => {
        const sourceItems = Array.from<unknown>(rightValue)

        for (const item of sourceItems) {
          leftValue.push(cloneValue(item, context))
        }
      })
    }

    return cloneArray(rightValue, context)
  }

  if (isMergeableRecord(leftValue) && isMergeableRecord(rightValue)) {
    return mergeRecords(leftValue, rightValue, context)
  }

  return cloneValue(rightValue, context)
}

/**
 * Applies own properties from the right record to the destination, preserving
 * accessors without invoking them.
 */
function mergeRecords(
  left: AnyRecord,
  right: AnyRecord,
  context: MergeContext,
): AnyRecord {
  const output = left

  return mergeInto(output, right, context, () => {
    for (const key of Reflect.ownKeys(right)) {
      const rightDescriptor = Object.getOwnPropertyDescriptor(right, key)

      if (rightDescriptor) {
        if ('value' in rightDescriptor) {
          const leftDescriptor = Object.getOwnPropertyDescriptor(output, key)
          const nextValue =
            leftDescriptor && 'value' in leftDescriptor
              ? mergeValue(leftDescriptor.value, rightDescriptor.value, context)
              : cloneValue(rightDescriptor.value, context)

          Object.defineProperty(output, key, {
            ...rightDescriptor,
            configurable: true,
            value: nextValue,
          })
        } else {
          Object.defineProperty(output, key, {
            ...rightDescriptor,
            configurable: true,
          })
        }
      }
    }
  })
}

/**
 * Clones the first input and merges later inputs into it in order. Empty
 * input yields an empty object.
 */
function mergeAll<
  const Objects extends readonly AnyRecord[],
  ArrayStrategy extends DeepMergeArrayStrategy,
>(
  objects: Objects,
  options: { arrayStrategy: ArrayStrategy },
): DeepMergeResult<Objects, {}, ArrayStrategy> {
  if (objects.length === 0) {
    return {} as DeepMergeResult<Objects, {}, ArrayStrategy>
  }

  const context: MergeContext = {
    active: new WeakSet(),
    merged: new WeakMap(),
    options,
    seen: new WeakMap(),
  }
  const [first, ...rest] = objects
  // oxlint-disable-next-line typescript/no-non-null-assertion -- The empty input returned before destructuring.
  const output = cloneRecord(first!, context)

  for (const object of rest) {
    // A repeated input can contribute again when supplied as a separate operand.
    context.merged = new WeakMap()
    mergeRecords(output, object, context)
    context.seen.set(object, output)
  }

  return output as DeepMergeResult<Objects, {}, ArrayStrategy>
}

/**
 * Deeply merges data objects from left to right into a new object.
 * @param objects - Source objects from left to right.
 * @returns A new merged object.
 *
 * @example
 *
 * ```typescript
 * import { deepMerge } from '@ntnyq/utils'
 *
 * const result = deepMerge(
 *   { settings: { theme: 'light', compact: true } },
 *   { settings: { theme: 'dark' } },
 * )
 * console.log(result) // => { settings: { theme: 'dark', compact: true } }
 * ```
 */
export function deepMerge<const Objects extends readonly AnyRecord[]>(
  ...objects: Objects
): DeepMergeResult<Objects> {
  return mergeAll(objects, { arrayStrategy: 'replace' })
}

/**
 * Deeply merges data objects with explicit options.
 * @param options - Merge options.
 * @param objects - Source objects from left to right.
 * @returns A new merged object.
 *
 * @example
 *
 * ```typescript
 * import { deepMergeWithOptions } from '@ntnyq/utils'
 *
 * const result = deepMergeWithOptions(
 *   { arrayStrategy: 'concat' },
 *   { tags: ['typescript'] },
 *   { tags: ['utils'] },
 * )
 * console.log(result.tags) // => ['typescript', 'utils']
 * ```
 */
export function deepMergeWithOptions<
  const Options extends DeepMergeOptions,
  const Objects extends readonly AnyRecord[],
>(
  options: Options,
  ...objects: Objects
): DeepMergeResult<Objects, {}, ResolveDeepMergeArrayStrategy<Options>> {
  return mergeAll(objects, {
    arrayStrategy: options.arrayStrategy ?? 'replace',
  }) as DeepMergeResult<Objects, {}, ResolveDeepMergeArrayStrategy<Options>>
}
