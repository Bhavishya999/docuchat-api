import { serve } from '@hono/node-server';
import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { logger } from 'hono/logger';
import 'dotenv/config';
import upload from './routes/upload.js';
import chat from './routes/chat.js';
import documents from './routes/documents.js';
import { rateLimiter } from './middleware/rateLimiter.js';
import { ErrorCode } from './types/index.js';

const app = new Hono();

app.use('*', logger());
app.use('*', cors({
  origin: process.env.FRONTEND_URL ?? '*',
  allowMethods: ['GET', 'POST', 'DELETE', 'OPTIONS'],
  allowHeaders: ['Content-Type', 'Authorization'],
}));

app.get('/health', (c) => c.json({ success: true, data: { status: 'ok' } }));

// Per-route rate limits applied before the route handlers
app.use('/api/v1/upload/*',    rateLimiter(10, 60_000));  // 10 uploads  / min
app.use('/api/v1/chat/*',      rateLimiter(30, 60_000));  // 30 questions / min
app.use('/api/v1/documents/*', rateLimiter(60, 60_000));  // 60 reads     / min

// Versioned API routes
app.route('/api/v1/upload',    upload);
app.route('/api/v1/chat',      chat);
app.route('/api/v1/documents', documents);

app.notFound((c) =>
  c.json(
    { success: false, error: { code: ErrorCode.INVALID_REQUEST, message: `Route ${c.req.method} ${c.req.path} not found.` } },
    404,
  ),
);

app.onError((err, c) => {
  console.error('[server]', err);
  return c.json(
    { success: false, error: { code: ErrorCode.INTERNAL_ERROR, message: 'An unexpected server error occurred.' } },
    500,
  );
});

const port = Number(process.env.PORT) || 5000;
serve({ fetch: app.fetch, port }, () => {
  console.log(`DocuChat backend running on http://localhost:${port}`);
});
