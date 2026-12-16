/**
 * Extracts the default export type or keeps the module type when no default is declared.
 */
export type InteropModuleDefault<T> = T extends { default: infer U } ? U : T
