# DocuChat — Backend

A production-ready RAG (Retrieval-Augmented Generation) backend for uploading documents and asking questions about them, grounded entirely in the uploaded content.

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Runtime | Node.js 20+ |
| Framework | [Hono.js](https://hono.dev) — lightweight, edge-ready |
| Language | TypeScript (strict ESM) |
| LLM | [Groq](https://groq.com) — `llama-3.3-70b-versatile` |
| Search | BM25 in-memory keyword search |
| File Parsing | `pdf-parse` (PDF), native (plain text) |
| Env | `dotenv` |

## Features

- Upload PDF and plain-text documents (up to 10 MB)
- Automatic text chunking with 80-char overlap
- BM25 search to retrieve the most relevant passages
- RAG pipeline: retrieve top-k chunks → build context → generate grounded answer
- Document model carries `name`, `size`, `createdAt`, `chunks`, `status`
- Paginated document list and per-document delete
- Duplicate upload rejection (same name + size → 409)
- CORS-enabled for SPA frontend
- Structured error handling across all endpoints

## Project Structure

```
src/
├── index.ts              # Hono app entry — cors, logger, routes
├── routes/
│   ├── upload.ts         # POST /upload — validate, extract, chunk, index
│   ├── chat.ts           # POST /chat — retrieve context, generate answer
│   └── documents.ts      # GET /documents — paginated list; DELETE /documents/:id
├── services/
│   ├── aiService.ts      # Groq LLM completion
│   ├── vectorStore.ts    # In-memory BM25 store + document registry
│   └── ragPipeline.ts    # Chunk text, index, retrieve context
└── types/
    └── index.ts          # Shared TypeScript types
```

## Getting Started

### Prerequisites

- Node.js 20+
- A [Groq API key](https://console.groq.com) (free tier available)

### Installation

```bash
git clone https://github.com/Bhavishya999/docuchat-backend.git
cd docuchat-backend
npm install
```

### Environment Variables

```env
GROQ_API_KEY=your_groq_api_key_here
PORT=5000
FRONTEND_URL=http://localhost:5173
```

### Development

```bash
npm run dev
```

### Production Build

```bash
npm run build
npm start
```

## API Reference

### `POST /upload`

Upload a PDF or text file and index it.

**Request:** `multipart/form-data` — field `file`

**Response `201`:**
```json
{
  "documentId": "uuid",
  "documentName": "report.pdf",
  "chunks": 14
}
```

**Error codes:** `400` missing file · `409` duplicate · `413` too large · `415` unsupported type · `422` extraction failed · `500` processing error

---

### `POST /chat`

Ask a question grounded in uploaded documents.

**Request:**
```json
{ "question": "What are the key findings?" }
```

**Response `200`:**
```json
{
  "answer": "According to report.pdf, the key findings are…",
  "sources": [
    { "documentName": "report.pdf", "excerpt": "The key findings include…" }
  ]
}
```

**Error codes:** `400` missing/invalid question · `400` no documents uploaded · `502` LLM failure

---

### `GET /documents?page=1&limit=10`

List indexed documents with pagination.

**Response `200`:**
```json
{
  "documents": [
    {
      "id": "uuid",
      "name": "report.pdf",
      "size": 204800,
      "createdAt": "2026-12-03T10:00:00.000Z",
      "chunks": 14,
      "status": "COMPLETED"
    }
  ],
  "pagination": { "page": 1, "limit": 10, "total": 1, "totalPages": 1 }
}
```

---

### `DELETE /documents/:id`

Remove a document and all its indexed chunks.

**Response `200`:**
```json
{ "message": "Document removed successfully" }
```

**Error codes:** `400` missing ID · `404` not found

## Deployment (Render)

1. Push to GitHub
2. Create a **Web Service** on [Render](https://render.com)
3. **Build Command:** `npm install && npm run build`
4. **Start Command:** `npm start`
5. Add `GROQ_API_KEY` and `FRONTEND_URL` as environment variables

## License

MIT
