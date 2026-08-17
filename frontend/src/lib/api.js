import axios from "axios";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
export const API = `${BACKEND_URL}/api`;

const http = axios.create({ baseURL: API });

// Employees
export const listEmployees = () => http.get("/employees").then((r) => r.data);
export const createEmployee = (data) => http.post("/employees", data).then((r) => r.data);
export const updateEmployee = (id, data) => http.patch(`/employees/${id}`, data).then((r) => r.data);
export const deleteEmployee = (id) => http.delete(`/employees/${id}`).then((r) => r.data);

// Threads
export const listThreads = (employeeId) =>
  http.get("/threads", { params: employeeId ? { employee_id: employeeId } : {} }).then((r) => r.data);
export const createThread = (employeeId, title = "New Conversation") =>
  http.post("/threads", { employee_id: employeeId, title }).then((r) => r.data);
export const renameThread = (id, title) => http.patch(`/threads/${id}`, { title }).then((r) => r.data);
export const deleteThread = (id) => http.delete(`/threads/${id}`).then((r) => r.data);
export const getMessages = (id) => http.get(`/threads/${id}/messages`).then((r) => r.data);

// Memories
export const listMemories = () => http.get("/memories").then((r) => r.data);
export const createMemory = (content, category = "General") =>
  http.post("/memories", { content, category }).then((r) => r.data);
export const updateMemory = (id, data) => http.patch(`/memories/${id}`, data).then((r) => r.data);
export const deleteMemory = (id) => http.delete(`/memories/${id}`).then((r) => r.data);
export const extractMemory = (threadId) => http.post(`/threads/${threadId}/extract-memory`).then((r) => r.data);

// Documents (thread-scoped)
export const listDocuments = (threadId) => http.get(`/threads/${threadId}/documents`).then((r) => r.data);
export const uploadDocument = (threadId, file) => {
  const fd = new FormData();
  fd.append("file", file);
  return http.post(`/threads/${threadId}/documents`, fd, { headers: { "Content-Type": "multipart/form-data" } }).then((r) => r.data);
};
// Documents (shared library)
export const listLibraryDocuments = () => http.get("/library/documents").then((r) => r.data);
export const uploadLibraryDocument = (file) => {
  const fd = new FormData();
  fd.append("file", file);
  return http.post(`/library/documents`, fd, { headers: { "Content-Type": "multipart/form-data" } }).then((r) => r.data);
};
export const deleteDocument = (id) => http.delete(`/documents/${id}`).then((r) => r.data);

// Tasks
export const listTasks = (employeeId, threadId) =>
  http.get("/tasks", { params: { ...(employeeId ? { employee_id: employeeId } : {}), ...(threadId ? { thread_id: threadId } : {}) } }).then((r) => r.data);
export const createTask = (data) => http.post("/tasks", data).then((r) => r.data);
export const updateTask = (id, data) => http.patch(`/tasks/${id}`, data).then((r) => r.data);
export const deleteTask = (id) => http.delete(`/tasks/${id}`).then((r) => r.data);

// Briefings
export const listBriefings = (employeeId) => http.get(`/employees/${employeeId}/briefings`).then((r) => r.data);
export const runBriefing = (employeeId) => http.post(`/employees/${employeeId}/briefings/run`).then((r) => r.data);
export const markBriefingRead = (id) => http.patch(`/briefings/${id}/read`).then((r) => r.data);
export const deleteBriefing = (id) => http.delete(`/briefings/${id}`).then((r) => r.data);

// Chat streaming (SSE via fetch)
export async function streamChat({ threadId, message, webSearch, responderEmployeeId, onDelta, onTool, onDone, onError, signal }) {
  try {
    const res = await fetch(`${API}/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ thread_id: threadId, message, web_search: webSearch, responder_employee_id: responderEmployeeId || null }),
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
        try { evt = JSON.parse(jsonStr); } catch { continue; }
        if (evt.type === "delta") onDelta?.(evt.content);
        else if (evt.type === "tool") onTool?.(evt.name);
        else if (evt.type === "done") onDone?.(evt);
        else if (evt.type === "error") onError?.(new Error(evt.error));
      }
    }
  } catch (e) {
    if (e.name === "AbortError") onDone?.({ aborted: true });
    else onError?.(e);
  }
}
