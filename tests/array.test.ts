import { describe, expect, it, vi } from 'vitest'
import {
  at,
  chunk,
  differenceBy,
  filterFalsy,
  findLastIndex,
  flattenArrayable,
  groupBy,
  intersect,
  isArrayEqual,
  keyBy,
  last,
  mergeArrayable,
  moveArrayItem,
  orderBy,
  partition,
  removeArrayItem,
  removeArrayItemInPlace,
  shuffle,
  shuffleInPlace,
  toArray,
  unique,
  uniqueBy,
  uniqueWith,
} from '../src/array'

describe(findLastIndex, () => {
  it('should return the last matching index without mutating readonly input', () => {
    const source = Object.freeze([{ id: 1 }, { id: 2 }, { id: 1 }])

    expect(findLastIndex(source, item => item?.id === 1)).toBe(2)
    expect(source).toStrictEqual([{ id: 1 }, { id: 2 }, { id: 1 }])
  })

  it('should return -1 for empty arrays and missing matches', () => {
    const predicate = vi.fn(() => true)

    expect(findLastIndex([], predicate)).toBe(-1)
    expect(predicate).not.toHaveBeenCalled()
    expect(findLastIndex([1, 2, 3], value => value === 4)).toBe(-1)
  })

  it('should visit items backward and stop on the first truthy result', () => {
    const source = [1, 2, 3, 4]
    const visited: number[] = []
    const predicate = vi.fn((value: number | undefined, index: number) => {
      visited.push(index)

      return value !== undefined && value % 2 === 1 ? 'matched' : ''
    })

    expect(findLastIndex(source, predicate)).toBe(2)
    expect(visited).toStrictEqual([3, 2])
    expect(predicate).toHaveBeenNthCalledWith(1, 4, 3, source)
    expect(predicate).toHaveBeenNthCalledWith(2, 3, 2, source)
  })

  it.each([
    [undefined, 3],
    [2, 1],
    [1, 1],
    [0, -1],
    [-1, 3],
    [-2, 1],
    [99, 3],
    [2.9, 1],
    [-1.9, 3],
    [Number.NaN, -1],
    [Infinity, 3],
    [-Infinity, -1],
  ])('should search from index %s', (fromIndex, expected) => {
    expect(findLastIndex([1, 2, 3, 2], value => value === 2, fromIndex)).toBe(
      expected,
    )
  })

  it('should clamp negative indexes beyond the start to the first item', () => {
    expect(findLastIndex([1, 2, 1], value => value === 1, -99)).toBe(0)
    expect(findLastIndex([1, 2, 1], value => value === 1, -Infinity)).toBe(0)
    expect(findLastIndex([1, 2, 1], value => value === 1, -0.5)).toBe(0)
  })

  it('should visit sparse slots as undefined', () => {
    const source = [1, undefined, 3]

    Reflect.deleteProperty(source, 1)

    expect(findLastIndex(source, value => value === undefined)).toBe(1)
  })

  it('should capture the initial length and pass the original array', () => {
    const source = [1, 2, 3]
    const visited: number[] = []

    expect(
      findLastIndex(source, (value, index, array) => {
        expect(array).toBe(source)
        visited.push(index)
        source.push(4)

        return value === 1
      }),
    ).toBe(0)
    expect(visited).toStrictEqual([2, 1, 0])
  })
})

describe('readonly array inputs', () => {
  it('should transform frozen arrays into new mutable arrays', () => {
    const source = Object.freeze([1, 2, 2, 3])
    const other = Object.freeze([2, 3])
    const deduplicated = unique(source)
    const chunks = chunk(source, 2)
    const intersection = intersect(source, other)
    const filtered = filterFalsy(Object.freeze([0, 1, false, 2, null]))

    expect(deduplicated).toStrictEqual([1, 2, 3])
    expect(chunks).toStrictEqual([
      [1, 2],
      [2, 3],
    ])
    expect(intersection).toStrictEqual([2, 2, 3])
    expect(filtered).toStrictEqual([1, 2])
    expect(isArrayEqual(source, Object.freeze([1, 2, 2, 3]))).toBeTruthy()
    expect(isArrayEqual(source, other)).toBeFalsy()

    deduplicated.push(4)
    chunks[0]?.push(4)
    intersection.push(4)
    filtered.push(4)
    expect(source).toStrictEqual([1, 2, 2, 3])
    expect(other).toStrictEqual([2, 3])
  })

  it('should flatten and merge frozen arrays without changing their contents', () => {
    const nested = Object.freeze([1, Object.freeze([2, 3])])
    const values = Object.freeze([4, 5])
    const flattened = flattenArrayable(nested)
    const merged = mergeArrayable(values, 6, null, undefined)

    expect(flattened).toStrictEqual([1, 2, 3])
    expect(merged).toStrictEqual([4, 5, 6])
    flattened.push(7)
    merged.push(7)
    expect(nested).toStrictEqual([1, [2, 3]])
    expect(values).toStrictEqual([4, 5])
  })
})

