import { Hono } from 'hono';
import { listDocuments, removeDocument } from '../services/vectorStore.js';
import { ErrorCode } from '../types/index.js';
import type {
  ApiSuccess,
  ApiError,
  DocumentsData,
  DeleteData,
  PaginationMeta,
} from '../types/index.js';

const documents = new Hono();

documents.get('/', (c) => {
  const page  = Math.max(1, Number(c.req.query('page')  ?? 1));
  const limit = Math.min(50, Math.max(1, Number(c.req.query('limit') ?? 10)));

  const all        = listDocuments();
  const total      = all.length;
  const totalPages = Math.ceil(total / limit) || 1;
  const safePage   = Math.min(page, totalPages);
  const start      = (safePage - 1) * limit;
  const data       = all.slice(start, start + limit);

  const meta: PaginationMeta = { page: safePage, limit, total, totalPages };

  return c.json<ApiSuccess<DocumentsData, PaginationMeta>>({
    success: true,
    data: { documents: data },
    meta,
  });
});

documents.delete('/:id', (c) => {
  const id = c.req.param('id');

  if (!id?.trim()) {
    return c.json<ApiError>(
      { success: false, error: { code: ErrorCode.MISSING_FIELD, message: 'Document ID is required.' } },
      400,
    );
  }

  const removed = removeDocument(id);
  if (!removed) {
    return c.json<ApiError>(
      { success: false, error: { code: ErrorCode.DOCUMENT_NOT_FOUND, message: `Document "${id}" was not found.` } },
      404,
    );
  }

  return c.json<ApiSuccess<DeleteData>>({
    success: true,
    data: { message: 'Document deleted successfully.' },
  });
});

export default documents;
