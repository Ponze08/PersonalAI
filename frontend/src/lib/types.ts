export type Conversation = {
  id: number;
  title: string;
  created_at: string;
  updated_at: string;
};

export type Citation = {
  document_id: number;
  chunk_id: number;
  filename: string;
  snippet: string;
};

export type Message = {
  id: number;
  conversation_id: number;
  role: "user" | "assistant" | "system";
  content: string;
  citations: Citation[];
  created_at: string;
};

export type ConversationDetail = Conversation & {
  messages: Message[];
};

export type Memory = {
  id: number;
  content: string;
  sensitive: boolean;
  created_at: string;
  updated_at: string;
};

export type DocumentItem = {
  id: number;
  filename: string;
  content_type: string | null;
  status: string;
  error: string | null;
  created_at: string;
  chunk_count: number;
};

export type TaskItem = {
  id: number;
  title: string;
  description: string | null;
  status: string;
  due_date: string | null;
  priority: string;
  created_at: string;
  updated_at: string;
  completed_at: string | null;
};

export type StreamEvent =
  | { event: "conversation"; data: { id: number; title: string } }
  | { event: "token"; data: { text: string } }
  | { event: "citation"; data: Citation }
  | { event: "memory_saved"; data: { id: number; content: string } }
  | { event: "memory_rejected"; data: { reason: string } }
  | {
      event: "task_created";
      data: { id: number; title: string; due_date: string | null; priority: string };
    }
  | { event: "done"; data: { message: string } }
  | { event: "error"; data: { message: string } };
