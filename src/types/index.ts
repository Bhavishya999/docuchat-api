export interface Chunk {
  id: string;
  documentId: string;
  documentName: string;
  content: string;
}

export interface Document {
  id: string;
  name: string;
  size: number;
  createdAt: string;
  chunks: number;
  status: 'COMPLETED';
}

export interface ChatSource {
  documentName: string;
  excerpt: string;
}

export interface ConversationMessage {
  role: 'user' | 'assistant';
  content: string;
}

// ─── Standardised API response shapes ────────────────────────────────────────

export type ApiSuccess<T, M = Record<string, unknown>> = {
  success: true;
  data: T;
  meta?: M;
};

export type ApiError = {
  success: false;
  error: { code: string; message: string };
};

// ─── Typed response payloads ──────────────────────────────────────────────────

export type UploadData = {
  documentId: string;
  documentName: string;
  chunks: number;
};

export type ChatData = {
  answer: string;
  sources: ChatSource[];
};

export type DocumentsData = {
  documents: Document[];
};

export type PaginationMeta = {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
};

export type DeleteData = {
  message: string;
};

// ─── Error codes ──────────────────────────────────────────────────────────────

export const ErrorCode = {
  MISSING_FIELD:        'MISSING_FIELD',
  INVALID_REQUEST:      'INVALID_REQUEST',
  DUPLICATE_DOCUMENT:   'DUPLICATE_DOCUMENT',
  FILE_TOO_LARGE:       'FILE_TOO_LARGE',
  UNSUPPORTED_FILE_TYPE:'UNSUPPORTED_FILE_TYPE',
  EXTRACTION_FAILED:    'EXTRACTION_FAILED',
  DOCUMENT_NOT_FOUND:   'DOCUMENT_NOT_FOUND',
  NO_DOCUMENTS:         'NO_DOCUMENTS',
  UPSTREAM_FAILURE:     'UPSTREAM_FAILURE',
  RATE_LIMITED:         'RATE_LIMITED',
  INTERNAL_ERROR:       'INTERNAL_ERROR',
} as const;