describe(moveArrayItem, () => {
  it('should move an item without mutating the source array', () => {
    const source = ['a', 'b', 'c', 'd'] as const

    expect(moveArrayItem(source, 1, 3)).toStrictEqual(['a', 'c', 'd', 'b'])
    expect(source).toStrictEqual(['a', 'b', 'c', 'd'])
  })

  it('should support negative indexes', () => {
    expect(moveArrayItem(['a', 'b', 'c', 'd'], -1, 0)).toStrictEqual([
      'd',
      'a',
      'b',
      'c',
    ])
    expect(moveArrayItem(['a', 'b', 'c', 'd'], 0, -1)).toStrictEqual([
      'b',
      'c',
      'd',
      'a',
    ])
  })

  it('should return a shallow copy when source and target indexes are equal', () => {
    const source = [{ id: 1 }, { id: 2 }]
    const moved = moveArrayItem(source, 1, 1)

    expect(moved).toStrictEqual(source)
    expect(moved).not.toBe(source)
    expect(moved[0]).toBe(source[0])
  })

  it('should reject invalid and out-of-bounds indexes', () => {
    expect(() => moveArrayItem([], 0, 0)).toThrow(RangeError)
    expect(() => moveArrayItem([1, 2], 2, 0)).toThrow(RangeError)
    expect(() => moveArrayItem([1, 2], 0, -3)).toThrow(RangeError)
    expect(() => moveArrayItem([1, 2], 0.5, 1)).toThrow(RangeError)
    expect(() => moveArrayItem([1, 2], 0, Number.NaN)).toThrow(RangeError)
  })
})

describe(differenceBy, () => {
  it('should exclude objects by their selected keys', () => {
    const source = [
      { id: 1, name: 'Alice' },
      { id: 2, name: 'Bob' },
      { id: 3, name: 'Carol' },
    ]
    const excluded = [{ id: 2, name: 'Robert' }]

    expect(differenceBy(source, excluded, item => item.id)).toStrictEqual([
      { id: 1, name: 'Alice' },
      { id: 3, name: 'Carol' },
    ])
    expect(source).toHaveLength(3)
    expect(excluded).toHaveLength(1)
  })

  it('should preserve source order and non-excluded duplicates', () => {
    expect(
      differenceBy(
        ['Apple', 'banana', 'APPLE', 'cherry', 'Apple'],
        ['BANANA'],
        item => item.toLowerCase(),
      ),
    ).toStrictEqual(['Apple', 'APPLE', 'cherry', 'Apple'])
  })

  it('should pass each item index and owning array to the selector', () => {
    const source = ['keep', 'remove']
    const excluded = ['remove']
    const calls: [string, number, readonly string[]][] = []

    const result = differenceBy(source, excluded, (item, index, array) => {
      calls.push([item, index, array])

      return item
    })

    expect(result).toStrictEqual(['keep'])
    expect(calls).toStrictEqual([
      ['remove', 0, excluded],
      ['keep', 0, source],
      ['remove', 1, source],
    ])
  })

  it('should use SameValueZero equality for selected keys', () => {
    expect(
      differenceBy([Number.NaN, 1, -0, 2], [Number.NaN, 0], value => value),
    ).toStrictEqual([1, 2])
  })

  it('should handle empty arrays', () => {
    const selector = vi.fn((value: number) => value)

    expect(differenceBy([], [1], selector)).toStrictEqual([])
    expect(differenceBy([1, 2], [], selector)).toStrictEqual([1, 2])
    expect(differenceBy([], [], selector)).toStrictEqual([])
  })
})

