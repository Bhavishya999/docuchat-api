import { Hono } from 'hono';
import { v4 as uuidv4 } from 'uuid';
import pdfParse from 'pdf-parse';
import { indexDocument } from '../services/ragPipeline.js';
import { findByNameAndSize } from '../services/vectorStore.js';
import {
  normaliseMime,
  ALLOWED_MIME_TYPES,
  hasAllowedExtension,
  validateMagicBytes,
} from '../utils/fileValidation.js';
import { ErrorCode } from '../types/index.js';
import type { ApiSuccess, ApiError, UploadData } from '../types/index.js';

const MIN_TEXT_LENGTH = 50;
const MAX_FILE_SIZE   = 10 * 1024 * 1024; // 10 MB

const upload = new Hono();

upload.post('/', async (c) => {
  let formData: FormData;
  try {
    formData = await c.req.formData();
  } catch {
    return c.json<ApiError>(
      { success: false, error: { code: ErrorCode.INVALID_REQUEST, message: 'Request must be multipart/form-data.' } },
      400,
    );
  }

  const file = formData.get('file') as File | null;
  if (!file) {
    return c.json<ApiError>(
      { success: false, error: { code: ErrorCode.MISSING_FIELD, message: 'No file provided. Send the file in the "file" field.' } },
      400,
    );
  }

  // ── 1. Extension check ─────────────────────────────────────────────────────
  if (!hasAllowedExtension(file.name)) {
    return c.json<ApiError>(
      { success: false, error: { code: ErrorCode.UNSUPPORTED_FILE_TYPE, message: 'Only .pdf and .txt files are supported.' } },
      415,
    );
  }

  // ── 2. MIME type check ────────────────────────────────────────────────────
  const mimeType = normaliseMime(file.type);
  if (!(ALLOWED_MIME_TYPES as readonly string[]).includes(mimeType)) {
    return c.json<ApiError>(
      { success: false, error: { code: ErrorCode.UNSUPPORTED_FILE_TYPE, message: `MIME type "${mimeType}" is not supported. Upload a PDF or plain-text file.` } },
      415,
    );
  }

  // ── 3. File size check ────────────────────────────────────────────────────
  if (file.size > MAX_FILE_SIZE) {
    return c.json<ApiError>(
      { success: false, error: { code: ErrorCode.FILE_TOO_LARGE, message: 'File exceeds the 10 MB limit.' } },
      413,
    );
  }

  // ── 4. Duplicate check (name + size) ─────────────────────────────────────
  if (findByNameAndSize(file.name, file.size)) {
    return c.json<ApiError>(
      { success: false, error: { code: ErrorCode.DUPLICATE_DOCUMENT, message: `"${file.name}" has already been uploaded with the same content.` } },
      409,
    );
  }

  // ── 5. Read buffer ────────────────────────────────────────────────────────
  let buffer: Buffer;
  try {
    buffer = Buffer.from(await file.arrayBuffer());
  } catch {
    return c.json<ApiError>(
      { success: false, error: { code: ErrorCode.INTERNAL_ERROR, message: 'Failed to read the uploaded file.' } },
      500,
    );
  }

  // ── 6. Magic-bytes check ──────────────────────────────────────────────────
  if (!validateMagicBytes(buffer, mimeType)) {
    return c.json<ApiError>(
      { success: false, error: { code: ErrorCode.UNSUPPORTED_FILE_TYPE, message: 'File content does not match its declared type. Upload a valid PDF or plain-text file.' } },
      415,
    );
  }

  // ── 7. Text extraction ────────────────────────────────────────────────────
  let text = '';
  try {
    if (mimeType === 'application/pdf') {
      const parsed = await pdfParse(buffer);
      text = parsed.text ?? '';
    } else {
      text = buffer.toString('utf-8');
    }
  } catch (err) {
    console.error('[upload] extraction error', err);
    return c.json<ApiError>(
      { success: false, error: { code: ErrorCode.EXTRACTION_FAILED, message: 'Could not extract text from the uploaded file.' } },
      422,
    );
  }

  const trimmedText = text.trim();

  // ── 8. Minimum content check ──────────────────────────────────────────────
  if (trimmedText.length < MIN_TEXT_LENGTH) {
    return c.json<ApiError>(
      { success: false, error: { code: ErrorCode.EXTRACTION_FAILED, message: `Extracted text is too short (${trimmedText.length} chars). The document appears to be empty or unreadable.` } },
      422,
    );
  }

  // ── 9. Index document ─────────────────────────────────────────────────────
  let chunkCount: number;
  try {
    const documentId = uuidv4();
    chunkCount = await indexDocument(documentId, file.name, trimmedText, file.size);

    return c.json<ApiSuccess<UploadData>>(
      { success: true, data: { documentId, documentName: file.name, chunks: chunkCount } },
      201,
    );
  } catch (err) {
    console.error('[upload] indexing error', err);
    return c.json<ApiError>(
      { success: false, error: { code: ErrorCode.UPSTREAM_FAILURE, message: 'Failed to index the document. Please try again.' } },
      502,
    );
  }
});

export default upload;
