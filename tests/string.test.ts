import { describe, expect, it, vi } from 'vitest'
import {
  createPadString,
  ensurePrefix,
  ensureSuffix,
  escapeStringRegexp,
  countCodePoints,
  countGraphemes,
  calculateNGramSimilarity,
  getLetterByIndex,
  joinNonEmptyValues,
  randomString,
  slugify,
  truncate,
  unindent,
} from '../src/string'

describe(getLetterByIndex, () => {
  it.each([
    { index: 0, upper: 'A', lower: 'a' },
    { index: 1, upper: 'B', lower: 'b' },
    { index: 12, upper: 'M', lower: 'm' },
    { index: 25, upper: 'Z', lower: 'z' },
  ])('should convert index $index to a letter', ({ index, upper, lower }) => {
    expect(getLetterByIndex(index)).toBe(upper)
    expect(getLetterByIndex(index, false)).toBe(upper)
    expect(getLetterByIndex(index, true)).toBe(lower)
  })

  it.each([
    -1,
    26,
    -0.5,
    0.5,
    25.5,
    Number.NaN,
    Number.POSITIVE_INFINITY,
    Number.NEGATIVE_INFINITY,
  ])('should reject invalid index %s', index => {
    expect(() => getLetterByIndex(index)).toThrow(RangeError)
    expect(() => getLetterByIndex(index, true)).toThrow(RangeError)
  })
})

describe(ensurePrefix, () => {
  it('should add prefix if not present', () => {
    expect(ensurePrefix('world', 'hello-')).toBe('hello-world')
    expect(ensurePrefix('test', 'pre-')).toBe('pre-test')
  })

  it('should not add prefix if already present', () => {
    expect(ensurePrefix('hello-world', 'hello-')).toBe('hello-world')
    expect(ensurePrefix('pre-test', 'pre-')).toBe('pre-test')
  })

  it('should handle empty string', () => {
    expect(ensurePrefix('', 'prefix-')).toBe('prefix-')
  })

  it('should handle empty prefix', () => {
    expect(ensurePrefix('test', '')).toBe('test')
  })
})

describe(ensureSuffix, () => {
  it('should add suffix if not present', () => {
    expect(ensureSuffix('hello', '-world')).toBe('hello-world')
    expect(ensureSuffix('test', '.txt')).toBe('test.txt')
  })

  it('should not add suffix if already present', () => {
    expect(ensureSuffix('hello-world', '-world')).toBe('hello-world')
    expect(ensureSuffix('test.txt', '.txt')).toBe('test.txt')
  })

  it('should handle empty string', () => {
    expect(ensureSuffix('', '-suffix')).toBe('-suffix')
  })

  it('should handle empty suffix', () => {
    expect(ensureSuffix('test', '')).toBe('test')
  })
})

describe(escapeStringRegexp, () => {
  it('should escape special regex characters', () => {
    expect(escapeStringRegexp('hello.world')).toBe(String.raw`hello\.world`)
    expect(escapeStringRegexp('a+b')).toBe(String.raw`a\+b`)
    expect(escapeStringRegexp('a*b')).toBe(String.raw`a\*b`)
    expect(escapeStringRegexp('a?b')).toBe(String.raw`a\?b`)
  })

  it('should escape brackets', () => {
    expect(escapeStringRegexp('[abc]')).toBe(String.raw`\[abc\]`)
    expect(escapeStringRegexp('(abc)')).toBe(String.raw`\(abc\)`)
    expect(escapeStringRegexp('{abc}')).toBe(String.raw`\{abc\}`)
  })

  it('should escape pipe and caret', () => {
    expect(escapeStringRegexp('a|b')).toBe(String.raw`a\|b`)
    expect(escapeStringRegexp('^abc')).toBe(String.raw`\^abc`)
  })

  it('should escape backslash and dollar', () => {
    expect(escapeStringRegexp(String.raw`a\b`)).toBe(String.raw`a\\b`)
    expect(escapeStringRegexp('$100')).toBe(String.raw`\$100`)
  })

  it('should escape hyphen', () => {
    expect(escapeStringRegexp('a-b')).toBe(String.raw`a\x2db`)
  })

  it('should handle empty string', () => {
    expect(escapeStringRegexp('')).toBe('')
  })
})

