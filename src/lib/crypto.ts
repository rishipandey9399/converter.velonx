// Pure TS MD5 + Web Crypto hashing, AES-256-GCM, UUID, ULID, NanoID, Password generator

const MD5_S = [
  7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22,
  5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20,
  4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23,
  6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21,
];

const MD5_K = Array.from({ length: 64 }, (_, i) => Math.floor(Math.abs(Math.sin(i + 1)) * 0x100000000) >>> 0);

export function md5Hex(input: Uint8Array | string): string {
  const raw = typeof input === 'string' ? new TextEncoder().encode(input) : input;
  const bitLen = raw.length * 8;
  const paddedLen = (((raw.length + 8) >> 6) + 1) << 6;
  const msg = new Uint8Array(paddedLen);
  msg.set(raw);
  msg[raw.length] = 0x80;

  const view = new DataView(msg.buffer);
  view.setUint32(paddedLen - 8, bitLen >>> 0, true);
  view.setUint32(paddedLen - 4, Math.floor(bitLen / 0x100000000) >>> 0, true);

  let a0 = 0x67452301;
  let b0 = 0xefcdab89;
  let c0 = 0x98badcfe;
  let d0 = 0x10325476;

  for (let offset = 0; offset < paddedLen; offset += 64) {
    let A = a0;
    let B = b0;
    let C = c0;
    let D = d0;

    for (let i = 0; i < 64; i++) {
      let F = 0;
      let g = 0;
      if (i < 16) {
        F = (B & C) | (~B & D);
        g = i;
      } else if (i < 32) {
        F = (D & B) | (~D & C);
        g = (5 * i + 1) % 16;
      } else if (i < 48) {
        F = B ^ C ^ D;
        g = (3 * i + 5) % 16;
      } else {
        F = C ^ (B | ~D);
        g = (7 * i) % 16;
      }
      const m = view.getUint32(offset + g * 4, true);
      const sum = (A + F + MD5_K[i] + m) >>> 0;
      A = D;
      D = C;
      C = B;
      B = (B + ((sum << MD5_S[i]) | (sum >>> (32 - MD5_S[i])))) >>> 0;
    }

    a0 = (a0 + A) >>> 0;
    b0 = (b0 + B) >>> 0;
    c0 = (c0 + C) >>> 0;
    d0 = (d0 + D) >>> 0;
  }

  const out = new Uint8Array(16);
  const ov = new DataView(out.buffer);
  ov.setUint32(0, a0, true);
  ov.setUint32(4, b0, true);
  ov.setUint32(8, c0, true);
  ov.setUint32(12, d0, true);
  return Array.from(out, (b) => b.toString(16).padStart(2, '0')).join('');
}

export type HashAlgorithm = 'MD5' | 'SHA-1' | 'SHA-256' | 'SHA-384' | 'SHA-512';

export async function digestHex(input: Uint8Array | string, alg: HashAlgorithm): Promise<string> {
  if (alg === 'MD5') return md5Hex(input);
  const raw = typeof input === 'string' ? new TextEncoder().encode(input) : input;
  const buf = raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength) as ArrayBuffer;
  const hash = await crypto.subtle.digest(alg, buf);
  return Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, '0')).join('');
}

export async function hashAllAlgorithms(input: Uint8Array | string): Promise<Record<HashAlgorithm, string>> {
  const [md5, sha1, sha256, sha384, sha512] = await Promise.all([
    digestHex(input, 'MD5'),
    digestHex(input, 'SHA-1'),
    digestHex(input, 'SHA-256'),
    digestHex(input, 'SHA-384'),
    digestHex(input, 'SHA-512'),
  ]);
  return { MD5: md5, 'SHA-1': sha1, 'SHA-256': sha256, 'SHA-384': sha384, 'SHA-512': sha512 };
}

const PBKDF2_ITERATIONS_V1 = 150000;
const PBKDF2_ITERATIONS_V2 = 600000;

async function deriveAesKey(password: string, salt: Uint8Array, iterations: number): Promise<CryptoKey> {
  const enc = new TextEncoder().encode(password);
  const baseKey = await crypto.subtle.importKey('raw', enc, 'PBKDF2', false, ['deriveKey']);
  const saltBuf = salt.buffer.slice(salt.byteOffset, salt.byteOffset + salt.byteLength) as ArrayBuffer;
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt: saltBuf, iterations, hash: 'SHA-256' },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

