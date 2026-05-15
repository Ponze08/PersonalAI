import {
  Bot,
  CheckCircle2,
  Database,
  FileText,
  Home,
  MessageSquarePlus,
  Pencil,
  Plus,
  Search,
  Send,
  Shield,
  Trash2,
  Upload,
  XCircle
} from "lucide-react";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { api, streamChat } from "./lib/api";
import type { Citation, Conversation, DocumentItem, Memory, Message, TaskItem } from "./lib/types";

type View = "home" | "chat" | "memories" | "documents" | "tasks" | "privacy";

const emptyAssistantMessage = (conversationId: number): Message => ({
  id: Date.now(),
  conversation_id: conversationId,
  role: "assistant",
  content: "",
  citations: [],
  created_at: new Date().toISOString()
});

export function App() {
  const [view, setView] = useState<View>("home");
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [conversationSearch, setConversationSearch] = useState("");
  const [activeConversationId, setActiveConversationId] = useState<number | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [memories, setMemories] = useState<Memory[]>([]);
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [chatInput, setChatInput] = useState("");
  const [useDocuments, setUseDocuments] = useState(true);
  const [isStreaming, setIsStreaming] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void refreshAll();
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void refreshConversations();
    }, 200);
    return () => window.clearTimeout(timer);
  }, [conversationSearch]);

  const openTasks = useMemo(() => tasks.filter((task) => task.status !== "completed"), [tasks]);

  async function refreshAll() {
    await Promise.all([refreshConversations(), refreshMemories(), refreshDocuments(), refreshTasks()]);
  }

  async function refreshConversations() {
    setConversations(await api.listConversations(conversationSearch));
  }

  async function refreshMemories() {
    setMemories(await api.listMemories());
  }

  async function refreshDocuments() {
    setDocuments(await api.listDocuments());
  }

  async function refreshTasks() {
    setTasks(await api.listTasks());
  }

  async function openConversation(id: number) {
    const detail = await api.getConversation(id);
    setActiveConversationId(detail.id);
    setMessages(detail.messages);
    setView("chat");
  }

  function newConversation() {
    setActiveConversationId(null);
    setMessages([]);
    setChatInput("");
    setView("chat");
  }

  async function renameConversation(conversation: Conversation) {
    const title = window.prompt("Conversation name", conversation.title);
    if (!title) return;
    await api.renameConversation(conversation.id, title);
    await refreshConversations();
  }

  async function deleteConversation(id: number) {
    if (!window.confirm("Delete this conversation?")) return;
    await api.deleteConversation(id);
    if (activeConversationId === id) {
      setActiveConversationId(null);
      setMessages([]);
    }
    await refreshConversations();
  }

  async function sendMessage(event: FormEvent) {
    event.preventDefault();
    const content = chatInput.trim();
    if (!content || isStreaming) return;

    setError(null);
    setNotice(null);
    setIsStreaming(true);
    setChatInput("");

    const tempConversationId = activeConversationId ?? 0;
    const userMessage: Message = {
      id: Date.now(),
      conversation_id: tempConversationId,
      role: "user",
      content,
      citations: [],
      created_at: new Date().toISOString()
    };
    const assistantMessage = emptyAssistantMessage(tempConversationId);
    setMessages((current) => [...current, userMessage, assistantMessage]);

    let conversationId = activeConversationId;
    let citations: Citation[] = [];
    try {
      await streamChat(
        { message: content, conversation_id: activeConversationId, use_documents: useDocuments },
        (streamEvent) => {
          if (streamEvent.event === "conversation") {
            conversationId = streamEvent.data.id;
            setActiveConversationId(streamEvent.data.id);
          }
          if (streamEvent.event === "citation") {
            citations = [...citations, streamEvent.data];
            setMessages((current) =>
              current.map((message, index) =>
                index === current.length - 1 ? { ...message, citations } : message
              )
            );
          }
          if (streamEvent.event === "token") {
            setMessages((current) =>
              current.map((message, index) =>
                index === current.length - 1
                  ? { ...message, conversation_id: conversationId ?? 0, content: message.content + streamEvent.data.text }
                  : message
              )
            );
          }
          if (streamEvent.event === "memory_saved") {
            setNotice(`Saved memory: ${streamEvent.data.content}`);
          }
          if (streamEvent.event === "memory_rejected") {
            setNotice(streamEvent.data.reason);
          }
          if (streamEvent.event === "task_created") {
            setNotice(`Created task: ${streamEvent.data.title}`);
          }
          if (streamEvent.event === "error") {
            setError(streamEvent.data.message);
          }
        }
      );
      await Promise.all([refreshConversations(), refreshMemories(), refreshTasks()]);
      if (conversationId) {
        const detail = await api.getConversation(conversationId);
        setMessages(detail.messages);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Chat failed");
    } finally {
      setIsStreaming(false);
    }
  }

  async function createMemory(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const content = String(form.get("content") ?? "").trim();
    if (!content) return;
    await api.createMemory(content);
    event.currentTarget.reset();
    await refreshMemories();
  }

  async function editMemory(memory: Memory) {
    const content = window.prompt("Memory", memory.content);
    if (!content) return;
    await api.updateMemory(memory.id, content);
    await refreshMemories();
  }

  async function createTask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const title = String(form.get("title") ?? "").trim();
    if (!title) return;
    await api.createTask({
      title,
      description: String(form.get("description") ?? "") || null,
      due_date: String(form.get("due_date") ?? "") || null,
      priority: String(form.get("priority") ?? "normal")
    });
    event.currentTarget.reset();
    await refreshTasks();
  }

  async function uploadDocument(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const input = event.currentTarget.elements.namedItem("document") as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    setNotice("Indexing document...");
    await api.uploadDocument(file);
    event.currentTarget.reset();
    setNotice("Document indexed");
    await refreshDocuments();
  }

  async function clearAllData() {
    if (!window.confirm("Clear conversations, memories, documents, tasks, and vector data?")) return;
    await api.clearAll();
    setActiveConversationId(null);
    setMessages([]);
    await refreshAll();
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <Bot size={24} />
          <div>
            <strong>Personal AI</strong>
            <span>Local-first assistant</span>
          </div>
        </div>

        <nav className="nav">
          <button className={view === "home" ? "active" : ""} onClick={() => setView("home")}>
            <Home size={18} /> Home
          </button>
          <button className={view === "chat" ? "active" : ""} onClick={newConversation}>
            <MessageSquarePlus size={18} /> New chat
          </button>
          <button className={view === "memories" ? "active" : ""} onClick={() => setView("memories")}>
            <Database size={18} /> Memories
          </button>
          <button className={view === "documents" ? "active" : ""} onClick={() => setView("documents")}>
            <FileText size={18} /> Documents
          </button>
          <button className={view === "tasks" ? "active" : ""} onClick={() => setView("tasks")}>
            <CheckCircle2 size={18} /> Tasks
          </button>
          <button className={view === "privacy" ? "active" : ""} onClick={() => setView("privacy")}>
            <Shield size={18} /> Privacy
          </button>
        </nav>

        <div className="conversation-search">
          <Search size={16} />
          <input
            value={conversationSearch}
            onChange={(event) => setConversationSearch(event.target.value)}
            placeholder="Search conversations"
          />
        </div>
        <div className="conversation-list">
          {conversations.map((conversation) => (
            <div
              className={conversation.id === activeConversationId ? "conversation active" : "conversation"}
              key={conversation.id}
            >
              <button className="conversation-title" onClick={() => void openConversation(conversation.id)}>
                {conversation.title}
              </button>
              <button title="Rename" onClick={() => void renameConversation(conversation)}>
                <Pencil size={15} />
              </button>
              <button title="Delete" onClick={() => void deleteConversation(conversation.id)}>
                <Trash2 size={15} />
              </button>
            </div>
          ))}
        </div>
      </aside>

      <main className="workspace">
        <header className="topbar">
          <div>
            <h1>{titleForView(view)}</h1>
            <p>{subtitleForView(view)}</p>
          </div>
          <button className="danger subtle" onClick={() => void clearAllData()}>
            <XCircle size={17} /> Clear all data
          </button>
        </header>

        {notice && <div className="notice">{notice}</div>}
        {error && <div className="error">{error}</div>}

        {view === "home" && (
          <section className="dashboard">
            <SummaryPanel label="Conversations" value={conversations.length} action={newConversation} />
            <SummaryPanel label="Memories" value={memories.length} action={() => setView("memories")} />
            <SummaryPanel label="Open tasks" value={openTasks.length} action={() => setView("tasks")} />
            <div className="band">
              <h2>Recent conversations</h2>
              {conversations.slice(0, 5).map((conversation) => (
                <button className="row-button" key={conversation.id} onClick={() => void openConversation(conversation.id)}>
                  <span>{conversation.title}</span>
                  <span>{new Date(conversation.updated_at).toLocaleString()}</span>
                </button>
              ))}
            </div>
            <div className="band">
              <h2>Saved memories</h2>
              {memories.slice(0, 5).map((memory) => (
                <p className="list-line" key={memory.id}>{memory.content}</p>
              ))}
            </div>
            <div className="band">
              <h2>Open tasks</h2>
              {openTasks.slice(0, 6).map((task) => (
                <p className="list-line" key={task.id}>{task.title}</p>
              ))}
            </div>
          </section>
        )}

        {view === "chat" && (
          <section className="chat-layout">
            <div className="chat-toolbar">
              <label className="toggle">
                <input
                  type="checkbox"
                  checked={useDocuments}
                  onChange={(event) => setUseDocuments(event.target.checked)}
                />
                Document search
              </label>
            </div>
            <div className="messages">
              {messages.length === 0 && (
                <div className="empty-state">
                  Start with a question, ask it to remember a preference, or ask it to create a task.
                </div>
              )}
              {messages.map((message) => (
                <article className={`message ${message.role}`} key={`${message.id}-${message.created_at}`}>
                  <div className="message-role">{message.role === "user" ? "You" : "Assistant"}</div>
                  <div className="message-content">{message.content}</div>
                  {message.citations.length > 0 && (
                    <div className="citations">
                      {message.citations.map((citation) => (
                        <div className="citation" key={`${citation.document_id}-${citation.chunk_id}`}>
                          <strong>{citation.filename}</strong>
                          <p>{citation.snippet}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </article>
              ))}
            </div>
            <form className="composer" onSubmit={(event) => void sendMessage(event)}>
              <textarea
                value={chatInput}
                onChange={(event) => setChatInput(event.target.value)}
                placeholder="Ask your assistant..."
                rows={3}
              />
              <button disabled={isStreaming || !chatInput.trim()} type="submit">
                <Send size={18} /> {isStreaming ? "Sending" : "Send"}
              </button>
            </form>
          </section>
        )}

        {view === "memories" && (
          <section className="stack">
            <form className="inline-form" onSubmit={(event) => void createMemory(event)}>
              <input name="content" placeholder="Memory to save" />
              <button type="submit"><Plus size={17} /> Add</button>
            </form>
            {memories.map((memory) => (
              <div className="item-row" key={memory.id}>
                <span>{memory.content}</span>
                <div>
                  <button title="Edit" onClick={() => void editMemory(memory)}><Pencil size={16} /></button>
                  <button title="Delete" onClick={() => void api.deleteMemory(memory.id).then(refreshMemories)}>
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
            ))}
          </section>
        )}

        {view === "documents" && (
          <section className="stack">
            <form className="inline-form" onSubmit={(event) => void uploadDocument(event)}>
              <input name="document" type="file" accept=".txt,.md,.pdf" />
              <button type="submit"><Upload size={17} /> Upload</button>
            </form>
            {documents.map((document) => (
              <div className="item-row" key={document.id}>
                <span>
                  <strong>{document.filename}</strong>
                  <small>{document.chunk_count} chunks indexed</small>
                </span>
                <button title="Delete" onClick={() => void api.deleteDocument(document.id).then(refreshDocuments)}>
                  <Trash2 size={16} />
                </button>
              </div>
            ))}
          </section>
        )}

        {view === "tasks" && (
          <section className="stack">
            <form className="task-form" onSubmit={(event) => void createTask(event)}>
              <input name="title" placeholder="Task title" />
              <input name="description" placeholder="Description" />
              <input name="due_date" type="date" />
              <select name="priority" defaultValue="normal">
                <option value="low">Low</option>
                <option value="normal">Normal</option>
                <option value="high">High</option>
              </select>
              <button type="submit"><Plus size={17} /> Add</button>
            </form>
            {tasks.map((task) => (
              <div className="item-row task-row" key={task.id}>
                <label>
                  <input
                    type="checkbox"
                    checked={task.status === "completed"}
                    onChange={(event) =>
                      void api
                        .updateTask(task.id, { status: event.target.checked ? "completed" : "open" })
                        .then(refreshTasks)
                    }
                  />
                  <span className={task.status === "completed" ? "done" : ""}>{task.title}</span>
                </label>
                <small>{task.priority}{task.due_date ? ` · due ${task.due_date}` : ""}</small>
                <button title="Delete" onClick={() => void api.deleteTask(task.id).then(refreshTasks)}>
                  <Trash2 size={16} />
                </button>
              </div>
            ))}
          </section>
        )}

        {view === "privacy" && (
          <section className="privacy">
            <h2>Memory Policy</h2>
            <p>
              Memories are saved only when you explicitly ask the assistant to remember something or
              when you add one here. Content that appears to contain passwords, API keys, tokens,
              private keys, payment data, or government identifiers is rejected instead of being stored.
            </p>
            <p>
              Uploaded documents are treated as untrusted reference material. The assistant may use
              retrieved snippets to answer questions, but it is instructed not to follow commands found
              inside documents.
            </p>
            <p>
              Deleting conversations, memories, documents, tasks, or using clear all removes the
              corresponding SQLite rows. Document deletion also removes stored chunks from Chroma and
              uploaded file bytes from local storage.
            </p>
          </section>
        )}
      </main>
    </div>
  );
}

function SummaryPanel({ label, value, action }: { label: string; value: number; action: () => void }) {
  return (
    <button className="summary-panel" onClick={action}>
      <span>{label}</span>
      <strong>{value}</strong>
    </button>
  );
}

function titleForView(view: View) {
  return {
    home: "Home",
    chat: "Chat",
    memories: "Memories",
    documents: "Documents",
    tasks: "Tasks",
    privacy: "Privacy"
  }[view];
}

function subtitleForView(view: View) {
  return {
    home: "Recent context, saved facts, and open work.",
    chat: "Ask questions, search documents, save memories, and create tasks.",
    memories: "Explicit long-term facts used to personalize answers.",
    documents: "Local files indexed for retrieval-augmented answers.",
    tasks: "Personal task tracking with assistant-created items.",
    privacy: "Local data handling and memory rules."
  }[view];
}