describe(toArray, () => {
  it('should convert undefined to empty array', () => {
    expect(toArray()).toStrictEqual([])
    expect(toArray(undefined)).toStrictEqual([])
  })

  it('should convert null to empty array', () => {
    expect(toArray(null)).toStrictEqual([])
  })

  it('should keep arrays as-is', () => {
    const mutable = [1, 2, 3]
    const readonly = Object.freeze([1, 2, 3] as const)

    expect(toArray(mutable)).toBe(mutable)
    expect(toArray(readonly)).toBe(readonly)
    expect(toArray([])).toStrictEqual([])
  })

  it('should wrap non-array values in array', () => {
    expect(toArray(1)).toStrictEqual([1])
    expect(toArray('hello')).toStrictEqual(['hello'])
    expect(toArray(true)).toStrictEqual([true])
    expect(toArray({ a: 1 })).toStrictEqual([{ a: 1 }])
  })
})

describe(intersect, () => {
  it('should return intersecting items', () => {
    expect(
      intersect(
        ['a', 'b', 1, true, undefined, {}],
        ['a', 'b', 1, true, undefined, {}],
      ),
    ).toMatchInlineSnapshot(`
      [
        "a",
        "b",
        1,
        true,
        undefined,
      ]
    `)
  })

  it('should return common elements', () => {
    expect(intersect([1, 2, 3, 4], [3, 4, 5, 6])).toStrictEqual([3, 4])
    expect(intersect(['a', 'b', 'c'], ['b', 'c', 'd'])).toStrictEqual([
      'b',
      'c',
    ])
  })

  it('should return empty array when no intersection', () => {
    expect(intersect([1, 2, 3], [4, 5, 6])).toStrictEqual([])
    expect(intersect([], [1, 2, 3])).toStrictEqual([])
    expect(intersect([1, 2, 3], [])).toStrictEqual([])
  })

  it('should handle empty arrays', () => {
    expect(intersect([], [])).toStrictEqual([])
  })

  it('should preserve the order and duplicates of the first array', () => {
    expect(intersect([2, 1, 3, 2], [1, 1, 2])).toStrictEqual([2, 1, 2])
  })
})

describe(at, () => {
  it('should get item by positive index', () => {
    const arr = ['a', 'b', 'c', 'd']

    expect(at(arr, 0)).toBe('a')
    expect(at(arr, 1)).toBe('b')
    expect(at(arr, 2)).toBe('c')
    expect(at(arr, 3)).toBe('d')
  })

  it('should get item by negative index', () => {
    const arr = ['a', 'b', 'c', 'd']

    expect(at(arr, -1)).toBe('d')
    expect(at(arr, -2)).toBe('c')
    expect(at(arr, -3)).toBe('b')
    expect(at(arr, -4)).toBe('a')
  })

  it('should return undefined for out of bounds index', () => {
    const arr = ['a', 'b', 'c']

    expect(at(arr, 10)).toBeUndefined()
    expect(at(arr, -10)).toBeUndefined()
  })

  it('should return undefined for empty array', () => {
    expect(at([], 0)).toBeUndefined()
    expect(at([], -1)).toBeUndefined()
  })
})

describe(last, () => {
  it('should return last item of array', () => {
    expect(last([1, 2, 3])).toBe(3)
    expect(last(['a', 'b', 'c'])).toBe('c')
  })

  it('should return undefined for empty array', () => {
    expect(last([])).toBeUndefined()
  })

  it('should work with single element array', () => {
    expect(last([42])).toBe(42)
  })
})

