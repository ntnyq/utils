import type { Awaitable, InteropModuleDefault } from '../types'

/**
 * Resolves a module and unwraps its own `default` property when present.
 *
 * @param mod - Module value or promise returned by a dynamic import.
 * @returns The default export, or the resolved module itself if absent.
 *
 * @example
 *
 * ```typescript
 * import { interopDefault } from '@ntnyq/utils'
 *
 * const value = await interopDefault(Promise.resolve({ default: 'ready' }))
 * console.log(value) // => 'ready'
 * ```
 */
export async function interopDefault<T>(
  mod: Awaitable<T>,
): Promise<InteropModuleDefault<T>> {
  const resolved = await mod

  if (
    resolved !== null &&
    resolved !== undefined &&
    Object.hasOwn(resolved, 'default')
  ) {
    return (resolved as unknown as { default: InteropModuleDefault<T> }).default
  }

  return resolved as InteropModuleDefault<T>
}
