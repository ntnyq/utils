/**
 * A function with a configurable return type and a shared argument type.
 */
// oxlint-disable-next-line typescript/no-explicit-any -- The default must accept arbitrary call signatures and preserve the public return type.
export type AnyFn<R = any, T = any> = (...args: T[]) => R

/**
 * A single value or a mutable array of values.
 */
export type Arrayable<T> = T | T[]

/**
 * A value that may be available immediately or through a promise.
 */
export type Awaitable<T> = Promise<T> | T

/**
 * A value or a function that produces it.
 */
export type Callable<T> = AnyFn<T> | T

/**
 * A value that may be undefined.
 */
export type MayBe<T> = T | undefined

/**
 * A value that may be null.
 */
export type Nullable<T> = T | null

/**
 * Expands mapped and intersected properties for display in editor tooltips.
 */
export type Prettify<T> = { [K in keyof T]: T[K] } & {}

/**
 * Primitive values and functions treated as indivisible by utility types.
 */
export type Primitive =
  | bigint
  | boolean
  | number
  | string
  | symbol
  | AnyFn
  | null
  | undefined

/**
 * Extracts the keys whose values can be used as property keys.
 *
 * @example
 *
 * ```typescript
 * import type { PropertyKeyOf } from '@ntnyq/utils'
 *
 * interface Item {
 *   id: number
 *   name: string
 *   active: boolean
 *   metadata: object
 * }
 *
 * type ItemPropertyKey = PropertyKeyOf<Item>
 *
 * // ItemPropertyKey is 'id' | 'name'
 * ```
 */
export type PropertyKeyOf<T> = {
  [K in keyof T]-?: T[K] extends PropertyKey ? K : never
}[keyof T]