describe(chunk, () => {
  it('should split array into chunks', () => {
    expect(chunk([1, 2, 3, 4, 5], 2)).toStrictEqual([[1, 2], [3, 4], [5]])
    expect(chunk([1, 2, 3, 4, 5, 6], 2)).toStrictEqual([
      [1, 2],
      [3, 4],
      [5, 6],
    ])
  })

  it('should handle chunk size equal to array length', () => {
    expect(chunk([1, 2, 3], 3)).toStrictEqual([[1, 2, 3]])
  })

  it('should handle chunk size larger than array length', () => {
    expect(chunk([1, 2, 3], 5)).toStrictEqual([[1, 2, 3]])
  })

  it('should handle empty array', () => {
    expect(chunk([], 2)).toStrictEqual([])
  })

  it('should handle chunk size of 1', () => {
    expect(chunk([1, 2, 3], 1)).toStrictEqual([[1], [2], [3]])
  })

  it('should work with different types', () => {
    expect(chunk(['a', 'b', 'c', 'd'], 2)).toStrictEqual([
      ['a', 'b'],
      ['c', 'd'],
    ])
  })

  it('should reject non-positive and fractional chunk sizes', () => {
    expect(() => chunk([1, 2], 0)).toThrow(RangeError)
    expect(() => chunk([1, 2], -1)).toThrow(RangeError)
    expect(() => chunk([1, 2], 1.5)).toThrow(RangeError)
  })
})

describe(unique, () => {
  it('should remove duplicate primitives', () => {
    expect(unique([1, 2, 2, 3, 3, 3])).toStrictEqual([1, 2, 3])
    expect(unique(['a', 'b', 'b', 'c'])).toStrictEqual(['a', 'b', 'c'])
  })

  it('should handle empty array', () => {
    expect(unique([])).toStrictEqual([])
  })

  it('should handle array with no duplicates', () => {
    expect(unique([1, 2, 3])).toStrictEqual([1, 2, 3])
  })

  it('should keep first occurrence order', () => {
    expect(unique([3, 1, 2, 3, 1])).toStrictEqual([3, 1, 2])
  })

  it('should handle mixed types', () => {
    expect(unique([1, '1', 2, '2', 1, '1'])).toStrictEqual([1, '1', 2, '2'])
  })
})

describe(uniqueBy, () => {
  it('should remove duplicates by selected key', () => {
    const arr = [{ id: 1 }, { id: 2 }, { id: 1 }, { id: 3 }]
    const result = uniqueBy(arr, item => item.id)

    expect(result).toStrictEqual([{ id: 1 }, { id: 2 }, { id: 3 }])
  })

  it('should select case-insensitive string keys', () => {
    const arr = ['Apple', 'banana', 'APPLE', 'Banana', 'cherry']
    const result = uniqueBy(arr, item => item.toLowerCase())

    expect(result).toStrictEqual(['Apple', 'banana', 'cherry'])
  })

  it('should handle empty array', () => {
    expect(uniqueBy([], item => item)).toStrictEqual([])
  })

  it('should pass the item index and source array to the selector', () => {
    const arr = ['a', 'a', 'a']

    expect(
      uniqueBy(arr, (_item, index, source) => `${index}:${source.length}`),
    ).toStrictEqual(arr)
  })
})

describe(uniqueWith, () => {
  it('should remove duplicates by custom equality function', () => {
    const arr = [{ id: 1 }, { id: 2 }, { id: 1 }, { id: 3 }]
    const result = uniqueWith(arr, (a, b) => a.id === b.id)

    expect(result).toStrictEqual([{ id: 1 }, { id: 2 }, { id: 3 }])
  })

  it('should handle case-insensitive string comparison', () => {
    const arr = ['Apple', 'banana', 'APPLE', 'Banana', 'cherry']
    const result = uniqueWith(
      arr,
      (a, b) => a.toLowerCase() === b.toLowerCase(),
    )

    expect(result).toStrictEqual(['Apple', 'banana', 'cherry'])
  })

  it('should handle empty arrays', () => {
    expect(uniqueWith([], () => true)).toStrictEqual([])
  })

  it('should keep all items if equals always returns false', () => {
    const arr = [1, 2, 3]

    expect(uniqueWith(arr, () => false)).toStrictEqual([1, 2, 3])
  })

  it('should keep only the first item if equals always returns true', () => {
    const arr = [1, 2, 3]

    expect(uniqueWith(arr, () => true)).toStrictEqual([1])
  })
})

