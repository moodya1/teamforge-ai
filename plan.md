# plan.md — Digital Employee (Client-Ready Multi‑Tenant + Public Front Door + Multi‑Model Employees)

## STATUS
- Phase 1 (Core POC): ✅ COMPLETE — persona, streaming, memory persistence, doc extraction+QA, web_search.
- Phase 2 (V1 App): ✅ COMPLETE — backend + full React workspace.
- Phase 3–6 (Team + Scheduled Briefings + Doc Library + Voice): ✅ COMPLETE.
- Phase 7 (Handoff + Briefing Delivery + Voice Personas + Task-from-Chat): ✅ COMPLETE.
- Phases 8–13 (Auth + Multi-tenant + Business Profile/Branding + Reset + Public Front Door + Widget + Leads): ✅ COMPLETE.
- Phase 14 (Multi‑Model LLM support per employee: Claude + GPT): ✅ COMPLETE.
- **Phase 15 (Deployment health-check fix: /health endpoint): ✅ COMPLETE**

**Current app state:** Production-ready multi-tenant SaaS with public front door, plus **per-employee model selection** (Anthropic Claude or OpenAI GPT) powered by **EMERGENT_LLM_KEY**, and a Kubernetes-friendly **`GET /health`** endpoint for deployment probes.

---

## 1. Objectives

### Existing product objectives (already delivered)
- Deliver a configurable “Digital Employee” workspace that can: chat with streaming, remember across sessions, use documents as context, perform web research, and manage tasks across multiple threads.
- Support teams (multiple employees), scheduled daily briefings, a shared doc library, voice features, employee handoff, and task-from-chat.

### Updated objectives (client-ready product — already delivered)
- Add **email+password auth** and **workspace multi-tenancy** so one deployment can host multiple client workspaces.
- Introduce a **Business Profile + Branding** setup that updates employee persona and app theme to match a client’s mission/vision/values/services.
- Provide a **public “front door”**:
  - A hosted branded public chat page (`/c/:slug`).
  - An embeddable widget snippet (iframe-based) for client websites.
  - Optional **lead capture** and visitor transcript storage.
- Maintain compatibility with SSE streaming (use **Bearer JWT** in `Authorization` header; no cookie reliance).

### Multi‑Model Digital Employees (ChatGPT/OpenAI integration — delivered)
- Allow **each digital employee** to choose an LLM provider/model (not a global workspace setting).
- Support these selectable models:
  - **Anthropic:** `claude-sonnet-4-6` (default)
  - **OpenAI:** `gpt-5.1`, `gpt-5`
- Use the **Emergent Universal Key** (`EMERGENT_LLM_KEY`) for both Anthropic + OpenAI (no separate OpenAI key required).
- Preserve backward compatibility:
  - Employees created before multi-model support should still default to Claude.
- Keep web search stable:
  - **Web search remains Anthropic-only** via `web_search_20250305`.
  - OpenAI search params (`web_search_options`) were tested and found to raise `litellm.UnsupportedParamsError` on `gpt-5`/`gpt-5.1`, so OpenAI web search is disabled to prevent breaking chat/briefings.

### Deployment objective (Kubernetes/Emergent deployments — delivered)
- Ensure the backend passes platform health checks by providing **`GET /health`** at the backend root (not under `/api`).
- Ensure health checks are **fast**, **unauthenticated**, and **do not depend on MongoDB**, preventing probe timeouts during DB connectivity issues.

---

## 2. Implementation Steps

### Phase 1 — Core POC (isolation; do not proceed until stable)
**Goal:** Verify the end-to-end core loop works with real calls and persisted data.

User stories:
1. As a user, I can define an employee persona and see it consistently shape responses.
2. As a user, I can send a message and see the response stream token-by-token.
3. As a user, I can restart the script and the employee still remembers prior context.
4. As a user, I can upload a document and ask questions answered from its contents.
5. As a user, I can ask a time-sensitive question and the employee uses web search.

Steps (✅ completed):
1. Add backend env: `EMERGENT_LLM_KEY`.
2. Build `test_core.py` proving streaming + persistence + persona + doc QA + web search.
3. Add server-side document extraction (PDF/DOCX/TXT).


### Phase 2 — V1 App Development (build around proven core)
**Goal:** Full MVP workspace UI + API with the proven streaming chat core.

