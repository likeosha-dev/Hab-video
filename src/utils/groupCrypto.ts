const PBKDF2_ITERATIONS = 150_000;
const SALT_BYTES = 16;
const IV_BYTES = 12;
const KEY_CHECK_PREFIX = 'KADR_GROUP_KEY_CHECK_V1:';

export interface PasswordValidationResult {
  valid: boolean;
  minLength: boolean;
  hasUpper: boolean;
  hasLower: boolean;
  hasDigit: boolean;
  hasSpecial: boolean;
  score: number; // 0..5
}

export function validateStrongPassword(password: string): PasswordValidationResult {
  const minLength = password.length >= 10;
  const hasUpper = /[A-ZА-ЯЁ]/.test(password);
  const hasLower = /[a-zа-яё]/.test(password);
  const hasDigit = /\d/.test(password);
  const hasSpecial = /[^A-Za-zА-Яа-яЁё0-9\s]/.test(password);

  const checks = [minLength, hasUpper, hasLower, hasDigit, hasSpecial];
  const score = checks.filter(Boolean).length;
  return {
    valid: checks.every(Boolean),
    minLength,
    hasUpper,
    hasLower,
    hasDigit,
    hasSpecial,
    score,
  };
}

function bytesToBase64(bytes: Uint8Array): string {
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

function base64ToBytes(b64: string): Uint8Array<ArrayBuffer> {
  const binary = atob(b64);
  const buffer = new ArrayBuffer(binary.length);
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export function generateSaltBase64(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(SALT_BYTES));
  return bytesToBase64(bytes);
}

export async function deriveGroupKey(password: string, saltBase64: string): Promise<CryptoKey> {
  const encoder = new TextEncoder();
  const baseKey = await crypto.subtle.importKey(
    'raw',
    encoder.encode(password),
    'PBKDF2',
    false,
    ['deriveKey'],
  );

  const saltBytes = base64ToBytes(saltBase64);
  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: saltBytes,
      iterations: PBKDF2_ITERATIONS,
      hash: 'SHA-256',
    },
    baseKey,
    {
      name: 'AES-GCM',
      length: 256,
    },
    false,
    ['encrypt', 'decrypt'],
  );
}

export async function encryptBytesWithKey(key: CryptoKey, plain: ArrayBuffer): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(IV_BYTES));
  const cipherBuffer = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, plain);
  const cipherBytes = new Uint8Array(cipherBuffer);
  const combined = new Uint8Array(IV_BYTES + cipherBytes.length);
  combined.set(iv, 0);
  combined.set(cipherBytes, IV_BYTES);
  return bytesToBase64(combined);
}

export async function decryptBytesWithKey(key: CryptoKey, payloadBase64: string): Promise<ArrayBuffer> {
  const combined = base64ToBytes(payloadBase64);
  if (combined.length <= IV_BYTES + 16) {
    throw new Error('Повреждённый зашифрованный блок');
  }
  const iv = combined.subarray(0, IV_BYTES);
  const cipherBytes = combined.subarray(IV_BYTES);
  return crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, cipherBytes);
}

export async function encryptJsonWithKey(key: CryptoKey, value: unknown): Promise<string> {
  const encoded = new TextEncoder().encode(JSON.stringify(value));
  const buf = encoded.buffer.slice(encoded.byteOffset, encoded.byteOffset + encoded.byteLength);
  return encryptBytesWithKey(key, buf);
}

export async function decryptJsonWithKey<T>(key: CryptoKey, payloadBase64: string): Promise<T> {
  const plainBuffer = await decryptBytesWithKey(key, payloadBase64);
  const text = new TextDecoder().decode(plainBuffer);
  return JSON.parse(text) as T;
}

export async function createGroupKeyCheck(key: CryptoKey, groupId: string): Promise<string> {
  const encoded = new TextEncoder().encode(`${KEY_CHECK_PREFIX}${groupId}`);
  const buf = encoded.buffer.slice(encoded.byteOffset, encoded.byteOffset + encoded.byteLength);
  return encryptBytesWithKey(key, buf);
}

export async function verifyGroupPassword(
  password: string,
  saltBase64: string,
  keyCheckCipher: string,
  groupId: string,
): Promise<CryptoKey | null> {
  try {
    const key = await deriveGroupKey(password, saltBase64);
    const plainBuffer = await decryptBytesWithKey(key, keyCheckCipher);
    const decoded = new TextDecoder().decode(plainBuffer);
    if (decoded === `${KEY_CHECK_PREFIX}${groupId}`) {
      return key;
    }
    return null;
  } catch {
    return null;
  }
}
