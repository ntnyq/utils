import type { Prettify } from './base'

/**
 * Replaces properties of `T` with those of `U` and adds new keys from `U`.
 *
 * @example
 *
 * ```typescript
 * import type { Overwrite } from '@ntnyq/utils'
 *
 * type A = { a: string, b: number }
 * type B = { b?: boolean, c: string }
 *
 * type C = Overwrite<A, B>
 *
 * // C is { a: string, b?: boolean, c: string }
 * ```
 */
export type Overwrite<T, U> = Prettify<Omit<T, keyof U> & U>

/**
 * Replaces existing properties of `T` with those of `U`. Yields `never` if
 * `U` introduces any new key.
 *
 * @example
 *
 * ```typescript
 * import type { StrictOverwrite } from '@ntnyq/utils'
 *
 * type A = { a: string, b: number }
 * type B = { b: boolean }
 *
 * type C = StrictOverwrite<A, B>
 *
 * // C is { a: string, b: boolean }
 * ```
 */
export type StrictOverwrite<T, U> =
  Exclude<keyof U, keyof T> extends never
    ? Prettify<Omit<T, keyof U> & U>
    : never

/**
 * Marks keys unique to `T` as optional `never` properties so they can be
 * excluded from the other branch of {@link Exclusive}.
 *
 * @example
 *
 * ```typescript
 * import type { Without } from '@ntnyq/utils'
 *
 * type A = { a: string, b: number }
 * type B = { b: number }
 *
 * type C = Without<A, B>
 *
 * // C is { a?: never }
 * ```
 */
export type Without<T, U> = { [P in Exclude<keyof T, keyof U>]?: never }

/**
 * Accepts either object shape while excluding keys unique to the other.
 *
 * @example
 *
 * ```typescript
 * import type { Exclusive } from '@ntnyq/utils'
 *
 * type A = { a: string }
 * type B = { b: number }
 *
 * type C = Exclusive<A, B>
 *
 * // C is either A or B, but not both
 * ```
 */
export type Exclusive<T, U> = (T & Without<U, T>) | (U & Without<T, U>)