User stories:
1. Hire/onboard an employee persona and edit later.
2. Create multiple project threads and chat independently.
3. Streaming responses in the chat UI.
4. Upload thread docs and ask questions.
5. Create tasks and update status.

Steps (✅ completed):
- Implement FastAPI routes + React workspace UI + SSE chat.


### Phase 3 — Team of Employees
**Goal:** Multiple employees with different roles; switch between them.

Steps (✅ completed):
- Employees collection + employee switcher; each employee has their own threads/tasks.


### Phase 4 — Shared Doc Library
**Goal:** Shared docs usable across all conversations and employees.

Steps (✅ completed):
- Add `/api/library/documents` endpoints and inject library docs into chat context.


### Phase 5 — Scheduled Work (Daily Briefings)
**Goal:** Generate briefings now and automatically on a daily schedule.

Steps (✅ completed):
- Briefings endpoints + per-employee schedule + background scheduler.


### Phase 6 — Voice Chat
**Goal:** Dictation + spoken replies using browser Web Speech API.

Steps (✅ completed):
- “Speak” dictation, “Voice” auto-read, per-message “Speak”.


### Phase 7 — Collaboration + Automation UX upgrades
**Goal:** Team handoff, briefing delivery, voice personas, and task-from-chat.

Steps (✅ completed):
- Handoff responder selection in-thread (responder identity persisted per message).
- Briefings optionally posted to a chosen thread (auto-create “☀️ Daily Briefings”).
- Per-employee voice persona selection (voice name + pitch/rate sliders).
- Task-from-chat button creates tasks scoped to employee/thread.


### Phase 8 — Backend Auth + Multi‑Tenant Workspaces
**Goal:** Add JWT auth and strict data scoping by workspace.

Steps (✅ completed):
- `users` + `workspaces` collections.
- JWT bearer auth (`/api/auth/register|login|me`).
- Workspace scoping on all domain collections and queries.
- Invite model via `member_emails`.
- Production-safe seeding/migration behavior.


### Phase 9 — Backend Public “Front Door” + Leads
**Goal:** Public endpoints for branded visitor chat, with optional lead capture.

Steps (✅ completed):
- Public metadata endpoint.
- Public chat SSE endpoint.
- Lead capture endpoint.
- Admin lead listing endpoint.


### Phase 10 — Frontend Auth + Routing + Workspace Switcher
**Goal:** Multi-tenant SaaS with protected admin routes + public routes.

Steps (✅ completed):
- React Router routes for login/register/app + public front door.
- AuthContext and token storage.
- Scoped API client with JWT + `X-Workspace-Id`.
- Workspace switcher in UI.


### Phase 11 — Business Profile + Branding Setup
**Goal:** Client-ready customization shaping UI theme and assistant persona.

Steps (✅ completed):
- Business profile + branding forms.
- Theme variable updates.
- Demo reset behavior.


### Phase 12 — Front Door Admin UI + Widget Packaging
**Goal:** Usable website front door and easy embed.

Steps (✅ completed):
- Public chat enable/disable, greeting, employee selection.
- Lead capture toggle and embed snippet generation.


### Phase 13 — End-to-End Testing + Hardening
**Goal:** Verify critical client flows and public flows.

Steps (✅ completed):
- End-to-end test matrix executed (backend + frontend iterations).
- Hardening: removed demo admin login and wiped demo DB for pristine first-user state.


### Phase 14 — Multi‑Model LLM Support (Claude + ChatGPT/OpenAI)
**Goal:** Per-employee model selection between Claude and GPT models using the same EMERGENT_LLM_KEY.

User stories:
1. As an admin, I can choose which model powers each employee.
2. As an admin, I can change an employee’s model later without breaking their workspace.
3. As a user, chat streaming works regardless of the employee’s selected model.
4. As a user, briefings still generate using the employee’s chosen model.
5. As an operator, invalid provider/model combos are rejected clearly.

Implementation steps (✅ completed):
1. **Backend model selection + safety**
   - Add `ALLOWED_MODELS` and `resolve_model()` in `/app/backend/llm_service.py`.
   - Update `build_chat()` to accept `(provider, model)`.
   - Update `stream_reply()` and `generate_briefing()` to use each employee’s chosen model.
   - Keep **web search Anthropic-only** (OpenAI search params removed after real-world test failures).
