# plan.md — Digital Employee (Client-Ready Multi‑Tenant + Public Front Door)

## STATUS
- Phase 1 (Core POC): ✅ COMPLETE — all 5 core tests pass (persona, streaming, memory persistence, doc extraction+QA, web_search).
- Phase 2 (V1 App): ✅ COMPLETE — backend + full React workspace. Testing: Backend 100% (23/23), Frontend 95%.
- Phase 3–6 (Team + Scheduled Briefings + Doc Library + Voice): ✅ COMPLETE — Backend 100% (22/22), Frontend 95%, library grounding verified.
- Phase 7 (Handoff + Briefing Delivery + Voice Personas + Task-from-Chat): ✅ COMPLETE — Backend 100% (29/29), Frontend 100%.

**Next:** Major re-architecture into a **multi-tenant, client-ready** SaaS with **auth**, **workspace scoping**, **business profile/branding**, and a **public “front door”** (hosted page + embeddable widget) with optional lead capture.

---

## STATUS
- Phases 1-7 (Core + Team + Briefings + Library + Voice + Handoff + Delivery + Personas + Task-from-chat): ✅ COMPLETE
- Phases 8-13 (Auth + Multi-tenant + Business Profile/Branding + Reset + Public Front Door + Widget + Leads): ✅ COMPLETE — Backend 100% (27/27), Frontend 100%, zero bugs.

## 1. Objectives
### Existing product objectives (already delivered)
- Deliver a configurable “Digital Employee” workspace that can: chat with streaming, remember across sessions, use documents as context, perform web research, and manage tasks across multiple threads.
- Support teams (multiple employees), scheduled daily briefings, a shared doc library, voice features, employee handoff, and task-from-chat.

### Updated objectives (client-ready product)
- Add **email+password auth** and **workspace multi-tenancy** so one deployment can host multiple client workspaces.
- Introduce a **Business Profile + Branding** setup that updates the employee persona and app theme to match a client’s mission/vision/values/services.
- Provide a **public “front door”**:
  - A hosted branded public chat page (`/c/:slug`).
  - An embeddable widget snippet (iframe-based) for client websites.
  - Optional **lead capture** and visitor transcript storage.
- Maintain compatibility with SSE streaming (use **Bearer JWT** in `Authorization` header; no cookie reliance).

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

---

### Phase 8 — Backend Auth + Multi‑Tenant Workspaces (NEW)
**Goal:** Add JWT auth and strict data scoping by workspace.

User stories:
1. As a user, I can register/login with email + password.
2. As an owner, I have a workspace created for my business.
3. As an owner, I can invite teammates to the workspace.
4. As an operator (you), I can manage multiple client workspaces in one deployment.

Implementation steps:
1. Add `users` collection:
   - `id`, `email`, `password_hash`, `name`, `role` (owner/admin/member), `created_at`.
2. Add JWT bearer auth:
   - `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`.
   - Store JWT in frontend `localStorage`; attach `Authorization: Bearer <token>`.
   - Use bcrypt for hashing; PyJWT for tokens.
3. Add `workspaces` collection:
   - `id`, `name`, `slug` (unique),
   - `branding`: `{ logo_url | logo_asset_id, primary_color, accent_color }`,
   - `business_profile`: `{ mission, vision, values[], services[], about, industry }`,
   - `public_enabled`, `public_employee_id`, `lead_capture_enabled`, `greeting`,
   - `members`: `{ user_id, role }[]` and/or `member_emails[]` (simple invite model).
4. Add `workspace_id` to all domain collections:
   - `employees`, `threads`, `messages`, `tasks`, `memories`, `documents`, `briefings`, `leads`.
5. Enforce workspace scoping:
   - Require `X-Workspace-Id` header on all authenticated API calls.
   - Create dependency `require_workspace_access(user, workspace_id)`.
6. Startup migration/seeding:
   - Seed an admin user (`admin@demo.com` / `admin123`) and a default workspace.
   - Migrate existing “orphan” data into default workspace.
7. Write `/app/memory/test_credentials.md` with seeded credentials and endpoint list.


### Phase 9 — Backend Public “Front Door” + Leads (NEW)
**Goal:** Public endpoints for branded visitor chat, with optional lead capture.

User stories:
1. As a visitor, I can chat with the business without logging in.
2. As a visitor, I can optionally submit my name/email.
3. As an admin, I can review visitor chats + leads.

Implementation steps:
1. Public metadata endpoint:
   - `GET /api/public/{slug}` returns branding + greeting + public employee profile.
2. Public chat:
   - `POST /api/public/{slug}/chat` (SSE streaming).
   - Creates/uses visitor threads with `is_public=true`, `visitor_id`, `workspace_id`.
   - Context includes: workspace business profile + shared library docs + memories + chosen public employee persona.
