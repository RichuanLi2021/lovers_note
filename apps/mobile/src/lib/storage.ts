import { File } from 'expo-file-system';

const B64_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const B64_LOOKUP = new Uint8Array(256);
for (let i = 0; i < B64_CHARS.length; i++) {
  B64_LOOKUP[B64_CHARS.charCodeAt(i)] = i;
}

/**
 * Converts a base64 encoded string into a binary ArrayBuffer.
 * Does NOT use atob() to avoid string encoding corruption of binary bytes (>127) in React Native / Hermes.
 */
export function base64ToArrayBuffer(base64: string): ArrayBuffer {
  let clean = base64.includes(',') ? base64.split(',')[1] : base64;
  clean = clean.replace(/[^A-Za-z0-9+/=]/g, '');

  const len = clean.length;
  if (len === 0) return new ArrayBuffer(0);

  let validLen = len;
  if (clean[len - 1] === '=') {
    validLen--;
    if (clean[len - 2] === '=') {
      validLen--;
    }
  }

  const byteLength = Math.floor((validLen * 3) / 4);
  const arrayBuffer = new ArrayBuffer(byteLength);
  const bytes = new Uint8Array(arrayBuffer);

  let p = 0;
  for (let i = 0; i < len; i += 4) {
    const c1 = B64_LOOKUP[clean.charCodeAt(i)];
    const c2 = B64_LOOKUP[clean.charCodeAt(i + 1)];
    const c3 = B64_LOOKUP[clean.charCodeAt(i + 2)];
    const c4 = B64_LOOKUP[clean.charCodeAt(i + 3)];

    bytes[p++] = (c1 << 2) | (c2 >> 4);
    if (p < byteLength) {
      bytes[p++] = ((c2 & 15) << 4) | (c3 >> 2);
    }
    if (p < byteLength) {
      bytes[p++] = ((c3 & 3) << 6) | c4;
    }
  }

  return arrayBuffer;
}

/**
 * Reads a local file URI or base64 payload into a binary ArrayBuffer suitable for Supabase Storage uploads.
 */
export async function uriToArrayBuffer(uri: string, base64?: string | null): Promise<ArrayBuffer> {
  if (base64) {
    return base64ToArrayBuffer(base64);
  }
  // SDK 57 File API (readAsStringAsync no longer exists in expo-file-system).
  const b64 = await new File(uri).base64();
  return base64ToArrayBuffer(b64);
}