2. **Backend validation**
   - Add `ai_provider` and `ai_model` fields to `EmployeeIn` and `EmployeeUpdate` in `/app/backend/server.py`.
   - Add `validate_ai_model()` returning **HTTP 400** for unsupported combos.
3. **Frontend UI/UX**
   - Add `MODEL_OPTIONS` + helpers in `/app/frontend/src/lib/constants.js`.
   - Add “AI Model” select to:
     - Hire employee dialog (`data-testid="hire-model-select"`).
     - Edit employee dialog (`data-testid="settings-model-select"`).
   - Add small model badge in `Sidebar` next to employee role (e.g., “Claude”, “GPT-5.1”, “GPT-5”).
4. **Testing + fix**
   - Backend tests confirm:
     - Employee create/update works for all supported models.
     - Invalid model/provider returns 400.
     - Streaming chat works for Claude, GPT-5.1, GPT-5.
     - Backward compatibility for employees without model fields.
   - Bug found: OpenAI web search param broke GPT briefings; fixed by disabling OpenAI web search configuration.


### Phase 15 — Deployment Health-Check Fix (`GET /health`)
**Goal:** Fix Emergent Kubernetes deployment failures caused by missing health probe endpoint.

Observed failure (from logs):
- Repeated `GET /health` returned **404 Not Found** and eventually timed out via nginx upstream probe.

Root cause:
- Backend routes were mounted under `/api` via `api_router(prefix="/api")`.
- No unprefixed backend route existed at `/health`, but the platform probe hits `http://127.0.0.1:8001/health`.

Fix (✅ completed):
- Add `@app.get("/health")` directly on the FastAPI app object (not under `/api`).
- Return `{ "status": "ok" }`.
- Ensure the handler does **not touch MongoDB** and requires **no authentication**.

Testing (✅ completed):
- Verified by `testing_agent_v3`:
  - `/health` on backend port 8001 returns `200` in ~3ms.
  - No auth required.
  - All existing `/api/*` flows (auth, chat streaming, multi-tenancy, public front door, leads) show **no regressions**.

Notes / constraints:
- No Docker or ingress changes were made (out of scope).
- Some environments may route **public** `/health` to the frontend; deployment probes typically target the backend service directly (`127.0.0.1:8001/health`) and are now satisfied.

---

## 3. Next Actions

### Immediate
- ✅ None required in code. The backend now exposes `/health` for deployment probes.

### Optional / Future Enhancements (P1+)
1. **BYOK (Bring Your Own Key) support**
   - If self-hosting or client-specific billing is needed, add per-workspace/per-employee provider keys.
   - Could include official SDK paths (OpenAI/Anthropic) rather than universal key only.
2. **OpenAI web search re-enable (if/when supported by stack)**
   - Investigate provider/model compatibility in the underlying LiteLLM/Emergent layer.
   - If supported later, add OpenAI-specific search safely behind capability checks.
3. **More models/providers**
   - Add Gemini or additional Claude/GPT variants as selectable options.

---

## 4. Success Criteria

### Already achieved (MVP + advanced features)
- Streaming responses reliable; persistence works; doc QA works; web_search grounded (Claude).
- Multi-employee workspace with tasks, memory, library, briefings, voice, handoff, task-from-chat.

### Client-ready SaaS success criteria (achieved)
- Auth: register/login stable; tokens validated; no unauthenticated access to protected routes.
- Multi-tenancy: strict workspace scoping across all collections; no cross-workspace leakage.
- Branding + business profile: UI theme changes per workspace; assistant persona respects mission/vision/values/services.
- Public front door: `/c/:slug` streams reliably; lead capture optionally enabled; visitor chats saved and reviewable.
- Widget: embed snippet works; compact mode renders cleanly.

### Multi‑Model success criteria (achieved)
- Each employee can be assigned a supported model (Claude Sonnet 4.6 / GPT-5.1 / GPT-5).
- Chat streaming works for all supported models.
- Briefings generate using the employee’s selected model.
- Invalid provider/model combos are rejected with HTTP 400.
- Backward compatibility: employees without `ai_provider/ai_model` default to Claude.
- Web search remains stable (Anthropic-only), and OpenAI is protected from unsupported search params.

### Deployment success criteria (achieved — code-level)
- Backend exposes `GET /health` (unprefixed) returning HTTP 200 quickly.
- Health endpoint requires no auth and has no Mongo dependency (cannot hang on DB).
- Existing API routes unchanged and fully functional.
