import { describe, expect, it, vi } from 'vitest'
import {
  compose,
  debounce,
  memoize,
  NOOP,
  noop,
  once,
  pipe,
  throttle,
} from '../src/function'

const add1 = (value: number) => value + 1
const sum = (left: number, right: number) => left + right
const double = (value: number) => value * 2
const toLabel = (value: number) => `v:${value}`

const trimText = (value: string) => value.trim()
const upperText = (value: string) => value.toUpperCase()
const addPrefix = (value: string) => `ID-${value}`

describe(noop, () => {
  it('should do nothing and return void', () => {
    expect(noop()).toBeUndefined()
  })

  it('nOOP should be alias of noop', () => {
    expect(NOOP).toBe(noop)
    const spy = vi.fn()

    // Ensure it can be used interchangeably
    expect(spy(NOOP())).toBeUndefined()
  })
})

describe(once, () => {
  it('should invoke only on first call', () => {
    const spy = vi.fn()
    const fn = once(spy)

    expect(fn()).toBeTruthy()
    expect(fn()).toBeFalsy()
    expect(spy).toHaveBeenCalledOnce()
  })

  it('should pass arguments and preserve this', () => {
    const ctx = { x: 42 }
    const spy = vi.fn(function spy(this: typeof ctx, a: number, b: string) {
      expect(this).toBe(ctx)
      expect(a).toBe(1)
      expect(b).toBe('b')
    })
    const fn = once(spy)

    expect(fn.call(ctx, 1, 'b')).toBeTruthy()
    expect(fn.call(ctx, 2, 'c')).toBeFalsy()
    expect(spy).toHaveBeenCalledOnce()
  })
})

function countIdentityChecks(run: () => void): number {
  const identityChecks = vi.spyOn(Object, 'is')

  try {
    run()

    return identityChecks.mock.calls.length
  } finally {
    identityChecks.mockRestore()
  }
}

