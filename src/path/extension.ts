/**
 * Removes the file extension from a filename.
 *
 * @param filename - The filename to remove the extension from.
 * @returns The filename without the extension.
 * @example
 *
 * ```typescript
 * import { removeFileExtension } from '@ntnyq/utils'
 *
 * const result = removeFileExtension('archive.tar.gz')
 * console.log(result) // => 'archive.tar'
 * ```
 *
 */
export function removeFileExtension(filename: string): string {
  const lastSlashIndex = Math.max(
    filename.lastIndexOf('/'),
    filename.lastIndexOf('\\'),
  )
  const basenameIndex = lastSlashIndex + 1
  const basename = filename.slice(basenameIndex)

  if (!basename || /^\.+$/u.test(basename)) {
    return filename
  }

  // Dotfiles like `.env` are treated as filenames without extension.
  if (basename.startsWith('.') && !basename.slice(1).includes('.')) {
    return filename
  }

  const nextBasename = basename.replace(/\.[^/.]*$/u, '')

  return filename.slice(0, basenameIndex) + nextBasename
}

/**
 * Gets the file extension from a filename.
 * @param filePath - The filePath to get the extension from.
 * @returns The file extension, or undefined if there is none.
 * @example
 *
 * ```typescript
 * import { getFileExtension } from '@ntnyq/utils'
 *
 * const result = getFileExtension('photo.jpg')
 * console.log(result) // => 'jpg'
 * ```
 *
 */
export function getFileExtension(filePath?: string): string | undefined {
  if (filePath == null || filePath === '') {
    return undefined
  }

  const queryIndex = filePath.indexOf('?')
  const pathWithoutQuery =
    queryIndex === -1 ? filePath : filePath.slice(0, queryIndex)
  const hashIndex = pathWithoutQuery.indexOf('#')
  const pathBeforeHash =
    hashIndex === -1 ? pathWithoutQuery : pathWithoutQuery.slice(0, hashIndex)
  const basenameBeforeHash = pathBeforeHash.slice(
    Math.max(
      pathBeforeHash.lastIndexOf('/'),
      pathBeforeHash.lastIndexOf('\\'),
    ) + 1,
  )
  const normalizedPath =
    hashIndex !== -1 && /\.[^.]+$/u.test(basenameBeforeHash)
      ? pathBeforeHash
      : pathWithoutQuery
  const basename = normalizedPath.slice(
    Math.max(
      normalizedPath.lastIndexOf('/'),
      normalizedPath.lastIndexOf('\\'),
    ) + 1,
  )

  if (!basename || /^\.+$/u.test(basename)) {
    return undefined
  }

  const match = basename.match(/\.(?<extension>[^.]+)$/u)

  return match?.groups?.['extension']
}
