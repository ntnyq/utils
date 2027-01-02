/**
 * Descriptor policy and source-to-clone mapping shared by recursive calls.
 */
interface CloneDeepContext {
  /**
   * Whether copied descriptors should permit deletion.
   */
  descriptorsConfigurable: boolean
  /**
   * Previously allocated clones keyed by source identity, including
   * incomplete clones in cycles.
   */
  hash: WeakMap<object, unknown>
}

/**
 * Controls whether copied properties may be removed during subsequent
 * cleaning.
 */
interface CloneDeepInternalOptions {
  /**
   * Make copied descriptors configurable so cleaning can delete properties
   * from the clone.
   * @default false
   */
  descriptorsConfigurable?: boolean
}

/**
 * Clones a data value or copies accessor functions without invoking them.
 */
function cloneDescriptor(
  descriptor: PropertyDescriptor,
  context: CloneDeepContext,
): PropertyDescriptor {
  const clonedDescriptor =
    'value' in descriptor
      ? {
          ...descriptor,
          value: cloneDeepValue<unknown>(descriptor.value, context),
        }
      : { ...descriptor }

  if (context.descriptorsConfigurable) {
    clonedDescriptor.configurable = true
  }

  return clonedDescriptor
}

/**
 * Copies own descriptors, including symbols and non-enumerable properties,
 * except keys handled by the caller.
 * @param options - Skip a built-in property by name or a prefix of typed array indices.
 */
function copyOwnProperties(
  source: object,
  target: object,
  context: CloneDeepContext,
  options: { skippedKey?: string; startIndex?: number } = {},
): void {
  const { skippedKey, startIndex = 0 } = options
  const keys = Reflect.ownKeys(source)

  for (let index = startIndex; index < keys.length; index++) {
    const key = keys[index]

    if (key !== undefined && key !== skippedKey) {
      const descriptor = Object.getOwnPropertyDescriptor(source, key)

      if (descriptor) {
        Object.defineProperty(target, key, cloneDescriptor(descriptor, context))
      }
    }
  }
}

/**
 * Restores the source prototype when a built-in constructor created the clone
 * with a different prototype.
 */
function preservePrototype(source: object, target: object): void {
  const sourcePrototype = Reflect.getPrototypeOf(source)

  if (Reflect.getPrototypeOf(target) !== sourcePrototype) {
    Object.setPrototypeOf(target, sourcePrototype)
  }
}

/**
 * Copies present indexes before restoring the original length descriptor,
 * preserving holes and trailing empty slots.
 */
function cloneArray(value: unknown[], context: CloneDeepContext): unknown[] {
  const result: unknown[] = []

  preservePrototype(value, result)
  context.hash.set(value, result)
  copyOwnProperties(value, result, context, { skippedKey: 'length' })

  const lengthDescriptor = Object.getOwnPropertyDescriptor(value, 'length')

  if (lengthDescriptor) {
    Object.defineProperty(result, 'length', lengthDescriptor)
  }

  return result
}

/**
 * Recreates a data view or typed array over the supplied buffer with its
 * original offset and length.
 */
function cloneArrayBufferView<T extends ArrayBufferView>(
  value: T,
  buffer: ArrayBufferLike,
): T {
  if (value instanceof DataView) {
    return new DataView(
      buffer,
      value.byteOffset,
      value.byteLength,
    ) as unknown as T
  }

  const TypedArray = value.constructor as new (
    buffer: ArrayBufferLike,
    byteOffset: number,
    length?: number,
  ) => T
  const length = 'length' in value ? (value.length as number) : undefined

  return new TypedArray(buffer, value.byteOffset, length)
}

/**
 * Copies the bytes and registers the new buffer before following references
 * in its own properties.
 */
function cloneBufferShell<Buffer extends ArrayBuffer | SharedArrayBuffer>(
  value: Buffer,
  context: CloneDeepContext,
): Buffer {
  const result = value.slice(0) as Buffer

  preservePrototype(value, result)
  context.hash.set(value, result)

  return result
}

/**
 * Copies the timestamp and any additional own properties.
 */
function cloneDate(value: Date, context: CloneDeepContext): Date {
  const result = new Date(value.getTime())

  preservePrototype(value, result)
  context.hash.set(value, result)
  copyOwnProperties(value, result, context)

  return result
}

/**
 * Preserves the pattern, flags, and non-configurable `lastIndex` descriptor.
 */
function cloneRegExp(value: RegExp, context: CloneDeepContext): RegExp {
  const result = new RegExp(value.source, value.flags)

  preservePrototype(value, result)
  context.hash.set(value, result)
  const lastIndexDescriptor = Object.getOwnPropertyDescriptor(
    value,
    'lastIndex',
  )

  if (lastIndexDescriptor) {
    Object.defineProperty(result, 'lastIndex', lastIndexDescriptor)
  }

  copyOwnProperties(value, result, context, { skippedKey: 'lastIndex' })

  return result
}

/**
 * Clones keys and values using the same reference map so shared objects stay
 * shared.
 */