describe(memoize, () => {
  it('should look up hits and misses without scanning cached calls', () => {
    const memoized = memoize((value: number) => value)
    const size = 8000

    for (let index = 0; index < size; index++) {
      memoized(index)
    }

    const comparisonCount = countIdentityChecks(() => {
      memoized(size - 1)
      memoized(size)
    })

    expect(comparisonCount).toBeLessThan(10)
    expect(memoized.cache.size).toBe(size + 1)
  })

  it('should distinguish signed zeros and match NaN in receivers and arguments', () => {
    const memoized = memoize(function pair(this: number, value: number) {
      return {
        receiver: this,
        value,
      }
    })
    const zero = memoized.call(0, 0)

    expect(memoized.call(-0, 0)).not.toBe(zero)
    expect(memoized.call(0, -0)).not.toBe(zero)
    expect(memoized.call(0, 0)).toBe(zero)
    expect(memoized.call(NaN, NaN)).toBe(memoized.call(NaN, NaN))
    expect(memoized.cache.size).toBe(4)
  })

  it('should delete only the requested tuple when calls share a prefix', () => {
    const memoized = memoize((...args: unknown[]) => args)
    const prefix = memoized(1)
    const key = memoized.cache.keys().next().value
    const longer = memoized(1, undefined)
    const empty = memoized()

    expect(longer).not.toBe(prefix)
    expect(memoized.cache.delete(key)).toBeTruthy()
    expect(memoized(1, undefined)).toBe(longer)
    expect(memoized()).toBe(empty)
    expect(memoized(1)).not.toBe(prefix)
    expect(memoized.cache.has(key)).toBeFalsy()
  })

  it.each(['clear', 'delete'] as const)(
    'should release argument identities after direct cache.%s calls',
    method => {
      const memoized = memoize((input: object) => input, { maxSize: 1 })

      for (let index = 0; index < 100; index++) {
        memoized({ index })

        if (method === 'clear') {
          memoized.cache.clear()
        } else {
          memoized.cache.delete(memoized.cache.keys().next().value)
        }
      }

      const input = { index: 100 }
      const comparisonCount = countIdentityChecks(() => memoized(input))

      expect(comparisonCount).toBeLessThan(10)
      expect(memoized(input)).toBe(input)
      expect(memoized.cache.size).toBe(1)
    },
  )

  it('should retry failed calls without retaining failed argument identities', () => {
    const operation = vi.fn((input: { fail: boolean }) => {
      if (input.fail) {
        throw new Error('failed')
      }

      return input
    })
    const memoized = memoize(operation, { maxSize: 1 })

    for (let index = 0; index < 100; index++) {
      expect(() => memoized({ fail: true })).toThrow('failed')
    }

    expect(memoized.cache.size).toBe(0)

    // Failed inputs must not accumulate in subsequent identity lookups.
    const input = { fail: false }
    const comparisonCount = countIdentityChecks(() => memoized(input))

    expect(comparisonCount).toBeLessThan(10)
    expect(memoized(input)).toBe(input)
    expect(operation).toHaveBeenCalledTimes(101)
  })

  it('should cache computed results', () => {
    const spy = vi.fn((value: number) => value * 2)
    const memoized = memoize(spy)

    expect(memoized(2)).toBe(4)
    expect(memoized(2)).toBe(4)
    expect(spy).toHaveBeenCalledOnce()
  })

  it('should support custom resolver', () => {
    const spy = vi.fn((obj: { id: number }) => obj.id * 10)
    const memoized = memoize(spy, {
      resolver: obj => obj.id,
    })

    expect(memoized({ id: 1 })).toBe(10)
    expect(memoized({ id: 1 })).toBe(10)
    expect(spy).toHaveBeenCalledOnce()
  })

  it('should use Map equality for custom resolver keys including undefined', () => {
    const memoized = memoize((value?: number) => [value], {
      resolver: value => value,
    })

    expect(memoized()).toBe(memoized(undefined))
    expect(memoized(-0)).toBe(memoized(0))
    expect(memoized.cache.size).toBe(2)
  })

  it('should evict oldest entry when maxSize is reached', () => {
    const spy = vi.fn((value: number) => value)
    const memoized = memoize(spy, { maxSize: 2 })

    expect(memoized(1)).toBe(1)
    expect(memoized(2)).toBe(2)
    expect(memoized(3)).toBe(3)

    // Key 1 should be evicted
    expect(memoized(1)).toBe(1)
    expect(spy).toHaveBeenCalledTimes(4)
  })

  it('should expose cache and clear methods', () => {
    const memoized = memoize((value: number) => value + 1)

    memoized(1)
    memoized(2)

    expect(memoized.cache.size).toBe(2)
    expect([...memoized.cache.entries()]).toHaveLength(2)
    expect(Reflect.ownKeys(memoized.cache)).toStrictEqual([])

    memoized.clear()
    expect(memoized.cache.size).toBe(0)
    expect(memoized(1)).toBe(2)
    expect(memoized.cache.size).toBe(1)
  })

  it('should not collide for different argument tuples or object identities', () => {
    const spy = vi.fn((left: unknown, right: number) => ({
      left,
      right,
    }))
    const memoized = memoize(spy)
    const first = memoized(undefined, 1)
    const second = memoized(null, 1)
    const objectA = memoized({}, 1)
    const objectB = memoized({}, 1)

    expect(first).not.toBe(second)
    expect(objectA).not.toBe(objectB)
    expect(spy).toHaveBeenCalledTimes(4)
  })

  it('should include the receiver in default cache identity', () => {
    const spy = vi.fn(function multiply(
      this: { factor: number },
      value: number,
    ) {
      return this.factor * value
    })
    const memoized = memoize(spy)

    expect(memoized.call({ factor: 2 }, 3)).toBe(6)
    expect(memoized.call({ factor: 4 }, 3)).toBe(12)
    expect(spy).toHaveBeenCalledTimes(2)
  })

  it('should reject invalid cache size limits', () => {
    expect(() => memoize((value: number) => value, { maxSize: 0 })).toThrow(
      RangeError,
    )
    expect(() => memoize((value: number) => value, { maxSize: 1.5 })).toThrow(
      RangeError,
    )
  })
})

