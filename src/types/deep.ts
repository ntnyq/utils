import type { Primitive } from './base'

/**
 * Recursively makes properties required and removes null and undefined.
 */
export type DeepRequired<T> = T extends Primitive
  ? NonNullable<T>
  : T extends readonly unknown[]
    ? { [K in keyof T]-?: DeepRequired<NonNullable<T[K]>> }
    : { [K in keyof T]-?: DeepRequired<NonNullable<T[K]>> }
