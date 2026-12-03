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

export interface ChatResponse {
  answer: string;
  sources: ChatSource[];
}

export interface UploadResponse {
  documentId: string;
  documentName: string;
  chunks: number;
}

export interface ErrorResponse {
  error: string;
}