describe(filterFalsy, () => {
  it('should retain truthy symbols and remove bigint zero', () => {
    const token = Symbol('token')

    expect(filterFalsy([token, 0n, 1n])).toStrictEqual([token, 1n])
  })

  it('should filter out falsy values', () => {
    const mixedArray = [0, 1, false, 2, '', 3, null, 4, undefined, 5]

    expect(filterFalsy(mixedArray)).toStrictEqual([1, 2, 3, 4, 5])
  })

  it('should handle array with all falsy values', () => {
    const falsyArray = [0, false, '', null, undefined]

    expect(filterFalsy(falsyArray)).toStrictEqual([])
  })

  it('should handle array with all truthy values', () => {
    const truthyArray = [1, 'hello', true, 2, 'world']

    expect(filterFalsy(truthyArray)).toStrictEqual([
      1,
      'hello',
      true,
      2,
      'world',
    ])
  })

  it('should handle empty array', () => {
    expect(filterFalsy([])).toStrictEqual([])
  })

  it('should keep objects and arrays even though they are truthy', () => {
    const arr = [0, { a: 1 }, [], 1, null]

    expect(filterFalsy(arr)).toStrictEqual([{ a: 1 }, [], 1])
  })

  it('should handle NaN as falsy', () => {
    const arr = [1, Number.NaN, 2, 3]

    expect(filterFalsy(arr)).toStrictEqual([1, 2, 3])
  })
})

describe(groupBy, () => {
  it('should group numeric and string keys using object property semantics', () => {
    const symbol = Symbol('1')

    expect(groupBy([1, '1', 1, symbol], value => value)).toStrictEqual({
      1: [1, '1', 1],
      [symbol]: [symbol],
    })
  })

  it('should group by the value of a property key', () => {
    const data = [
      { kind: 'fruit', name: 'apple' },
      { kind: 'vegetable', name: 'carrot' },
      { kind: 'fruit', name: 'pear' },
    ] as const

    expect(groupBy(data, 'kind')).toStrictEqual({
      fruit: [data[0], data[2]],
      vegetable: [data[1]],
    })
  })

  it('should safely group special and symbol keys', () => {
    const symbol = Symbol('group')
    const values = ['__proto__', symbol] as const
    const result = groupBy(values, value => value)

    expect(Object.hasOwn(result, '__proto__')).toBeTruthy()
    expect(Reflect.get(result, '__proto__')).toStrictEqual(['__proto__'])
    expect(result[symbol]).toStrictEqual([symbol])
  })

  it('should group by function that returns age value', () => {
    const data = [
      { name: 'Alice', age: 30 },
      { name: 'Bob', age: 25 },
      { name: 'Charlie', age: 30 },
    ]
    const result = groupBy(data, item => String(item.age))

    expect(result).toStrictEqual({
      '25': [{ name: 'Bob', age: 25 }],
      '30': [
        { name: 'Alice', age: 30 },
        { name: 'Charlie', age: 30 },
      ],
    })
  })

  it('should group by function that returns string property', () => {
    const data = [
      { name: 'Alice', age: 30 },
      { name: 'Bob', age: 25 },
      { name: 'Charlie', age: 30 },
    ]
    const result = groupBy(data, item => item.name.length)

    expect(result).toStrictEqual({
      '3': [{ name: 'Bob', age: 25 }],
      '5': [{ name: 'Alice', age: 30 }],
      '7': [{ name: 'Charlie', age: 30 }],
    })
  })

  it('should handle empty array', () => {
    expect(groupBy([], 'key')).toStrictEqual({})
  })

  it('should group by function with different types', () => {
    const data = [
      { id: 1, type: 'a' },
      { id: 2, type: 'b' },
      { id: 3, type: 'a' },
    ]
    const result = groupBy(data, item => item.type)

    expect(result).toStrictEqual({
      a: [
        { id: 1, type: 'a' },
        { id: 3, type: 'a' },
      ],
      b: [{ id: 2, type: 'b' }],
    })
  })

  it('should work with primitive array using function', () => {
    const data = ['apple', 'banana', 'apricot', 'blueberry']
    const result = groupBy(data, item => item[0]!)

    expect(result).toStrictEqual({
      a: ['apple', 'apricot'],
      b: ['banana', 'blueberry'],
    })
  })
})

