/**
 * Built-in issue codes for size, filename extension, and MIME type checks.
 */
export type FileValidationCode =
  | 'file-too-large'
  | 'file-too-small'
  | 'invalid-extension'
  | 'invalid-mime-type'

/**
 * One failed validation rule and the values relevant to the failure.
 */
export interface FileValidationIssue<Code extends string = FileValidationCode> {
  /**
   * Identifies the failed built-in or custom rule.
   */
  code: Code
  /**
   * Observed value, such as the file size in bytes or the full filename.
   */
  actual?: unknown
  /**
   * Constraint that was violated, such as a byte limit or allowed extensions.
   */
  expected?: unknown
}

/**
 * Checks a file synchronously. Return an issue on failure or a nullish value
 * on success.
 */
export type FileValidationRule<FileType extends File, Code extends string> = (
  file: FileType,
) => FileValidationIssue<Code> | null | undefined

/**
 * Size and type constraints followed by optional custom rules.
 * @template CustomCode - Additional issue codes returned by custom rules.
 */
export interface ValidateFileOptions<
  FileType extends File = File,
  CustomCode extends string = never,
> {
  /**
   * Allowed filename extensions with or without a leading dot. An empty
   * list accepts any filename.
   * @default []
   */
  allowedExtensions?: readonly string[]

  /**
   * Allowed MIME types, including groups such as `image/*`. An empty list
   * accepts any type.
   * @default []
   */
  allowedMimeTypes?: readonly string[]

  /**
   * Inclusive maximum file size in bytes.
   */
  maxSize?: number

  /**
   * Inclusive minimum file size in bytes.
   */
  minSize?: number

  /**
   * Additional rules run in order after the built-in checks.
   * @default []
   */
  rules?: readonly FileValidationRule<FileType, CustomCode>[]

  /**
   * Stops validation after the first issue.
   *
   * @default false
   */
  stopAtFirstIssue?: boolean
}

/**
 * Original file and issues reported during validation.
 */
export interface ValidateFileResult<
  FileType extends File = File,
  Code extends string = FileValidationCode,
> {
  /**
   * Original file passed to the validator.
   */
  file: FileType
  /**
   * True when no issues were reported.
   */
  isValid: boolean
  /**
   * Failures in validation order, limited to one when `stopAtFirstIssue` is
   * enabled.
   */
  issues: FileValidationIssue<Code>[]
}

/**
 * Requires each supplied byte limit to be a non-negative integer.
 */
function assertValidSizeConstraint(
  size: number | undefined,
  optionName: string,
): void {
  if (
    size !== undefined &&
    (!Number.isFinite(size) || size < 0 || !Number.isInteger(size))
  ) {
    throw new RangeError(`${optionName} must be a non-negative integer`)
  }
}

/**
 * Trims and lowercases an extension, rejects empty input, and adds a leading
 * dot if needed.
 */
function normalizeExtension(extension: string): string {
  const normalizedExtension = extension.trim().toLowerCase()

  if (!normalizedExtension) {
    throw new TypeError('Allowed file extensions must not be empty')
  }

  return normalizedExtension.startsWith('.')
    ? normalizedExtension
    : `.${normalizedExtension}`
}

/**
 * Matches MIME types case-insensitively, including group wildcards and the
 * universal wildcard.
 */
function matchesMimeType(mimeType: string, allowedMimeType: string): boolean {
  const normalizedMimeType = mimeType.toLowerCase()
  const normalizedAllowedMimeType = allowedMimeType.trim().toLowerCase()

  if (normalizedAllowedMimeType === '*/*') {
    return true
  }

  if (normalizedAllowedMimeType.endsWith('/*')) {
    return normalizedMimeType.startsWith(normalizedAllowedMimeType.slice(0, -1))
  }

  return normalizedMimeType === normalizedAllowedMimeType
}

/**
 * Reports the file size in bytes when it falls below the inclusive minimum.
 */
function getMinimumSizeIssue(
  file: File,
  minSize: number | undefined,
): FileValidationIssue | undefined {
  if (minSize === undefined || file.size >= minSize) {
    return undefined
  }

  return {
    code: 'file-too-small',
    actual: file.size,
    expected: minSize,
  }
}

