# plan.md — Digital Employee (MVP)

## STATUS
- Phase 1 (Core POC): ✅ COMPLETE — all 5 core tests pass (persona, streaming, memory persistence, doc extraction+QA, web_search).
- Phase 2 (V1 App): ✅ COMPLETE — backend (employee/threads/messages SSE/memories/documents/tasks) + full React workspace. Testing: Backend 100% (23/23), Frontend 95% (no critical/UI/integration bugs).

## STATUS
- Phase 1 (Core POC): ✅ COMPLETE
- Phase 2 (V1 App): ✅ COMPLETE — Backend 100%, Frontend 95%.
- Phase 3-6 (Team + Scheduled Briefings + Doc Library + Voice): ✅ COMPLETE — Backend 100% (22/22), Frontend 95%, zero bugs. Library-doc grounding verified.

## STATUS
- Phase 1-2 (Core POC + V1 App): ✅ COMPLETE
- Phase 3-6 (Team + Briefings + Doc Library + Voice): ✅ COMPLETE
- Phase 7 (Handoff + Briefing Delivery + Voice Personas + Task-from-Chat): ✅ COMPLETE — Backend 100% (29/29), Frontend 100%, zero bugs.

## 1. Objectives
- Deliver a configurable “Digital Employee” (persona + workspace) that can: chat with streaming, remember across sessions, use uploaded documents as context, perform real-time web research, and manage tasks across multiple project threads.
- Prove the core, failure-prone flow in isolation (LLM streaming + Anthropic web_search + persistence + doc extraction) before building the full app.

## 2. Implementation Steps

### Phase 1 — Core POC (isolation; do not proceed until stable)
**Goal:** Verify the end-to-end core loop works with real calls and persisted data.

User stories:
1. As a user, I can define an employee persona and see it consistently shape responses.
2. As a user, I can send a message and see the response stream token-by-token.
3. As a user, I can restart the script and the employee still remembers prior context.
4. As a user, I can upload a document and ask questions answered from its contents.
5. As a user, I can ask a time-sensitive question and the employee uses web search.

Steps:
1. Add backend env: `EMERGENT_LLM_KEY` (universal key) and load via dotenv.
2. Create `test_core.py` that:
   - Creates a thread/session id.
   - Loads prior messages + “memory notes” from MongoDB.
   - Builds `LlmChat(...).with_model("anthropic","claude-sonnet-4-6").with_tools([{web_search...}])`.
   - Streams a reply via `stream_message()` and prints tokens.
   - Persists the assistant reply + user message to MongoDB.
3. Add document extraction helpers (server-side, provider-agnostic):
   - PDF: `pypdf` text extraction
   - DOCX: `python-docx`
   - TXT: plain read
   - Inject extracted text into the user turn as a bounded context block.
4. Validate web_search: run a query that requires recent info and confirm cited/grounded output.
5. Iterate until: streaming works, no buffering issues, persistence works, doc QA works, and system persona is stable.

### Phase 2 — V1 App Development (build around proven core)
**Goal:** Full MVP workspace UI + API with the proven streaming chat core.

User stories:
1. As a user, I can “hire/onboard” an employee (name, role, tone, expertise, avatar) and edit it later.
2. As a user, I can create multiple project threads and chat within each independently.
3. As a user, I can watch responses stream in real time in the chat UI.
4. As a user, I can upload documents to a thread and ask questions/summaries about them.
5. As a user, I can create tasks, change status (todo/in-progress/done), and ask the employee to help complete them.

Backend (FastAPI, all routes `/api/*`):
1. MongoDB schema/collections: `employee`, `threads`, `messages`, `memories`, `documents`, `tasks`.
2. CRUD endpoints:
   - Employee config (single workspace default)
   - Threads (create/list/rename/delete)
   - Tasks (create/list/update status/delete; thread-scoped)
   - Documents (upload + list; thread-scoped; store extracted text)
   - Memories (list/edit/delete; plus “pin” important facts)
3. Streaming chat endpoint (SSE):
   - Loads thread history + relevant memory notes + optional thread documents.
   - Uses Anthropic model + `web_search` tool.
   - Streams tokens to client; persists messages at `StreamDone`.
   - SSE headers include `X-Accel-Buffering: no`.

Frontend (React + shadcn/ui):
1. Hire/onboarding screen (persona editor) + avatar upload (simple image upload).
2. Main workspace layout:
   - Sidebar: threads + quick task counts
   - Main: chat with streaming, markdown rendering, citations section for web search
   - Right panel: tasks + memory notes + documents list
3. Thread-scoped doc upload panel + “Ask about this doc” affordance.
4. Task board (3 columns) with drag/drop optional; status update at minimum.
5. Robust UI states: loading, empty, streaming-in-progress, errors, retry.

Phase 2 concludes with 1 full end-to-end testing pass (create persona → new thread → upload doc → ask doc Q → web-search question → create task → mark done).

### Phase 3 — Stabilization + UX upgrades (post-V1)
User stories:
1. As a user, I can see what the employee “remembers” and correct it to prevent drift.
2. As a user, I can ask the employee to summarize a thread into a memory note.
3. As a user, I can filter/search threads, tasks, and documents.
4. As a user, I can export a thread (markdown) for sharing.
5. As a user, I can recover from failures (rate limit / tool errors) with clear guidance.

Steps:
1. Add “memory extraction” action (manual button): summarize key facts into `memories`.
2. Add bounded context policies (doc truncation, top-N memories) to avoid token blowups.
3. Add better error handling: tool failures, model errors, oversized docs, unsupported file types.
4. Add basic analytics logs (request ids, timings) for debugging.

Phase 3 concludes with another end-to-end testing pass focused on failures + large docs.

## 3. Next Actions
1. Implement Phase 1 `test_core.py` + Mongo persistence + doc extraction utilities.
2. Run/iterate until core streaming + memory + doc QA + web_search are consistently working.
3. Once stable, scaffold Phase 2 backend routes and the streaming SSE endpoint using the proven core code.
4. Build the Phase 2 React workspace UI and connect it end-to-end.

## 4. Success Criteria
- POC: streaming responses work reliably; chat history persists; document QA works; web_search returns grounded results.
- V1: user can onboard an employee, chat in multiple threads with streaming, upload documents and query them, create/track tasks, and edit/view memory notes.
- Stability: no broken flows in end-to-end tests; errors are handled with user-visible recovery paths; no hardcoded URLs/keys; all API routes under `/api`.