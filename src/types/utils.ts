/**
 * Keeps editor suggestions for known literals while accepting other values
 * of the base type.
 *
 * @see {@link https://github.com/microsoft/TypeScript/issues/29729#issuecomment-471566609}
 */
export type LiteralUnion<Union extends Base, Base = string> =
  | Union
  | (Base & { zz_IGNORE_ME?: never })

/**
 * Excludes types assignable to `Record<string, never>`.
 */
export type NonEmptyObject<T> = T extends Record<string, never> ? never : T

/**
 * A type that represents the values of an object type.
 */
export type ValueOf<T> = T[keyof T]

/**
 * Extracts the element type of mutable or readonly arrays, ignoring nullish inputs.
 */
export type ElementOf<T extends readonly unknown[] | null | undefined> =
  T extends readonly (infer U)[] ? U : never