/**
 * Reports the file size in bytes when it exceeds the inclusive maximum.
 */
function getMaximumSizeIssue(
  file: File,
  maxSize: number | undefined,
): FileValidationIssue | undefined {
  if (maxSize === undefined || file.size <= maxSize) {
    return undefined
  }

  return {
    code: 'file-too-large',
    actual: file.size,
    expected: maxSize,
  }
}

/**
 * Reports a MIME mismatch only when at least one allowed type is configured.
 */
function getMimeTypeIssue(
  file: File,
  allowedMimeTypes: readonly string[],
): FileValidationIssue | undefined {
  const isAllowed =
    allowedMimeTypes.length === 0 ||
    allowedMimeTypes.some(allowedMimeType =>
      matchesMimeType(file.type, allowedMimeType),
    )

  if (isAllowed) {
    return undefined
  }

  return {
    code: 'invalid-mime-type',
    actual: file.type,
    expected: allowedMimeTypes,
  }
}

/**
 * Checks case-insensitive filename suffixes, including compound extensions,
 * and reports the normalized alternatives on failure.
 */
function getExtensionIssue(
  file: File,
  allowedExtensions: readonly string[],
): FileValidationIssue | undefined {
  const normalizedExtensions = allowedExtensions.map(extension =>
    normalizeExtension(extension),
  )
  const normalizedFileName = file.name.toLowerCase()
  const isAllowed =
    normalizedExtensions.length === 0 ||
    normalizedExtensions.some(extension =>
      normalizedFileName.endsWith(extension),
    )

  if (isAllowed) {
    return undefined
  }

  return {
    code: 'invalid-extension',
    actual: file.name,
    expected: normalizedExtensions,
  }
}

/**
 * Validates a file against size, MIME type, and extension constraints.
 *
 * @param file - File to validate.
 * @param options - Validation constraints.
 * @returns The original file, validity flag, and issues in validation order.
 * @throws {RangeError} If a size limit is negative, fractional, non-finite,
 * or the minimum exceeds the maximum.
 * @throws {TypeError} If extension validation encounters an empty extension.
 *
 * @example
 *
 * ```typescript
 * import { validateFile } from '@ntnyq/utils'
 *
 * const file = new File(['name,age\nAlice,30'], 'people.csv', { type: 'text/csv' })
 * const result = validateFile(file, {
 *   allowedExtensions: ['csv'],
 *   allowedMimeTypes: ['text/csv'],
 *   maxSize: 1024,
 * })
 * console.log(result.isValid) // => true
 * ```
 */
export function validateFile<
  FileType extends File,
  CustomCode extends string = never,
>(
  file: FileType,
  options: ValidateFileOptions<FileType, CustomCode> = {},
): ValidateFileResult<FileType, FileValidationCode | CustomCode> {
  const {
    allowedExtensions = [],
    allowedMimeTypes = [],
    maxSize,
    minSize,
    rules = [],
    stopAtFirstIssue = false,
  } = options

  assertValidSizeConstraint(minSize, 'minSize')
  assertValidSizeConstraint(maxSize, 'maxSize')

  if (minSize !== undefined && maxSize !== undefined && minSize > maxSize) {
    throw new RangeError('minSize must not be greater than maxSize')
  }

  const issues: FileValidationIssue<FileValidationCode | CustomCode>[] = []
  const builtInIssueResolvers = [
    () => getMinimumSizeIssue(file, minSize),
    () => getMaximumSizeIssue(file, maxSize),
    () => getMimeTypeIssue(file, allowedMimeTypes),
    () => getExtensionIssue(file, allowedExtensions),
  ]

  for (const resolveIssue of builtInIssueResolvers) {
    const issue = resolveIssue()

    if (issue) {
      issues.push(issue)

      if (stopAtFirstIssue) {
        return {
          file,
          isValid: false,
          issues,
        }
      }
    }
  }

  for (const rule of rules) {
    const issue = rule(file)

    if (issue) {
      issues.push(issue)

      if (stopAtFirstIssue) {
        return {
          file,
          isValid: false,
          issues,
        }
      }
    }
  }

  return {
    file,
    isValid: issues.length === 0,
    issues,
  }
}
