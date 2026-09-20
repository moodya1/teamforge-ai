import axios from "axios";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
export const API = `${BACKEND_URL}/api`;

export const tokenStore = {
  get: () => localStorage.getItem("de_token"),
  set: (t) => localStorage.setItem("de_token", t),
  clear: () => localStorage.removeItem("de_token"),
};
export const workspaceStore = {
  get: () => localStorage.getItem("de_ws"),
  set: (id) => localStorage.setItem("de_ws", id),
  clear: () => localStorage.removeItem("de_ws"),
};

const http = axios.create({ baseURL: API });
http.interceptors.request.use((config) => {
  const token = tokenStore.get();
  const ws = workspaceStore.get();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  if (ws) config.headers["X-Workspace-Id"] = ws;
  return config;
});

// Auth
export const register = (data) => http.post("/auth/register", data).then((r) => r.data);
export const login = (data) => http.post("/auth/login", data).then((r) => r.data);
export const fetchMe = () => http.get("/auth/me").then((r) => r.data);

// Workspaces
export const listWorkspaces = () => http.get("/workspaces").then((r) => r.data);
export const createWorkspace = (name) => http.post("/workspaces", { name }).then((r) => r.data);
export const updateWorkspace = (id, data) => http.patch(`/workspaces/${id}`, data).then((r) => r.data);
export const inviteMember = (id, email) => http.post(`/workspaces/${id}/invite`, { email }).then((r) => r.data);
export const resetDemo = (id) => http.post(`/workspaces/${id}/reset-demo`).then((r) => r.data);
export const setWorkspaceKey = (workspaceId, provider, apiKey) =>
  http.put(`/workspaces/${workspaceId}/keys/${provider}`, { api_key: apiKey }).then((r) => r.data);
export const deleteWorkspaceKey = (workspaceId, provider) =>
  http.delete(`/workspaces/${workspaceId}/keys/${provider}`).then((r) => r.data);

// Employees
export const listEmployees = () => http.get("/employees").then((r) => r.data);
export const createEmployee = (data) => http.post("/employees", data).then((r) => r.data);
export const updateEmployee = (id, data) => http.patch(`/employees/${id}`, data).then((r) => r.data);
export const deleteEmployee = (id) => http.delete(`/employees/${id}`).then((r) => r.data);

// Threads
export const listThreads = (employeeId, isPublic) =>
  http.get("/threads", { params: { ...(employeeId ? { employee_id: employeeId } : {}), ...(isPublic ? { is_public: true } : {}) } }).then((r) => r.data);
export const createThread = (employeeId, title = "New Conversation") =>
  http.post("/threads", { employee_id: employeeId, title }).then((r) => r.data);
export const renameThread = (id, title) => http.patch(`/threads/${id}`, { title }).then((r) => r.data);
export const deleteThread = (id) => http.delete(`/threads/${id}`).then((r) => r.data);
export const getMessages = (id) => http.get(`/threads/${id}/messages`).then((r) => r.data);

// Memories
export const listMemories = () => http.get("/memories").then((r) => r.data);
export const createMemory = (content, category = "General") => http.post("/memories", { content, category }).then((r) => r.data);
export const updateMemory = (id, data) => http.patch(`/memories/${id}`, data).then((r) => r.data);
export const deleteMemory = (id) => http.delete(`/memories/${id}`).then((r) => r.data);
export const extractMemory = (threadId) => http.post(`/threads/${threadId}/extract-memory`).then((r) => r.data);

// Documents
export const listDocuments = (threadId) => http.get(`/threads/${threadId}/documents`).then((r) => r.data);
export const uploadDocument = (threadId, file) => {
  const fd = new FormData(); fd.append("file", file);
  return http.post(`/threads/${threadId}/documents`, fd, { headers: { "Content-Type": "multipart/form-data" } }).then((r) => r.data);
};
export const listLibraryDocuments = () => http.get("/library/documents").then((r) => r.data);
export const uploadLibraryDocument = (file) => {
  const fd = new FormData(); fd.append("file", file);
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

// Leads
export const listLeads = () => http.get("/leads").then((r) => r.data);

// Public front door
export const getPublicMeta = (slug) => axios.get(`${API}/public/${slug}`).then((r) => r.data);
export const submitPublicLead = (slug, data) => axios.post(`${API}/public/${slug}/lead`, data).then((r) => r.data);

// Chat streaming (authenticated)
export async function streamChat({ threadId, message, webSearch, responderEmployeeId, onDelta, onTool, onDone, onError, signal }) {
  return sse(`${API}/chat`, {
    thread_id: threadId, message, web_search: webSearch, responder_employee_id: responderEmployeeId || null,
  }, { auth: true }, { onDelta, onTool, onDone, onError, signal });
}

// Chat streaming (public front door)
export async function streamPublicChat({ slug, visitorId, message, onDelta, onTool, onDone, onError, signal }) {
  return sse(`${API}/public/${slug}/chat`, { visitor_id: visitorId, message }, { auth: false }, { onDelta, onTool, onDone, onError, signal });
}

async function sse(url, body, { auth }, { onDelta, onTool, onDone, onError, signal }) {
  try {
    const headers = { "Content-Type": "application/json" };
    if (auth) {
      const token = tokenStore.get(); const ws = workspaceStore.get();
      if (token) headers.Authorization = `Bearer ${token}`;
      if (ws) headers["X-Workspace-Id"] = ws;
    }
    const res = await fetch(url, { method: "POST", headers, body: JSON.stringify(body), signal });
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
        let evt; try { evt = JSON.parse(jsonStr); } catch { continue; }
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

export function formatApiError(err, fallback = "Something went wrong.") {
  const detail = err?.response?.data?.detail;
  if (detail == null) return err?.message || fallback;
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail)) return detail.map((e) => e?.msg || JSON.stringify(e)).join(" ");
  if (detail?.msg) return detail.msg;
  return String(detail);
}
