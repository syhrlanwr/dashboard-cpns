/**
 * Return a uniformly distributed random integer in [0, maxExclusive)
 * using Web Crypto rejection sampling to eliminate modulo bias.
 */
export function cryptoRandomInt(maxExclusive) {
  if (!Number.isInteger(maxExclusive) || maxExclusive <= 0 || maxExclusive > 0xffffffff) {
    throw new RangeError('maxExclusive must be an integer between 1 and 4294967295');
  }
  if (maxExclusive === 1) return 0;

  const uint32Max = 0x100000000;
  const limit = uint32Max - (uint32Max % maxExclusive);
  const buffer = new Uint32Array(1);

  while (true) {
    globalThis.crypto.getRandomValues(buffer);
    if (buffer[0] < limit) {
      return buffer[0] % maxExclusive;
    }
  }
}

/**
 * Pick one item uniformly at random from an array using CSPRNG.
 * Returns { item, index } or null when the array is empty.
 */
export function pickRandomItem(items) {
  if (!Array.isArray(items) || items.length === 0) {
    return null;
  }
  const index = cryptoRandomInt(items.length);
  return { item: items[index], index };
}

/**
 * Compute the 1-based page number containing a 0-based item index.
 */
export function getPageForIndex(index, pageSize) {
  if (!Number.isInteger(index) || index < 0) return 1;
  if (!Number.isInteger(pageSize) || pageSize <= 0) return 1;
  return Math.floor(index / pageSize) + 1;
}
