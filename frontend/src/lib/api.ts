import type {
  Conversation,
  ConversationDetail,
  DocumentItem,
  Memory,
  StreamEvent,
  TaskItem
} from "./types";

const API_URL = import.meta.env.VITE_API_URL ?? "http://localhost:8000/api";

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const response = await fetch(`${API_URL}${path}`, {
    headers: {
      "Content-Type": "application/json",
      ...(options?.headers ?? {})
    },
    ...options
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ detail: response.statusText }));
    throw new Error(error.detail ?? "Request failed");
  }

  if (response.status === 204) {
    return undefined as T;
  }
  return response.json() as Promise<T>;
}

export const api = {
  listConversations: (search = "") =>
    request<Conversation[]>(`/conversations${search ? `?search=${encodeURIComponent(search)}` : ""}`),
  createConversation: (title = "New conversation") =>
    request<Conversation>("/conversations", { method: "POST", body: JSON.stringify({ title }) }),
  getConversation: (id: number) => request<ConversationDetail>(`/conversations/${id}`),
  renameConversation: (id: number, title: string) =>
    request<Conversation>(`/conversations/${id}`, {
      method: "PATCH",
      body: JSON.stringify({ title })
    }),
  deleteConversation: (id: number) => request<void>(`/conversations/${id}`, { method: "DELETE" }),

  listMemories: () => request<Memory[]>("/memories"),
  createMemory: (content: string) =>
    request<Memory>("/memories", { method: "POST", body: JSON.stringify({ content }) }),
  updateMemory: (id: number, content: string) =>
    request<Memory>(`/memories/${id}`, { method: "PATCH", body: JSON.stringify({ content }) }),
  deleteMemory: (id: number) => request<void>(`/memories/${id}`, { method: "DELETE" }),

  listDocuments: () => request<DocumentItem[]>("/documents"),
  uploadDocument: async (file: File) => {
    const form = new FormData();
    form.append("file", file);
    const response = await fetch(`${API_URL}/documents`, { method: "POST", body: form });
    if (!response.ok) {
      const error = await response.json().catch(() => ({ detail: response.statusText }));
      throw new Error(error.detail ?? "Upload failed");
    }
    return response.json() as Promise<DocumentItem>;
  },
  deleteDocument: (id: number) => request<void>(`/documents/${id}`, { method: "DELETE" }),

  listTasks: (status?: string) =>
    request<TaskItem[]>(`/tasks${status ? `?status=${encodeURIComponent(status)}` : ""}`),
  createTask: (payload: Partial<TaskItem> & { title: string }) =>
    request<TaskItem>("/tasks", { method: "POST", body: JSON.stringify(payload) }),
  updateTask: (id: number, payload: Partial<TaskItem>) =>
    request<TaskItem>(`/tasks/${id}`, { method: "PATCH", body: JSON.stringify(payload) }),
  deleteTask: (id: number) => request<void>(`/tasks/${id}`, { method: "DELETE" }),

  clearAll: () => request<{ status: string }>("/admin/clear-all", { method: "DELETE" })
};

export async function streamChat(
  payload: { message: string; conversation_id: number | null; use_documents: boolean },
  onEvent: (event: StreamEvent) => void
): Promise<void> {
  const response = await fetch(`${API_URL}/chat/stream`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });
  if (!response.ok || !response.body) {
    throw new Error("Could not start chat stream");
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const parts = buffer.split("\n\n");
    buffer = parts.pop() ?? "";
    for (const part of parts) {
      const eventLine = part.split("\n").find((line) => line.startsWith("event: "));
      const dataLine = part.split("\n").find((line) => line.startsWith("data: "));
      if (!eventLine || !dataLine) continue;
      onEvent({
        event: eventLine.replace("event: ", "") as StreamEvent["event"],
        data: JSON.parse(dataLine.replace("data: ", ""))
      } as StreamEvent);
    }
  }
}
