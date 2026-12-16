/**
 * @file storage utils
 * @module Storage
 */

/**
 * Byte counts for the supported binary storage units.
 */
export const STORAGE_UNITS = {
  /**
   * Base unit for storage conversions.
   */
  BYTE: 1,
  /**
   * Bytes in 1 KiB (1024 bytes).
   */
  KB: 1024,
  /**
   * Bytes in 1 MiB (1024 KiB).
   */
  MB: 1_048_576,
  /**
   * Bytes in 1 GiB (1024 MiB).
   */
  GB: 1_073_741_824,
  /**
   * Bytes in 1 TiB (1024 GiB).
   */
  TB: 1_099_511_627_776,
} as const

/**
 * Unit key for byte conversions using powers of 1024.
 */
export type StorageUnit = keyof typeof STORAGE_UNITS

/**
 * Converts storage units to bytes.
 * @param value - The size value.
 * @param fromUnit - The source unit (default: 'MB').
 * @returns The size in bytes.
 *
 * @example
 *
 * ```typescript
 * import { convertToBytes } from '@ntnyq/utils'
 *
 * convertToBytes(5, 'MB') // 5242880
 * convertToBytes(1, 'GB') // 1073741824
 * convertToBytes(512, 'KB') // 524288
 * ```
 */
export function convertToBytes(
  value: number,
  fromUnit: StorageUnit = 'MB',
): number {
  return value * STORAGE_UNITS[fromUnit]
}

/**
 * Converts bytes to specified storage unit.
 * @param bytes - The size in bytes.
 * @param toUnit - The target unit (default: 'MB').
 * @returns The size in the specified unit.
 *
 * @example
 *
 * ```typescript
 * import { convertFromBytes } from '@ntnyq/utils'
 *
 * convertFromBytes(5242880, 'MB') // 5
 * convertFromBytes(1073741824, 'GB') // 1
 * convertFromBytes(524288, 'KB') // 512
 * ```
 */
export function convertFromBytes(
  bytes: number,
  toUnit: StorageUnit = 'MB',
): number {
  return bytes / STORAGE_UNITS[toUnit]
}

/**
 * Converts between storage units.
 * @param value - The size value.
 * @param fromUnit - The source unit.
 * @param toUnit - The target unit.
 * @returns The converted size.
 *
 * @example
 *
 * ```typescript
 * import { convertStorageUnit } from '@ntnyq/utils'
 *
 * convertStorageUnit(1, 'GB', 'MB') // 1024
 * convertStorageUnit(2048, 'MB', 'GB') // 2
 * convertStorageUnit(1024, 'KB', 'MB') // 1
 * ```
 */
export function convertStorageUnit(
  value: number,
  fromUnit: StorageUnit,
  toUnit: StorageUnit,
): number {
  const bytes = convertToBytes(value, fromUnit)

  return convertFromBytes(bytes, toUnit)
}