3. Lead capture:
   - `POST /api/public/{slug}/lead` stores `lead` record (workspace_id, visitor_id, name, email, message, created_at).
4. Admin lead + visitor transcript endpoints:
   - `GET /api/leads` (scoped by workspace)
   - `GET /api/public/threads` or `GET /api/threads?is_public=true` (scoped by workspace)


### Phase 10 — Frontend Auth + Routing + Workspace Switcher (NEW)
**Goal:** Turn the app into a multi-tenant SaaS with protected admin routes plus public routes.

User stories:
1. I can register/login and land in my dashboard.
2. I can switch between workspaces (for multi-client operator use).
3. Public route `/c/:slug` works without login.

Implementation steps:
1. Add react-router routes:
   - Public: `/login`, `/register`, `/c/:slug` (and `/c/:slug?embed=1`).
   - Protected: `/app` (dashboard/workspace).
2. AuthContext:
   - Store token in `localStorage`.
   - On mount, call `/api/auth/me`.
3. Update API client:
   - Attach `Authorization` header.
   - Attach `X-Workspace-Id` header for protected endpoints.
4. Add Workspace switcher UI:
   - List workspaces user is a member of; switch updates `X-Workspace-Id` and reloads data.


### Phase 11 — Business Profile + Branding Setup (NEW)
**Goal:** Client-ready customization that shapes both UI theme and assistant persona.

User stories:
1. As an admin, I can configure mission/vision/values/services/about.
2. The employee’s behavior and tone reflect those inputs.
3. The app theme (colors/logo) reflects the brand.
4. I can reset demo data before handing to a client.

Implementation steps:
1. Setup screen in dashboard:
   - Workspace name/slug, logo upload or URL, primary/accent colors.
   - Business profile fields.
2. “Seed employee” action:
   - Generate or update the default employee instructions using business profile.
3. Dynamic theming:
   - Convert hex colors → HSL and update CSS variables for shadcn theme tokens.
4. “Reset demo data”:
   - Clears sample employees/threads/messages/tasks/briefings/docs while preserving workspace config and admin users.


### Phase 12 — Front Door Admin UI + Widget Packaging (NEW)
**Goal:** Make it usable as a website front door and easy to embed.

User stories:
1. I can enable/disable public chat.
2. I can pick which employee is the public-facing one.
3. I can toggle lead capture and define greeting.
4. I can copy a share link and an embed snippet.
5. I can view leads and visitor chats.

Implementation steps:
1. Front Door settings panel:
   - Enable public chat, select employee, greeting, lead capture toggle.
2. Leads + Visitors pages:
   - Table of leads; drill into visitor transcripts.
3. Public chat page `/c/:slug`:
   - Branded header, streaming chat, optional lead form.
4. Embeddable widget:
   - Provide snippet that renders a floating button and opens an iframe pointed at `/c/:slug?embed=1`.
   - Embed mode uses compact layout.


### Phase 13 — End-to-End Testing + Hardening (NEW)
**Goal:** Verify all critical client flows and public flows.

Test matrix:
1. Register/login → create workspace.
2. Configure branding + business profile → verify employee outputs reflect mission/values/services.
3. Invite teammate → teammate login → access workspace.
4. Create second workspace → switch workspaces → verify strict scoping (no data bleed).
5. Enable public front door → visit `/c/:slug` → stream chat works.
6. Lead capture enabled → submit lead → appears in admin dashboard.
7. Widget mode renders in embed layout.

Notes:
- Skip audio/mic verification in automated tests (browser limitation).

---

## 3. Next Actions
1. Implement Phase 8: JWT bearer auth + workspaces + `workspace_id` schema updates + migration.
2. Implement Phase 9: public front door endpoints + leads storage + admin lead/transcript APIs.
3. Implement Phase 10: frontend routing + auth context + workspace switcher + scoped API.
4. Implement Phase 11: business profile + branding + seeding + demo reset.
5. Implement Phase 12: public page + widget packaging + admin UI.
6. Run Phase 13 end-to-end testing + fix issues until green.

---

## 4. Success Criteria
### Already achieved (MVP + advanced features)
- Streaming responses reliable; persistence works; doc QA works; web_search grounded.
- Multi-employee workspace with tasks, memory, library, briefings, voice, handoff, task-from-chat.

### Client-ready SaaS success criteria (NEW)
- Auth: register/login stable; tokens validated; no unauthenticated access to protected routes.
- Multi-tenancy: strict workspace scoping across all collections; no cross-workspace leakage.
- Branding + business profile: UI theme changes per workspace; assistant persona respects mission/vision/values/services.
- Public front door: `/c/:slug` streams reliably; lead capture optionally enabled; visitor chats saved and reviewable.
- Widget: embed snippet works; compact mode renders cleanly.
- Testing: Phase 13 matrix passes; errors have user-visible recovery paths; no hardcoded URLs/keys; all `/api` routes.
