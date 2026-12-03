import { Hono } from 'hono';
import { retrieveContext } from '../services/ragPipeline.js';
import { generateAnswer } from '../services/aiService.js';
import { listDocuments } from '../services/vectorStore.js';
import { ErrorCode } from '../types/index.js';
import type {
  ApiSuccess,
  ApiError,
  ChatData,
  ConversationMessage,
} from '../types/index.js';

const chat = new Hono();

const MIN_QUESTION_LENGTH = 3;
const MAX_QUESTION_LENGTH = 1000;
const MAX_HISTORY_MESSAGES = 40; // 20 exchanges from the client — capped server-side too

chat.post('/', async (c) => {
  let body: { question?: unknown; history?: unknown };
  try {
    body = await c.req.json();
  } catch {
    return c.json<ApiError>(
      { success: false, error: { code: ErrorCode.INVALID_REQUEST, message: 'Request body must be valid JSON with a "question" field.' } },
      400,
    );
  }

  // ── Validate question ─────────────────────────────────────────────────────
  const question = typeof body.question === 'string' ? body.question.trim() : null;

  if (!question) {
    return c.json<ApiError>(
      { success: false, error: { code: ErrorCode.MISSING_FIELD, message: '"question" is required and must be a non-empty string.' } },
      400,
    );
  }
  if (question.length < MIN_QUESTION_LENGTH) {
    return c.json<ApiError>(
      { success: false, error: { code: ErrorCode.INVALID_REQUEST, message: `Question must be at least ${MIN_QUESTION_LENGTH} characters.` } },
      400,
    );
  }
  if (question.length > MAX_QUESTION_LENGTH) {
    return c.json<ApiError>(
      { success: false, error: { code: ErrorCode.INVALID_REQUEST, message: `Question must be under ${MAX_QUESTION_LENGTH} characters.` } },
      400,
    );
  }

  // ── Validate and sanitise conversation history ────────────────────────────
  const rawHistory = Array.isArray(body.history) ? body.history : [];
  const history: ConversationMessage[] = rawHistory
    .filter(
      (m): m is { role: 'user' | 'assistant'; content: string } =>
        m !== null &&
        typeof m === 'object' &&
        (m.role === 'user' || m.role === 'assistant') &&
        typeof m.content === 'string' &&
        m.content.trim().length > 0,
    )
    .slice(-MAX_HISTORY_MESSAGES)
    .map(m => ({ role: m.role, content: m.content.trim() }));

  // ── Documents must exist ──────────────────────────────────────────────────
  if (listDocuments().length === 0) {
    return c.json<ApiError>(
      { success: false, error: { code: ErrorCode.NO_DOCUMENTS, message: 'No documents uploaded yet. Upload a document before asking questions.' } },
      400,
    );
  }

  // ── Retrieve context ──────────────────────────────────────────────────────
  let contextText: string;
  let sources: ChatData['sources'];
  try {
    ({ contextText, sources } = retrieveContext(question));
  } catch (err) {
    console.error('[chat] retrieval error', err);
    return c.json<ApiError>(
      { success: false, error: { code: ErrorCode.UPSTREAM_FAILURE, message: 'Failed to retrieve relevant context from documents.' } },
      502,
    );
  }

  // ── Generate answer ───────────────────────────────────────────────────────
  let answer: string;
  try {
    answer = await generateAnswer(question, contextText, history);
  } catch (err) {
    console.error('[chat] generation error', err);
    return c.json<ApiError>(
      { success: false, error: { code: ErrorCode.UPSTREAM_FAILURE, message: 'Failed to generate an answer. Check the GROQ_API_KEY environment variable.' } },
      502,
    );
  }

  return c.json<ApiSuccess<ChatData>>({ success: true, data: { answer, sources } });
});

export default chat;
