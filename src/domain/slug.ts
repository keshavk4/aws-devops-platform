import { randomBytes } from "node:crypto";

const ALPHABET = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";

/**
 * Unbiased base62 slug. Bytes at or above the largest multiple of the
 * alphabet size are discarded so the modulo does not favor early characters.
 */
export function newSlug(length: number): string {
  const limit = 256 - (256 % ALPHABET.length);
  let slug = "";
  while (slug.length < length) {
    const bytes = randomBytes(length);
    for (const byte of bytes) {
      if (byte >= limit) continue;
      const character = ALPHABET[byte % ALPHABET.length];
      if (character === undefined) continue;
      slug += character;
      if (slug.length === length) break;
    }
  }
  return slug;
}