describe(compose, () => {
  it('should compose functions from right to left', () => {
    const fn = compose(toLabel, double, add1)

    expect(fn(2)).toBe('v:6')
  })

  it('should pass all arguments to the rightmost function on each call', () => {
    const calculate = compose(double, sum)

    expect(compose(sum)).toBe(sum)
    expect(calculate(2, 3)).toBe(10)
    expect(calculate(1, 2)).toBe(6)
  })

  it('should return identity for empty compose', () => {
    const identity = compose()

    expect(identity('x')).toBe('x')
  })
})

describe(pipe, () => {
  it('should pipe functions from left to right', () => {
    const fn = pipe(trimText, upperText, addPrefix)

    expect(fn('  abc  ')).toBe('ID-ABC')
  })

  it('should pass all arguments to the leftmost function on each call', () => {
    const calculate = pipe(sum, double)

    expect(pipe(sum)).toBe(sum)
    expect(calculate(2, 3)).toBe(10)
    expect(calculate(1, 2)).toBe(6)
  })

  it('should return identity for empty pipe', () => {
    const identity = pipe()

    expect(identity(123)).toBe(123)
  })
})

describe('throttle/debounce', () => {
  it('throttle should limit calls', () => {
    vi.useFakeTimers()
    const spy = vi.fn()
    const fn = throttle(50, spy)

    fn()
    fn()
    vi.advanceTimersByTime(60)
    fn()
    expect(spy).toHaveBeenCalledTimes(2)
    vi.useRealTimers()
  })

  it('debounce should delay calls', () => {
    vi.useFakeTimers()
    const spy = vi.fn<(value: string) => void>()
    const fn = debounce(50, spy)

    fn('first')
    fn('second')
    expect(spy).not.toHaveBeenCalled()
    vi.advanceTimersByTime(49)
    expect(spy).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect(spy).toHaveBeenCalledExactlyOnceWith('second')
    vi.useRealTimers()
  })

  it('cancel should clear pending execution without disabling future calls', () => {
    vi.useFakeTimers()
    const spy = vi.fn()
    const fn = debounce(50, spy)

    fn()
    fn.cancel()
    vi.advanceTimersByTime(60)
    expect(spy).not.toHaveBeenCalled()

    fn()
    vi.advanceTimersByTime(50)
    expect(spy).toHaveBeenCalledOnce()
    vi.useRealTimers()
  })

  it('throttle should support trailing calls with the latest arguments', () => {
    vi.useFakeTimers()
    const spy = vi.fn<(value: string) => void>()
    const fn = throttle(50, spy)

    fn('first')
    fn('second')
    fn('third')
    expect(spy).toHaveBeenCalledOnce()
    expect(spy).toHaveBeenLastCalledWith('first')

    vi.advanceTimersByTime(50)
    expect(spy).toHaveBeenCalledTimes(2)
    expect(spy).toHaveBeenLastCalledWith('third')
    vi.useRealTimers()
  })

  it('debounce should preserve the latest receiver', () => {
    vi.useFakeTimers()
    const values: string[] = []
    const fn = debounce(50, function callback(this: { value: string }) {
      values.push(this.value)
    })

    fn.call({ value: 'first' })
    fn.call({ value: 'second' })
    vi.advanceTimersByTime(50)

    expect(values).toStrictEqual(['second'])
    vi.useRealTimers()
  })

  it('should reject invalid delays', () => {
    expect(() => throttle(-1, () => {})).toThrow(RangeError)
    expect(() => debounce(Number.POSITIVE_INFINITY, () => {})).toThrow(
      RangeError,
    )
  })
})