describe(countCodePoints, () => {
  it.each([
    { value: '', expected: 0 },
    { value: 'hello', expected: 5 },
    { value: '中文', expected: 2 },
    { value: '😀', expected: 1 },
    { value: '𠮷', expected: 1 },
    { value: 'A中😀𠮷', expected: 4 },
    { value: ' a\n\t', expected: 4 },
    { value: '\r\n', expected: 2 },
    { value: '\u0000', expected: 1 },
    { value: 'é', expected: 1 },
    { value: 'e\u0301', expected: 2 },
    { value: '🇨🇳', expected: 2 },
    { value: '👍🏽', expected: 2 },
    { value: '👨‍👩‍👧‍👦', expected: 7 },
    { value: '\uD800', expected: 1 },
    { value: '\uDC00', expected: 1 },
    { value: '\uD800A\uDC00', expected: 3 },
  ])(
    'should count code points in $value as $expected',
    ({ value, expected }) => {
      expect(countCodePoints(value)).toBe(expected)
    },
  )

  it.each([
    { value: 'e\u0301', expected: 2 },
    { value: '🇨🇳', expected: 2 },
    { value: '👨‍👩‍👧‍👦', expected: 7 },
  ])(
    'should distinguish code points from graphemes in $value',
    ({ value, expected }) => {
      expect(countCodePoints(value)).toBe(expected)
      expect(countGraphemes(value)).toBe(1)
    },
  )
})

describe(countGraphemes, () => {
  it('should count ASCII characters', () => {
    expect(countGraphemes('hello')).toBe(5)
    expect(countGraphemes('12345')).toBe(5)
    expect(countGraphemes('')).toBe(0)
  })

  it('should count unicode characters correctly', () => {
    expect(countGraphemes('emoji😀')).toBe(6)
    expect(countGraphemes('你好')).toBe(2)
    expect(countGraphemes('café')).toBe(4) // é is counted as one grapheme
  })

  it('should handle combining characters', () => {
    // e + combining accent
    const combinedChar = 'e\u0301'

    expect(countGraphemes(combinedChar)).toBeLessThanOrEqual(2)
  })
})

describe(joinNonEmptyValues, () => {
  it('should join array with default separator', () => {
    expect(joinNonEmptyValues(['a', 'b', 'c'])).toBe('abc')
  })

  it('should join array with custom separator', () => {
    expect(joinNonEmptyValues(['a', 'b', 'c'], { separator: '-' })).toBe(
      'a-b-c',
    )
    expect(joinNonEmptyValues(['a', 'b', 'c'], { separator: ', ' })).toBe(
      'a, b, c',
    )
  })

  it('should filter out null and undefined', () => {
    expect(joinNonEmptyValues(['a', null, 'b', undefined, 'c'])).toBe('abc')
    expect(
      joinNonEmptyValues(['a', null, 'b', undefined, 'c'], {
        separator: '-',
      }),
    ).toBe('a-b-c')
  })

  it('should keep 0 and other falsy values', () => {
    expect(joinNonEmptyValues([0, 1, 2], { separator: '-' })).toBe('0-1-2')
    // Empty strings are filtered out, not kept
    expect(joinNonEmptyValues(['a', '', 'b'], { separator: '-' })).toBe('a-b')
  })

  it('should handle empty array', () => {
    expect(joinNonEmptyValues([])).toBe('')
    expect(joinNonEmptyValues([], { separator: '-' })).toBe('')
  })

  it('should handle single element', () => {
    expect(joinNonEmptyValues(['a'])).toBe('a')
    expect(joinNonEmptyValues([0])).toBe('0')
  })
})

describe(createPadString, () => {
  it('should produce an empty string for zero width', () => {
    expect(createPadString({ length: 0, char: '0' })('123')).toBe('')
  })

  it('should pad string to specified length', () => {
    const pad = createPadString({ length: 5, char: '0' })

    expect(pad('1')).toBe('00001')
    expect(pad('12')).toBe('00012')
    expect(pad('123')).toBe('00123')
  })

  it('should truncate string if longer than length', () => {
    const pad = createPadString({ length: 3, char: '0' })

    expect(pad('12345')).toBe('345')
  })

  it('should handle different pad characters', () => {
    const pad = createPadString({ length: 5, char: '*' })

    expect(pad('a')).toBe('****a')
  })

  it('should keep string as-is if equal to length', () => {
    const pad = createPadString({ length: 3, char: '0' })

    expect(pad('abc')).toBe('abc')
  })
})

