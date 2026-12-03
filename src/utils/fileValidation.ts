/**
 * Normalises a MIME type string by stripping charset and other params.
 * e.g. "text/plain; charset=utf-8" → "text/plain"
 */
export function normaliseMime(raw: string): string {
  return raw.split(';')[0].trim().toLowerCase();
}

export const ALLOWED_MIME_TYPES = ['application/pdf', 'text/plain'] as const;
export const ALLOWED_EXTENSIONS = ['.pdf', '.txt'] as const;

/**
 * Validates file extension against the allowed list (case-insensitive).
 */
export function hasAllowedExtension(filename: string): boolean {
  const lower = filename.toLowerCase();
  return ALLOWED_EXTENSIONS.some(ext => lower.endsWith(ext));
}

/**
 * Validates magic bytes to confirm the file content matches its declared MIME type.
 *
 * PDF: must start with %PDF (0x25 0x50 0x44 0x46)
 * TXT: must not contain null bytes in the first 512 bytes (binary-file heuristic)
 */
export function validateMagicBytes(buffer: Buffer, mimeType: string): boolean {
  if (buffer.length === 0) return false;

  if (mimeType === 'application/pdf') {
    return (
      buffer.length >= 4 &&
      buffer[0] === 0x25 && // %
      buffer[1] === 0x50 && // P
      buffer[2] === 0x44 && // D
      buffer[3] === 0x46    // F
    );
  }

  if (mimeType === 'text/plain') {
    // A file claiming to be plain text must not have null bytes → not binary
    const sample = buffer.subarray(0, Math.min(512, buffer.length));
    return !sample.includes(0x00);
  }

  return false;
}
