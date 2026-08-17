import axios from "axios";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
export const API = `${BACKEND_URL}/api`;

const http = axios.create({ baseURL: API });

// Employee
export const getEmployee = () => http.get("/employee").then((r) => r.data);
export const saveEmployee = (data) => http.post("/employee", data).then((r) => r.data);

// Threads
export const listThreads = () => http.get("/threads").then((r) => r.data);
export const createThread = (title = "New Conversation") =>
  http.post("/threads", { title }).then((r) => r.data);
export const renameThread = (id, title) =>
  http.patch(`/threads/${id}`, { title }).then((r) => r.data);
export const deleteThread = (id) => http.delete(`/threads/${id}`).then((r) => r.data);
export const getMessages = (id) =>
  http.get(`/threads/${id}/messages`).then((r) => r.data);

// Memories
export const listMemories = () => http.get("/memories").then((r) => r.data);
export const createMemory = (content, category = "General") =>
  http.post("/memories", { content, category }).then((r) => r.data);
export const updateMemory = (id, data) =>
  http.patch(`/memories/${id}`, data).then((r) => r.data);
export const deleteMemory = (id) => http.delete(`/memories/${id}`).then((r) => r.data);
export const extractMemory = (threadId) =>
  http.post(`/threads/${threadId}/extract-memory`).then((r) => r.data);

// Documents
export const listDocuments = (threadId) =>
  http.get(`/threads/${threadId}/documents`).then((r) => r.data);
export const uploadDocument = (threadId, file) => {
  const fd = new FormData();
  fd.append("file", file);
  return http
    .post(`/threads/${threadId}/documents`, fd, {
      headers: { "Content-Type": "multipart/form-data" },
    })
    .then((r) => r.data);
};
export const deleteDocument = (id) => http.delete(`/documents/${id}`).then((r) => r.data);

// Tasks
export const listTasks = (threadId) =>
  http.get("/tasks", { params: threadId ? { thread_id: threadId } : {} }).then((r) => r.data);
export const createTask = (data) => http.post("/tasks", data).then((r) => r.data);
export const updateTask = (id, data) => http.patch(`/tasks/${id}`, data).then((r) => r.data);
export const deleteTask = (id) => http.delete(`/tasks/${id}`).then((r) => r.data);

// Chat streaming (SSE via fetch)
export async function streamChat({ threadId, message, webSearch, onDelta, onTool, onDone, onError, signal }) {
  try {
    const res = await fetch(`${API}/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ thread_id: threadId, message, web_search: webSearch }),
      signal,
    });
    if (!res.ok || !res.body) {
      const txt = await res.text().catch(() => "");
      throw new Error(txt || `Request failed (${res.status})`);
    }
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const parts = buffer.split("\n\n");
      buffer = parts.pop() || "";
      for (const part of parts) {
        const line = part.trim();
        if (!line.startsWith("data:")) continue;
        const jsonStr = line.slice(5).trim();
        if (!jsonStr) continue;
        let evt;
        try {
          evt = JSON.parse(jsonStr);
        } catch {
          continue;
        }
        if (evt.type === "delta") onDelta?.(evt.content);
        else if (evt.type === "tool") onTool?.(evt.name);
        else if (evt.type === "done") onDone?.(evt);
        else if (evt.type === "error") onError?.(new Error(evt.error));
      }
    }
  } catch (e) {
    if (e.name === "AbortError") {
      onDone?.({ aborted: true });
    } else {
      onError?.(e);
    }
  }
}