describe(keyBy, () => {
  it('should keep the last item when numeric and string keys collide', () => {
    const rows = [
      { key: 1, label: 'first' },
      { key: '1', label: 'middle' },
      { key: 1, label: 'last' },
    ]

    expect(keyBy(rows, 'key')).toStrictEqual({ 1: rows[2] })
  })

  it('should index items by a property key', () => {
    const users = [
      { id: 'a', name: 'Alice' },
      { id: 'b', name: 'Bob' },
    ] as const

    expect(keyBy(users, 'id')).toStrictEqual({
      a: users[0],
      b: users[1],
    })
  })

  it('should pass selector context and keep the last duplicate', () => {
    const values = ['first', 'second', 'third']
    const result = keyBy(values, (_value, index, source) =>
      index === source.length - 1 ? 'last' : 'shared',
    )

    expect(result).toStrictEqual({
      last: 'third',
      shared: 'second',
    })
  })

  it('should safely index special and symbol keys', () => {
    const symbol = Symbol('item')
    const values = [
      { key: '__proto__' as PropertyKey, value: 1 },
      { key: symbol as PropertyKey, value: 2 },
    ]
    const result = keyBy(values, item => item.key)

    expect(Object.hasOwn(result, '__proto__')).toBeTruthy()
    expect(Reflect.get(result, '__proto__')).toBe(values[0])
    expect(result[symbol]).toBe(values[1])
  })

  it('should reject selector values that are not property keys', () => {
    expect(() =>
      keyBy([{ id: {} }], item => item.id as unknown as PropertyKey),
    ).toThrow(TypeError)
  })

  it('should return an empty object for an empty array', () => {
    expect(keyBy([], 'id')).toStrictEqual({})
  })
})

describe(orderBy, () => {
  it('should sort sparse slots as undefined according to nulls', () => {
    const values = [3, undefined, 1]

    delete values[1]

    expect(orderBy(values, value => value)).toStrictEqual([1, 3, undefined])
    expect(orderBy(values, value => value, { nulls: 'first' })).toStrictEqual([
      undefined,
      1,
      3,
    ])
    expect(
      orderBy(values, value => value, { directions: 'desc', nulls: 'last' }),
    ).toStrictEqual([3, 1, undefined])
    expect(orderBy(values, value => value ?? 2)).toStrictEqual([
      1,
      undefined,
      3,
    ])
    expect(1 in values).toBeFalsy()
  })

  it('should stably sort by multiple selectors without mutating the source', () => {
    const rows = [
      { id: 1, score: 1, team: 'b' },
      { id: 2, score: 1, team: 'a' },
      { id: 3, score: 2, team: 'a' },
      { id: 4, score: 2, team: 'a' },
    ]

    const result = orderBy(rows, ['team', 'score'], {
      directions: ['asc', 'desc'],
    })

    expect(result.map(row => row.id)).toStrictEqual([3, 4, 2, 1])
    expect(rows.map(row => row.id)).toStrictEqual([1, 2, 3, 4])
  })

  it('should keep empty values last regardless of direction', () => {
    const rows = [
      { id: 'null', value: null },
      { id: 'two', value: 2 },
      { id: 'undefined', value: undefined },
      { id: 'one', value: 1 },
      { id: 'nan', value: Number.NaN },
    ]

    expect(
      orderBy(rows, 'value', { directions: 'desc' }).map(row => row.id),
    ).toStrictEqual(['two', 'one', 'null', 'undefined', 'nan'])
    expect(
      orderBy(rows, 'value', { nulls: 'first' }).map(row => row.id),
    ).toStrictEqual(['null', 'undefined', 'nan', 'one', 'two'])
  })

  it('should use Unicode order by default and an optional collator', () => {
    const rows = [
      { id: 1, name: 'ä' },
      { id: 2, name: 'a' },
      { id: 3, name: 'z' },
    ]

    expect(orderBy(rows, 'name').map(row => row.id)).toStrictEqual([2, 3, 1])
    expect(
      orderBy(rows, 'name', {
        collator: new Intl.Collator('de', { sensitivity: 'base' }),
      }).map(row => row.id),
    ).toStrictEqual([1, 2, 3])
  })

  it('should support selector functions and return a copy without selectors', () => {
    const values = ['aaa', 'b', 'cc']

    expect(orderBy(values, value => value.length)).toStrictEqual([
      'b',
      'cc',
      'aaa',
    ])

    const copied = orderBy(values, [])

    expect(copied).toStrictEqual(values)
    expect(copied).not.toBe(values)
  })

  it('should reject invalid directions and incomparable selector values', () => {
    expect(() =>
      orderBy([1], value => value, {
        directions: 'sideways' as 'asc',
      }),
    ).toThrow(TypeError)
    expect(() =>
      orderBy(
        [{ value: {} }, { value: {} }],
        row => row.value as unknown as number,
      ),
    ).toThrow(TypeError)
  })
})