describe(randomString, () => {
  it('should avoid segmentation for default and printable ASCII alphabets and zero samples', () => {
    const segment = vi.spyOn(Intl.Segmenter.prototype, 'segment')

    try {
      for (let index = 0; index < 10; index++) {
        expect(randomString()).toHaveLength(16)
      }

      expect(randomString(4, ' ')).toBe('    ')
      expect(randomString(0, '中'.repeat(1000))).toBe('')
      expect(segment).not.toHaveBeenCalled()
    } finally {
      segment.mockRestore()
    }
  })

  it('should sample CRLF and combining sequences as single graphemes', () => {
    expect(randomString(2, '\r\n')).toBe('\r\n\r\n')
    expect(randomString(2, 'e\u0301')).toBe('e\u0301e\u0301')
  })

  it('should generate string of specified length', () => {
    expect(randomString(10)).toHaveLength(10)
    expect(randomString(20)).toHaveLength(20)
    expect(randomString(1)).toHaveLength(1)
  })

  it('should use default length of 16', () => {
    expect(randomString()).toHaveLength(16)
  })

  it('should use custom charset', () => {
    const result = randomString(10, 'ABC')

    expect(result).toHaveLength(10)
    expect(/^[ABC]+$/u.test(result)).toBeTruthy()
  })

  it('should sample complete Unicode graphemes', () => {
    const result = randomString(4, '😀👩‍💻')
    const graphemes = [...new Intl.Segmenter().segment(result)].map(
      segment => segment.segment,
    )

    expect(graphemes).toHaveLength(4)
    expect(
      graphemes.every(value => value === '😀' || value === '👩‍💻'),
    ).toBeTruthy()
  })

  it('should generate different strings', () => {
    const str1 = randomString(20)
    const str2 = randomString(20)

    expect(str1).not.toBe(str2)
  })

  it('should use default charset containing alphanumeric', () => {
    const result = randomString(100)

    expect(/[0-9a-z]/iu.test(result)).toBeTruthy()
  })

  it('should reject invalid lengths and empty character sets', () => {
    expect(() => randomString(Number.POSITIVE_INFINITY)).toThrow(RangeError)
    expect(() => randomString(1.5)).toThrow(RangeError)
    expect(() => randomString(-1)).toThrow(RangeError)
    expect(() => randomString(1, '')).toThrow(RangeError)
    expect(randomString(0, '')).toBe('')
  })
})

describe(slugify, () => {
  it('should convert to lowercase', () => {
    expect(slugify('HELLO WORLD')).toBe('hello-world')
  })

  it('should replace spaces with hyphens', () => {
    expect(slugify('hello world')).toBe('hello-world')
    expect(slugify('hello  world')).toBe('hello-world')
  })

  it('should remove special characters', () => {
    expect(slugify('hello!@#$world')).toBe('hello-world')
    expect(slugify('hello & world')).toBe('hello-world')
  })

  it('should remove accents', () => {
    expect(slugify('café')).toBe('cafe')
    expect(slugify('naïve')).toBe('naive')
  })

  it('should handle multiple consecutive special chars', () => {
    expect(slugify('hello---world')).toBe('hello-world')
    expect(slugify('hello...world')).toBe('hello-world')
  })

  it('should remove leading and trailing hyphens', () => {
    expect(slugify('-hello-world-')).toBe('hello-world')
  })

  it('should prefix with underscore if starts with number', () => {
    expect(slugify('123 hello')).toBe('_123-hello')
  })

  it('should handle complex cases', () => {
    expect(slugify('Hello, World!')).toBe('hello-world')
    expect(slugify('The Quick Brown Fox')).toBe('the-quick-brown-fox')
  })

  it('should handle empty string', () => {
    expect(slugify('')).toBe('')
  })
})

describe(unindent, () => {
  it('should remove common indentation', () => {
    expect(
      unindent`
        hello
        world
      `,
    ).toBe('hello\nworld')
  })

  it('should handle single line', () => {
    expect(unindent`
      Hello world
    `).toBe('Hello world')
  })

  it('should handle multi-line code', () => {
    expect(
      unindent`
        if (a) {
          b()
        }
      `,
    ).toBe('if (a) {\n  b()\n}')
  })

  it('should remove empty lines at start and end', () => {
    expect(
      unindent`
        hello
        world
      `,
    ).toBe('hello\nworld')
  })

  it('should preserve relative indentation', () => {
    expect(
      unindent`
        outer {
          inner
        }
      `,
    ).toBe('outer {\n  inner\n}')
  })

  it('should handle string input', () => {
    expect(unindent('  hello\n  world')).toBe('hello\nworld')
  })

  it('should include every tagged-template substitution', () => {
    const punctuation = '!'
    const subject = 'world'

    expect(unindent`
      hello ${subject}${punctuation}
      from ${'utils'}
    `).toBe('hello world!\nfrom utils')
  })
})

