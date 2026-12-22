/**
 * Pemilihan acak menggunakan Web Crypto API (CSPRNG)
 * untuk menjamin keadilan tanpa bias dan tanpa Math.random().
 */
export function secureRandomInt(maxExclusive: number): number {
  if (!Number.isInteger(maxExclusive) || maxExclusive <= 0) {
    throw new Error('Batas maksimum pengacakan harus berupa bilangan bulat positif.');
  }
  const cryptoObj = globalThis.crypto;
  if (!cryptoObj || typeof cryptoObj.getRandomValues !== 'function') {
    throw new Error('Perangkat tidak mendukung Web Crypto API yang aman.');
  }

  // Rejection sampling to avoid modulo bias
  const range = 0x100000000; // 2^32
  const limit = range - (range % maxExclusive);
  const buffer = new Uint32Array(1);
  let value = 0;
  do {
    cryptoObj.getRandomValues(buffer);
    value = buffer[0];
  } while (value >= limit);

  return value % maxExclusive;
}

export function pickRandomItem<T>(items: T[]): T {
  if (items.length === 0) {
    throw new Error('Tidak ada peserta yang memenuhi syarat.');
  }
  const index = secureRandomInt(items.length);
  return items[index];
}

export function generateId(prefix = 'id'): string {
  const cryptoObj = globalThis.crypto;
  if (cryptoObj && typeof cryptoObj.randomUUID === 'function') {
    return `${prefix}_${cryptoObj.randomUUID().replace(/-/g, '').slice(0, 14)}`;
  }
  const bytes = new Uint8Array(8);
  cryptoObj.getRandomValues(bytes);
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${prefix}_${hex}`;
}

export function generateToken(length = 24): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
  let result = '';
  for (let i = 0; i < length; i++) {
    result += alphabet[secureRandomInt(alphabet.length)];
  }
  return result;
}

export function generatePairingCode(): string {
  const a = secureRandomInt(900) + 100;
  const b = secureRandomInt(900) + 100;
  return `${a}-${b}`;
}