describe(isArrayEqual, () => {
  it('should compare sparse slots symmetrically as undefined', () => {
    const sparse = [1, 2]

    delete sparse[0]

    expect(isArrayEqual(sparse, [9, 2])).toBeFalsy()
    expect(isArrayEqual([9, 2], sparse)).toBeFalsy()
    expect(isArrayEqual(sparse, [undefined, 2])).toBeTruthy()
    expect(isArrayEqual([undefined, 2], sparse)).toBeTruthy()
  })

  it('should return true for equal arrays', () => {
    expect(isArrayEqual([1, 2, 3], [1, 2, 3])).toBeTruthy()
    expect(isArrayEqual(['a', 'b'], ['a', 'b'])).toBeTruthy()
    expect(isArrayEqual([], [])).toBeTruthy()
  })

  it('should return false for arrays with different lengths', () => {
    expect(isArrayEqual([1, 2, 3], [1, 2])).toBeFalsy()
    expect(isArrayEqual([1], [1, 2, 3])).toBeFalsy()
  })

  it('should return false for arrays with different values', () => {
    expect(isArrayEqual([1, 2, 3], [1, 2, 4])).toBeFalsy()
    expect(isArrayEqual(['a', 'b'], ['a', 'c'])).toBeFalsy()
  })

  it('should return false for arrays with same values in different order', () => {
    expect(isArrayEqual([1, 2, 3], [3, 2, 1])).toBeFalsy()
  })

  it('should use strict equality', () => {
    expect(isArrayEqual([1, 2], ['1', '2'])).toBeFalsy()
    expect(isArrayEqual([0], [false])).toBeFalsy()
  })

  it('should not deeply compare objects', () => {
    expect(isArrayEqual([{ a: 1 }], [{ a: 1 }])).toBeFalsy()
  })
})

describe(removeArrayItem, () => {
  it('should remove the first matching item from a copy', () => {
    const arr = [1, 2, 3, 4]

    expect(removeArrayItem(arr, 3)).toStrictEqual([1, 2, 4])
    expect(arr).toStrictEqual([1, 2, 3, 4])
  })

  it('should remove only first occurrence', () => {
    const arr = [1, 2, 3, 2, 4]

    expect(removeArrayItem(arr, 2)).toStrictEqual([1, 3, 2, 4])
    expect(arr).toStrictEqual([1, 2, 3, 2, 4])
  })

  it('should return a new copy when item is not found', () => {
    const arr = [1, 2, 3]
    const result = removeArrayItem(arr, 5)

    expect(result).toStrictEqual(arr)
    expect(result).not.toBe(arr)
  })

  it('should handle empty array', () => {
    const arr: number[] = []

    expect(removeArrayItem(arr, 1)).toStrictEqual([])
    expect(arr).toStrictEqual([])
  })
})

describe(removeArrayItemInPlace, () => {
  it('should mutate the source and report whether an item was removed', () => {
    const arr = [1, 2, 3]

    expect(removeArrayItemInPlace(arr, 2)).toBeTruthy()
    expect(arr).toStrictEqual([1, 3])
    expect(removeArrayItemInPlace(arr, 4)).toBeFalsy()
  })

  it('should return false for null array', () => {
    // @ts-expect-error testing edge case
    expect(removeArrayItemInPlace(null, 1)).toBeFalsy()
  })
})

describe(shuffle, () => {
  it('should return array with same length', () => {
    const arr = [1, 2, 3, 4, 5]
    const shuffled = shuffle([...arr])

    expect(shuffled).toHaveLength(arr.length)
  })

  it('should contain all original elements', () => {
    const arr = [1, 2, 3, 4, 5]
    const shuffled = shuffle([...arr])

    expect([...shuffled].sort((left, right) => left - right)).toStrictEqual(arr)
  })

  it('should handle empty array', () => {
    expect(shuffle([])).toStrictEqual([])
  })

  it('should handle single element array', () => {
    expect(shuffle([1])).toStrictEqual([1])
  })

  it('should not mutate original array', () => {
    const arr = [1, 2, 3, 4, 5]
    const result = shuffle(arr)

    expect(result).not.toBe(arr)
    expect(arr).toStrictEqual([1, 2, 3, 4, 5])
  })

  it('should handle array with duplicate values', () => {
    const arr = [1, 1, 2, 2, 3]
    const shuffled = shuffle([...arr])

    expect([...shuffled].sort((left, right) => left - right)).toStrictEqual([
      1, 1, 2, 2, 3,
    ])
  })
})