const MAGIC_VXENC_V1 = new Uint8Array([0x56, 0x58, 0x45, 0x31]); // "VXE1"
const MAGIC_VXENC_V2 = new Uint8Array([0x56, 0x58, 0x45, 0x32]); // "VXE2"

export async function aesEncryptBytes(data: Uint8Array, password: string): Promise<Uint8Array> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveAesKey(password, salt, PBKDF2_ITERATIONS_V2);
  const dataBuf = data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength) as ArrayBuffer;
  const cipher = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, dataBuf));
  const out = new Uint8Array(MAGIC_VXENC_V2.length + salt.length + iv.length + cipher.length);
  out.set(MAGIC_VXENC_V2, 0);
  out.set(salt, 4);
  out.set(iv, 20);
  out.set(cipher, 32);
  return out;
}

export async function aesDecryptBytes(payload: Uint8Array, password: string): Promise<Uint8Array> {
  if (payload.length < 33) {
    throw new Error('Invalid encrypted payload length.');
  }
  const isV1 =
    payload[0] === MAGIC_VXENC_V1[0] &&
    payload[1] === MAGIC_VXENC_V1[1] &&
    payload[2] === MAGIC_VXENC_V1[2] &&
    payload[3] === MAGIC_VXENC_V1[3];
  const isV2 =
    payload[0] === MAGIC_VXENC_V2[0] &&
    payload[1] === MAGIC_VXENC_V2[1] &&
    payload[2] === MAGIC_VXENC_V2[2] &&
    payload[3] === MAGIC_VXENC_V2[3];

  if (!isV1 && !isV2) {
    throw new Error('Invalid VXE1/VXE2 encrypted payload header.');
  }
  const salt = payload.slice(4, 20);
  const iv = payload.slice(20, 32);
  const cipher = payload.slice(32);
  const key = await deriveAesKey(password, salt, isV2 ? PBKDF2_ITERATIONS_V2 : PBKDF2_ITERATIONS_V1);
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, cipher);
  return new Uint8Array(plain);
}

export async function aesEncryptText(text: string, password: string): Promise<string> {
  const enc = await aesEncryptBytes(new TextEncoder().encode(text), password);
  let bin = '';
  for (let i = 0; i < enc.length; i++) bin += String.fromCharCode(enc[i]);
  return btoa(bin);
}

export async function aesDecryptText(base64Payload: string, password: string): Promise<string> {
  const bin = atob(base64Payload.trim());
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const plain = await aesDecryptBytes(bytes, password);
  return new TextDecoder().decode(plain);
}

export function generateUuidV4(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = Array.from(b, (v) => v.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

const CROCKFORD = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
export function generateUlid(timeMs = Date.now()): string {
  let t = Math.max(0, Math.floor(timeMs));
  let timeChars = '';
  for (let i = 0; i < 10; i++) {
    timeChars = CROCKFORD[t % 32] + timeChars;
    t = Math.floor(t / 32);
  }
  const rand = crypto.getRandomValues(new Uint8Array(16));
  let randChars = '';
  for (let i = 0; i < 16; i++) {
    randChars += CROCKFORD[rand[i] % 32];
  }
  return timeChars + randChars;
}

const NANO_ALPHABET = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz_-';
export function generateNanoId(size = 21): string {
  const bytes = crypto.getRandomValues(new Uint8Array(size));
  let id = '';
  for (let i = 0; i < size; i++) id += NANO_ALPHABET[bytes[i] & 63];
  return id;
}

export interface PasswordOptions {
  length: number;
  upper: boolean;
  lower: boolean;
  numbers: boolean;
  symbols: boolean;
  excludeSimilar: boolean;
}

export function generatePassword(opts: PasswordOptions): string {
  let pool = '';
  const similar = /[il1Lo0O]/g;
  const clean = (s: string) => (opts.excludeSimilar ? s.replace(similar, '') : s);
  if (opts.upper) pool += clean('ABCDEFGHIJKLMNOPQRSTUVWXYZ');
  if (opts.lower) pool += clean('abcdefghijklmnopqrstuvwxyz');
  if (opts.numbers) pool += clean('0123456789');
  if (opts.symbols) pool += '!@#$%^&*()-_=+[]{}|;:,.<>?';
  if (!pool) pool = 'abcdefghijklmnopqrstuvwxyz0123456789';

  const rand = new Uint32Array(opts.length);
  crypto.getRandomValues(rand);
  let out = '';
  for (let i = 0; i < opts.length; i++) {
    out += pool[rand[i] % pool.length];
  }
  return out;
}
