/**
 * Client-side capacity maths for LSB steganography.
 *
 * Assumption (must match the Phase 4 backend): 1 bit is stored in the least significant
 * bit of each R, G and B channel value (3 bits per pixel).
 *
 * Payload layout (also defined in Phase 4):
 *   magic (4) + version (1) + payload length (4) + salt (16) + nonce (12) + ciphertext + GCM tag (16)
 */
export const BITS_PER_PIXEL = 3;
export const PAYLOAD_OVERHEAD_BYTES = 4 + 1 + 4 + 16 + 12 + 16; // 53

export function imageCapacityBytes(width: number, height: number): number {
  return Math.floor((width * height * BITS_PER_PIXEL) / 8);
}

export function maxMessageBytes(width: number, height: number): number {
  return Math.max(0, imageCapacityBytes(width, height) - PAYLOAD_OVERHEAD_BYTES);
}

export function utf8Length(text: string): number {
  return new TextEncoder().encode(text).length;
}