describe(shuffleInPlace, () => {
  it('should mutate and return the source array', () => {
    const arr = [1, 2, 3, 4, 5]

    expect(shuffleInPlace(arr)).toBe(arr)
    expect([...arr].sort((left, right) => left - right)).toStrictEqual([
      1, 2, 3, 4, 5,
    ])
  })
})

describe(flattenArrayable, () => {
  it('should flatten nested arrays', () => {
    expect(
      flattenArrayable([
        [1, 2],
        [3, 4],
      ]),
    ).toStrictEqual([1, 2, 3, 4])
    expect(flattenArrayable([1, [2, 3], 4])).toStrictEqual([1, 2, 3, 4])
  })

  it('should handle undefined and null', () => {
    expect(flattenArrayable(undefined)).toStrictEqual([])
    expect(flattenArrayable(null)).toStrictEqual([])
  })

  it('should convert non-array to array and flatten', () => {
    expect(flattenArrayable(1)).toStrictEqual([1])
    expect(flattenArrayable([1])).toStrictEqual([1])
  })

  it('should handle empty arrays', () => {
    expect(flattenArrayable([])).toStrictEqual([])
    expect(flattenArrayable([[]])).toStrictEqual([])
  })

  it('should handle mixed nested structures', () => {
    expect(flattenArrayable([[1], 2, [3, [4]]])).toStrictEqual([1, 2, 3, [4]])
  })
})

describe(mergeArrayable, () => {
  it('should merge multiple arrays', () => {
    expect(mergeArrayable([1, 2], [3, 4], [5, 6])).toStrictEqual([
      1, 2, 3, 4, 5, 6,
    ])
  })

  it('should handle single values', () => {
    expect(mergeArrayable(1, 2, 3)).toStrictEqual([1, 2, 3])
  })

  it('should handle mixed arrays and single values', () => {
    expect(mergeArrayable([1, 2], 3, [4, 5])).toStrictEqual([1, 2, 3, 4, 5])
  })

  it('should handle null and undefined', () => {
    expect(mergeArrayable(null, undefined, [1, 2])).toStrictEqual([1, 2])
    expect(mergeArrayable([1], null, [2])).toStrictEqual([1, 2])
  })

  it('should handle empty arrays', () => {
    expect(mergeArrayable([], [], [])).toStrictEqual([])
  })

  it('should handle no arguments', () => {
    expect(mergeArrayable()).toStrictEqual([])
  })

  it('should work with different types', () => {
    expect(mergeArrayable(['a'], 'b', ['c', 'd'])).toStrictEqual([
      'a',
      'b',
      'c',
      'd',
    ])
  })
})

describe(partition, () => {
  it('should split array by predicate in one pass', () => {
    const [even, odd] = partition([1, 2, 3, 4, 5], value => value % 2 === 0)

    expect(even).toStrictEqual([2, 4])
    expect(odd).toStrictEqual([1, 3, 5])
  })

  it('should provide index and source array to predicate', () => {
    const source = ['a', 'b', 'c']
    const [matched, unmatched] = partition(
      source,
      (_value, index, array) => index === 0 || array.length === 3,
    )

    expect(matched).toStrictEqual(['a', 'b', 'c'])
    expect(unmatched).toStrictEqual([])
  })

  it('should support type guard predicate', () => {
    const values: (number | string)[] = [1, '2', 3, '4']
    const [numbers, strings] = partition(
      values,
      (value): value is number => typeof value === 'number',
    )

    expect(numbers).toStrictEqual([1, 3])
    expect(strings).toStrictEqual(['2', '4'])
  })

  it('should handle empty array', () => {
    const [matched, unmatched] = partition([], () => true)

    expect(matched).toStrictEqual([])
    expect(unmatched).toStrictEqual([])
  })
})
