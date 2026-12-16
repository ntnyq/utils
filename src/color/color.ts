import { createPadString } from '../string'

/**
 * Hexadecimal RGB notation with one or two digits per channel.
 */
const RE_VALID_HEX_COLOR = /^#(?:[0-9a-f]{6}|[0-9a-f]{3})$/iu

/**
 * Accepts only `#RGB` and `#RRGGBB` strings.
 */
function validateHexColor(hex: string) {
  if (hex.length !== 4 && hex.length !== 7) {
    return false
  }

  if (!hex.startsWith('#')) {
    return false
  }

  return RE_VALID_HEX_COLOR.test(hex)
}

/**
 * Expands three hexadecimal digits to six after the leading `#` has been
 * removed.
 */
function normalizeHexString(hex: string) {
  return hex.length === 6 ? hex : hex.replaceAll(/./gu, '$&$&')
}

/**
 * Rounds to the nearest integer, clamps to 0–255, and maps NaN to zero.
 */
function normalizeChannel(value: number): number {
  if (Number.isNaN(value)) {
    return 0
  }

  return Math.min(255, Math.max(0, Math.round(value)))
}

/**
 * Clamps opacity to 0–1 and maps NaN to transparent.
 */
function normalizeAlpha(value: number): number {
  if (Number.isNaN(value)) {
    return 0
  }

  return Math.min(1, Math.max(0, value))
}

/**
 * Represents a color with RGB and alpha channels.
 *
 * @example
 *
 * ```typescript
 * import { Color } from '@ntnyq/utils'
 *
 * const color = Color.fromHex('#336699').withAlpha(0.5)
 * console.log(color.toRGBAString()) // => 'rgba(51, 102, 153, 0.5)'
 * ```
 */
export class Color {
  /**
   * Red channel from 0 to 255.
   * @default 0
   */
  public red = 0
  /**
   * Green channel from 0 to 255.
   * @default 0
   */
  public green = 0
  /**
   * Blue channel from 0 to 255.
   * @default 0
   */
  public blue = 0
  /**
   * Opacity from 0 (transparent) to 1 (opaque).
   * @default 1
   */
  public alpha = 1

  /**
   * Creates a color with normalized RGB and alpha channels.
   *
   * @param red - Red channel value, clamped to the range from 0 to 255.
   * @param green - Green channel value, clamped to the range from 0 to 255.
   * @param blue - Blue channel value, clamped to the range from 0 to 255.
   * @param alpha - Alpha channel value, clamped to the range from 0 to 1.
   *
   * @example
   *
   * ```typescript
   * import { Color } from '@ntnyq/utils'
   *
   * const color = new Color(300, -10, 64, 0.5)
   * console.log(color.toRGBAString()) // => 'rgba(255, 0, 64, 0.5)'
   * ```
   */
  constructor(red = 0, green = 0, blue = 0, alpha = 1) {
    this.red = normalizeChannel(red)
    this.green = normalizeChannel(green)
    this.blue = normalizeChannel(blue)
    this.alpha = normalizeAlpha(alpha)
  }

  /**
   * Creates a color from RGB channel values.
   *
   * @param red - Red channel value.
   * @param green - Green channel value.
   * @param blue - Blue channel value.
   * @returns A color with full opacity.
   *
   * @example
   *
   * ```typescript
   * import { Color } from '@ntnyq/utils'
   *
   * const color = Color.fromRGB(255, 128, 0)
   * console.log(color.toRGBAString()) // => 'rgba(255, 128, 0, 1)'
   * ```
   */
  static fromRGB(red: number, green: number, blue: number): Color {
    return new Color(red, green, blue)
  }

  /**
   * Creates a color from RGBA channel values.
   *
   * @param red - Red channel value.
   * @param green - Green channel value.
   * @param blue - Blue channel value.
   * @param alpha - Alpha channel value.
   * @returns A color with the given opacity.
   *
   * @example
   *
   * ```typescript
   * import { Color } from '@ntnyq/utils'
   *
   * const color = Color.fromRGBA(255, 128, 0, 0.25)
   * console.log(color.toRGBAString()) // => 'rgba(255, 128, 0, 0.25)'
   * ```
   */
  static fromRGBA(
    red: number,
    green: number,
    blue: number,
    alpha: number,
  ): Color {
    return new Color(red, green, blue, alpha)
  }

  /**
   * Creates a color from a `#RGB` or `#RRGGBB` hexadecimal string.
   *
   * @param hex - Hexadecimal color string.
   * @returns The parsed color with full opacity.
   * @throws {Error} If the string is not a supported hexadecimal color.
   *
   * @example
   *
   * ```typescript
   * import { Color } from '@ntnyq/utils'
   *
   * const color = Color.fromHex('#f80')
   * console.log(color.toHexString()) // => '#FF8800'
   * ```
   */
  static fromHex(hex: string): Color {
    if (!validateHexColor(hex)) {
      throw new Error('Invalid hex color')
    }

    const [red, green, blue] = normalizeHexString(hex.slice(1))
      .match(/.{2}/gu)
      ?.map(value => Number.parseInt(value, 16)) ?? [0, 0, 0]

    return new Color(red, green, blue)
  }