describe(truncate, () => {
  it('should shrink each cut that splits a surrogate pair', () => {
    expect(truncate('A😀BCD', { maxLength: 5 })).toBe('A...')
    expect(truncate('ABC😀D', { maxLength: 5, position: 'start' })).toBe('...D')
    expect(truncate('A😀BC😀D', { maxLength: 7, position: 'middle' })).toBe(
      'A...D',
    )
    expect(truncate('ABCD', { maxLength: 2, suffix: '.😀' })).toBe('.')
    expect(truncate('ABCD', { maxLength: 1, suffix: '😀' })).toBe('')
  })

  it('should keep complete surrogate pairs at the cut', () => {
    expect(truncate('A😀BCDE', { maxLength: 6 })).toBe('A😀...')
    expect(truncate('ABCD😀', { maxLength: 5, position: 'start' })).toBe(
      '...😀',
    )
  })

  it('should retain complete boundary words when preserving words', () => {
    expect(
      truncate('Hello world again', {
        maxLength: 14,
        preserveWords: true,
      }),
    ).toBe('Hello world...')
    expect(
      truncate('Again hello world', {
        maxLength: 14,
        position: 'start',
        preserveWords: true,
      }),
    ).toBe('...hello world')
    expect(
      truncate('Hello\tworld again', {
        maxLength: 11,
        preserveWords: true,
      }),
    ).toBe('Hello...')
  })

  it('should truncate from end by default', () => {
    expect(truncate('The quick brown fox', { maxLength: 10 })).toBe(
      'The qui...',
    )
  })

  it('should support custom suffix', () => {
    expect(truncate('Hello world', { maxLength: 8, suffix: '..' })).toBe(
      'Hello ..',
    )
  })

  it('should truncate from start', () => {
    expect(
      truncate('The quick brown fox', {
        maxLength: 10,
        position: 'start',
      }),
    ).toBe('...own fox')
  })

  it('should truncate from middle', () => {
    expect(
      truncate('The quick brown fox', {
        maxLength: 11,
        position: 'middle',
      }),
    ).toBe('The ... fox')
  })

  it('should preserve words when enabled', () => {
    expect(
      truncate('The quick brown fox', {
        maxLength: 13,
        preserveWords: true,
      }),
    ).toBe('The quick...')
  })

  it('should return input when shorter than maxLength', () => {
    expect(truncate('Hello', { maxLength: 10 })).toBe('Hello')
  })

  it('should return clipped suffix when maxLength is shorter than suffix', () => {
    expect(truncate('Hello world', { maxLength: 2 })).toBe('..')
  })
})

describe(calculateNGramSimilarity, () => {
  it('should return 1 for same string', () => {
    expect(calculateNGramSimilarity('hello', 'hello')).toBe(1)
    expect(calculateNGramSimilarity('hello', 'hello', { sliceLength: 2 })).toBe(
      1,
    )
  })

  it('should return 0 for different strings', () => {
    expect(calculateNGramSimilarity('hello', 'world')).toBe(0)
  })

  it('should return 0 if either string is empty', () => {
    expect(calculateNGramSimilarity('hello', '')).toBe(0)
    expect(calculateNGramSimilarity('', 'hello')).toBe(0)
    expect(calculateNGramSimilarity('', '')).toBe(0)
  })

  it('should be case-insensitive by default', () => {
    expect(calculateNGramSimilarity('Hello', 'hello')).toBe(1)
    expect(calculateNGramSimilarity('HELLO', 'hello')).toBe(1)
  })

  it('should be case-sensitive when specified', () => {
    expect(
      calculateNGramSimilarity('Hello', 'hello', { caseSensitive: true }),
    ).toBeLessThan(1)
  })

  it('should return strong match for rearranged words', () => {
    expect(
      calculateNGramSimilarity('Lorem ipsum dolor', 'Dolor lorem ipsum'),
    ).toBeGreaterThan(0.8)
  })

  it('should return strong match for misspellings', () => {
    expect(
      calculateNGramSimilarity('Lorem ipsum dolor', 'Lorem ipsum dlr'),
    ).toBeGreaterThan(0.7)
  })

  it('should support custom sliceLength', () => {
    expect(
      calculateNGramSimilarity('hello', 'hallo', { sliceLength: 1 }),
    ).toBeGreaterThan(0)
    expect(
      calculateNGramSimilarity('hello', 'hallo', { sliceLength: 3 }),
    ).toBeGreaterThanOrEqual(0)
  })

  it('should return string length if too short for slice length', () => {
    expect(calculateNGramSimilarity('a', 'b', { sliceLength: 3 })).toBe(0)
  })

  it('should reject invalid slice lengths', () => {
    expect(() =>
      calculateNGramSimilarity('abc', 'abc', { sliceLength: 0 }),
    ).toThrow(RangeError)
    expect(() =>
      calculateNGramSimilarity('abc', 'abc', { sliceLength: -1 }),
    ).toThrow(RangeError)
    expect(() =>
      calculateNGramSimilarity('abc', 'abc', { sliceLength: 1.5 }),
    ).toThrow(RangeError)
    expect(() =>
      calculateNGramSimilarity('abc', 'abc', {
        sliceLength: Number.NaN,
      }),
    ).toThrow(RangeError)
  })
})
