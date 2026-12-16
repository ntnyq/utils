/**
 * Internal callable signature shared by the composition overloads.
 */
type AnyFunction = (...args: unknown[]) => unknown

/**
 * Composes functions from right to left.
 * The rightmost function receives all arguments. Each remaining function
 * receives the preceding result.
 * @returns The composed function, or the identity function with no inputs.
 *
 * @example
 *
 * ```typescript
 * import { compose } from '@ntnyq/utils'
 *
 * const calculate = compose(
 *   (value: number) => value * 2,
 *   (value: number) => value + 1,
 * )
 * console.log(calculate(3)) // => 8
 * ```
 */
export function compose(): <T>(value: T) => T
export function compose<A extends unknown[], R>(
  fn1: (...args: A) => R,
): (...args: A) => R
export function compose<A extends unknown[], B, R>(
  fn2: (arg: B) => R,
  fn1: (...args: A) => B,
): (...args: A) => R
export function compose<A extends unknown[], B, C, R>(
  fn3: (arg: C) => R,
  fn2: (arg: B) => C,
  fn1: (...args: A) => B,
): (...args: A) => R
export function compose<A extends unknown[], B, C, D, R>(
  fn4: (arg: D) => R,
  fn3: (arg: C) => D,
  fn2: (arg: B) => C,
  fn1: (...args: A) => B,
): (...args: A) => R
export function compose<A extends unknown[], B, C, D, E, R>(
  fn5: (arg: E) => R,
  fn4: (arg: D) => E,
  fn3: (arg: C) => D,
  fn2: (arg: B) => C,
  fn1: (...args: A) => B,
): (...args: A) => R
export function compose(...fns: AnyFunction[]): AnyFunction {
  return chain(fns.reverse())
}

/**
 * Passes all arguments to the first function and each result to the next. An
 * empty chain returns the identity function.
 */
function chain([first, ...rest]: AnyFunction[]): AnyFunction {
  if (first === undefined) {
    return (value: unknown) => value
  }

  if (rest.length === 0) {
    return first
  }

  return (...args: unknown[]) =>
    rest.reduce((acc, fn) => fn(acc), first(...args))
}

/**
 * Pipes functions from left to right.
 * The leftmost function receives all arguments. Each remaining function
 * receives the preceding result.
 * @returns The composed function, or the identity function with no inputs.
 *
 * @example
 *
 * ```typescript
 * import { pipe } from '@ntnyq/utils'
 *
 * const calculate = pipe(
 *   (value: number) => value * 2,
 *   (value: number) => value + 1,
 * )
 * console.log(calculate(3)) // => 7
 * ```
 */
export function pipe(): <T>(value: T) => T
export function pipe<A extends unknown[], R>(
  fn1: (...args: A) => R,
): (...args: A) => R
export function pipe<A extends unknown[], B, R>(
  fn1: (...args: A) => B,
  fn2: (arg: B) => R,
): (...args: A) => R
export function pipe<A extends unknown[], B, C, R>(
  fn1: (...args: A) => B,
  fn2: (arg: B) => C,
  fn3: (arg: C) => R,
): (...args: A) => R
export function pipe<A extends unknown[], B, C, D, R>(
  fn1: (...args: A) => B,
  fn2: (arg: B) => C,
  fn3: (arg: C) => D,
  fn4: (arg: D) => R,
): (...args: A) => R
export function pipe<A extends unknown[], B, C, D, E, R>(
  fn1: (...args: A) => B,
  fn2: (arg: B) => C,
  fn3: (arg: C) => D,
  fn4: (arg: D) => E,
  fn5: (arg: E) => R,
): (...args: A) => R
export function pipe(...fns: AnyFunction[]): AnyFunction {
  return chain(fns)
}