  /**
   * Gets the perceived brightness on a scale from 0 to 255.
   *
   * @returns The weighted brightness of the RGB channels.
   *
   * @example
   *
   * ```typescript
   * import { Color } from '@ntnyq/utils'
   *
   * const color = Color.fromHex('#808080')
   * console.log(color.brightness) // => 128
   * ```
   */
  get brightness(): number {
    return (this.red * 299 + this.green * 587 + this.blue * 114) / 1000
  }

  /**
   * Gets whether the color is considered dark.
   *
   * @returns `true` when the perceived brightness is below 128.
   *
   * @example
   *
   * ```typescript
   * import { Color } from '@ntnyq/utils'
   *
   * const color = Color.fromHex('#123')
   * console.log(color.isDark) // => true
   * ```
   */
  get isDark(): boolean {
    return this.brightness < 128
  }

  /**
   * Gets whether the color is considered light.
   *
   * @returns `true` when the color is not considered dark.
   *
   * @example
   *
   * ```typescript
   * import { Color } from '@ntnyq/utils'
   *
   * const color = Color.fromHex('#abc')
   * console.log(color.isLight) // => true
   * ```
   */
  get isLight(): boolean {
    return !this.isDark
  }

  /**
   * Formats the RGB channels as a hexadecimal color string.
   *
   * @param isUpperCase - Whether to use uppercase hexadecimal digits.
   * @returns The color in `#RRGGBB` format.
   *
   * @example
   *
   * ```typescript
   * import { Color } from '@ntnyq/utils'
   *
   * const color = Color.fromRGB(10, 20, 30)
   * console.log(color.toHexString()) // => '#0A141E'
   * console.log(color.toHexString(false)) // => '#0a141e'
   * ```
   */
  toHexString(isUpperCase = true): string {
    const pad2 = createPadString({ length: 2, char: '0' })
    const hexString = `#${pad2(this.red.toString(16))}${pad2(this.green.toString(16))}${pad2(this.blue.toString(16))}`

    return isUpperCase ? hexString.toUpperCase() : hexString
  }

  /**
   * Formats the color as an RGBA CSS color string.
   *
   * @returns The color in `rgba(red, green, blue, alpha)` format.
   *
   * @example
   *
   * ```typescript
   * import { Color } from '@ntnyq/utils'
   *
   * const color = Color.fromRGBA(10, 20, 30, 0.4)
   * console.log(color.toRGBAString()) // => 'rgba(10, 20, 30, 0.4)'
   * ```
   */
  toRGBAString(): string {
    return `rgba(${this.red}, ${this.green}, ${this.blue}, ${this.alpha})`
  }

  /**
   * Copies the color with a new opacity.
   *
   * @param alpha - Opacity from 0 to 1. Defaults to 1.
   * @returns A new color with the same RGB channels.
   *
   * @example
   *
   * ```typescript
   * import { Color } from '@ntnyq/utils'
   *
   * const color = Color.fromHex('#369')
   * const translucent = color.withAlpha(0.5)
   * console.log(translucent.alpha) // => 0.5
   * console.log(color.alpha) // => 1
   * ```
   */
  withAlpha(alpha = 1): Color {
    return new Color(this.red, this.green, this.blue, alpha)
  }

  /**
   * Increases each RGB channel by a percentage of its full range.
   *
   * @param percentage - Percentage of 255, rounded to a whole channel step.
   * @returns A new color with the original opacity.
   *
   * @example
   *
   * ```typescript
   * import { Color } from '@ntnyq/utils'
   *
   * const color = Color.fromHex('#369')
   * console.log(color.lighten(20).toHexString()) // => '#6699CC'
   * ```
   */
  lighten(percentage = 0): Color {
    const amount = Math.round((percentage / 100) * 255)

    return new Color(
      Math.min(this.red + amount, 255),
      Math.min(this.green + amount, 255),
      Math.min(this.blue + amount, 255),
      this.alpha,
    )
  }

  /**
   * Decreases each RGB channel by a percentage of its full range.
   *
   * @param percentage - Percentage of 255, rounded to a whole channel step.
   * @returns A new color with the original opacity.
   *
   * @example
   *
   * ```typescript
   * import { Color } from '@ntnyq/utils'
   *
   * const color = Color.fromHex('#369')
   * console.log(color.darken(20).toHexString()) // => '#003366'
   * ```
   */
  darken(percentage = 0): Color {
    const amount = Math.round((percentage / 100) * 255)

    return new Color(
      Math.max(this.red - amount, 0),
      Math.max(this.green - amount, 0),
      Math.max(this.blue - amount, 0),
      this.alpha,
    )
  }
}