function cloneMap(
  value: Map<unknown, unknown>,
  context: CloneDeepContext,
): Map<unknown, unknown> {
  const result = new Map()

  preservePrototype(value, result)
  context.hash.set(value, result)

  for (const [key, item] of value) {
    result.set(cloneDeepValue(key, context), cloneDeepValue(item, context))
  }

  copyOwnProperties(value, result, context)

  return result
}

/**
 * Clones set members in insertion order and copies attached properties.
 */
function cloneSet(
  value: Set<unknown>,
  context: CloneDeepContext,
): Set<unknown> {
  const result = new Set()

  preservePrototype(value, result)
  context.hash.set(value, result)

  for (const item of value) {
    result.add(cloneDeepValue(item, context))
  }

  copyOwnProperties(value, result, context)

  return result
}

/**
 * Copies the buffer contents and recursively clones its own properties.
 */
function cloneArrayBuffer(
  value: ArrayBuffer,
  context: CloneDeepContext,
): ArrayBuffer {
  const result = cloneBufferShell(value, context)

  copyOwnProperties(value, result, context)

  return result
}

/**
 * Creates independent shared storage and copies properties attached to the
 * original buffer.
 */
function cloneSharedArrayBuffer(
  value: SharedArrayBuffer,
  context: CloneDeepContext,
): SharedArrayBuffer {
  const result = cloneBufferShell(value, context)

  copyOwnProperties(value, result, context)

  return result
}

/**
 * Reuses the cloned backing buffer for all views that shared the original
 * buffer.
 */
function cloneView<T extends ArrayBufferView>(
  value: T,
  context: CloneDeepContext,
): T {
  const sourceBuffer = value.buffer
  const cachedBuffer = context.hash.get(sourceBuffer)
  const buffer =
    (cachedBuffer as ArrayBufferLike | undefined) ??
    cloneBufferShell(sourceBuffer, context)
  const result = cloneArrayBufferView(value, buffer)

  preservePrototype(value, result)
  context.hash.set(value, result)

  // Typed arrays list their element indices first. The cloned buffer already
  // contains those elements, while DataView has only custom own properties.
  const elementCount =
    !(value instanceof DataView) && 'length' in result
      ? (result.length as number)
      : 0

  copyOwnProperties(value, result, context, { startIndex: elementCount })

  // Register the view first because a property on the buffer may point back to it.
  if (cachedBuffer === undefined) {
    copyOwnProperties(sourceBuffer, buffer, context)
  }

  return result
}

/**
 * Creates a clone with the original prototype without calling its
 * constructor.
 */
function cloneObject(value: object, context: CloneDeepContext): object {
  const result = Object.create(Reflect.getPrototypeOf(value)) as object

  context.hash.set(value, result)
  copyOwnProperties(value, result, context)

  return result
}

/**
 * Reuses earlier clones for repeated references. Functions and unsupported
 * built-ins retain their identity.
 */
function cloneDeepValue<T>(value: T, context: CloneDeepContext): T {
  if (
    (typeof value !== 'object' && typeof value !== 'function') ||
    value === null
  ) {
    return value
  }

  if (typeof value === 'function') {
    return value
  }

  if (context.hash.has(value)) {
    return context.hash.get(value) as T
  }

  if (Array.isArray(value)) {
    return cloneArray(value, context) as T
  }

  if (value instanceof Date) {
    return cloneDate(value, context) as T
  }

  if (value instanceof RegExp) {
    return cloneRegExp(value, context) as T
  }

  if (value instanceof Map) {
    return cloneMap(value, context) as T
  }

  if (value instanceof Set) {
    return cloneSet(value, context) as T
  }

  if (value instanceof ArrayBuffer) {
    return cloneArrayBuffer(value, context) as T
  }

  if (
    typeof SharedArrayBuffer !== 'undefined' &&
    value instanceof SharedArrayBuffer
  ) {
    return cloneSharedArrayBuffer(value, context) as T
  }

  if (ArrayBuffer.isView(value)) {
    return cloneView(value, context) as T
  }

  // Descriptor copies cannot recreate internal slots of opaque built-ins.
  const tag =
    Symbol.toStringTag in value
      ? undefined
      : Object.prototype.toString.call(value)

  if (tag !== '[object Object]' && tag !== '[object Error]') {
    return value
  }

  return cloneObject(value, context) as T
}

/**
 * Clones a value with optional descriptor normalization.
 * @param value - Source value to clone.
 * @param hash - Source-to-clone map that preserves shared references and cycles.
 * @param options - Controls whether copied descriptors are configurable.
 * @returns The cloned value, retaining unsupported objects by reference.
 *
 * @example
 *
 * ```typescript
 * import { cloneDeepInternal } from './cloneDeepInternal'
 *
 * const source = Object.freeze({ name: 'Alice' })
 * const copy = cloneDeepInternal(source, new WeakMap(), {
 *   descriptorsConfigurable: true,
 * })
 * console.log(Object.getOwnPropertyDescriptor(copy, 'name')?.configurable) // => true
 * ```
 */
export function cloneDeepInternal<T>(
  value: T,
  hash: WeakMap<object, unknown> = new WeakMap<object, unknown>(),
  options: CloneDeepInternalOptions = {},
): T {
  return cloneDeepValue(value, {
    descriptorsConfigurable: options.descriptorsConfigurable ?? false,
    hash,
  })
}
