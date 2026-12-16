/**
 * A mutable or readonly array of JSON values.
 */
export type JsonArray = JsonValue[] | readonly JsonValue[]

/**
 * A JSON object with string keys.
 */
export type JsonObject = { [Key in string]: JsonValue } & {
  [Key in string]?: JsonValue | undefined
}

/**
 * A JSON value without nested elements.
 */
export type JsonPrimitive = boolean | number | string | null

/**
 * A primitive, array or object representable in JSON.
 *
 * @copyright {@link https://github.com/sindresorhus/type-fest/blob/main/source/basic.d.ts}
 */
export type JsonValue = JsonArray | JsonObject | JsonPrimitive
