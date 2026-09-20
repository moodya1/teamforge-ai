# Plan: Model Guidance, Bring Your Own Key, and Model Badge

## On the credit question first

There is no reliable way to quote an exact credit number in advance — cost depends on how much back-and-forth, testing, and fixing each feature needs, which only becomes clear while building. What can be said: of the three items, "Bring Your Own Key" is meaningfully bigger than the other two combined (it touches security, storage, and every place the app talks to an AI model), while the model guidance text and the chat badge are both small, low-risk additions.

To avoid a scenario where credits run out mid-feature, this plan is broken into three independent phases. Each phase is fully working and shippable on its own, so it is possible to stop after any phase and still have a complete, non-broken app. You've confirmed you want all three phases built, in the order below.

## Phase 1 — Model guidance for picking Claude vs GPT

When hiring or editing an employee, a short helper note will appear next to the AI Model choice explaining what each model is generally better suited for (e.g. writing/support-toned work vs. research/analysis-heavy work), so the choice isn't a blind guess. This is static, informational text — no new AI calls, no new settings to manage.

**Assumption:** the guidance is a fixed helper note, not a live AI-generated recommendation. A live recommendation would call an AI model every time someone opens the hire/edit form, adding ongoing cost for a decision made once per employee — not worth it for the benefit.

## Phase 2 — Bring Your Own Key (BYOK)

Each workspace gets an optional place (in Business & Branding settings) to enter their own Anthropic API key and/or their own OpenAI API key. This is what gives a future client independence: once they enter their own key, their usage runs on their own account/credits, and they can manage (add, replace, remove) that key entirely on their own, anytime, without needing you involved beyond occasional guidance.

- If a workspace has entered its own key for a given provider, every employee using that provider's models will use that key instead of the shared Emergent key — so usage on that provider stops drawing from Emergent credits.
- If no custom key is entered, everything keeps working exactly as it does today on the shared Emergent key.
- A workspace can supply one provider's key, both, or neither — whichever employees are using a provider without a custom key set will keep using the shared key for that provider only.
- Keys are stored per-workspace (not per individual employee) since they represent a business's own billing relationship with Anthropic/OpenAI, not a per-employee setting.
- Keys will be stored encrypted at rest and never displayed again in full once saved (only a masked preview, like `sk-ant-...abcd`), with an option to replace or remove a key.

**Assumption:** no validation call is made to Anthropic/OpenAI to "test" a key the moment it's entered — the key is simply saved and used on the next chat. If it's invalid, the next chat with that provider will show a clear error asking to check the key. Testing a key in real time on save is a nice-to-have but adds cost and isn't required for the feature to work.

**Confirmed:** entering, replacing, and removing a workspace's custom key is done by the workspace owner, self-service, entirely through the app's own settings — no involvement needed on your end beyond guidance or troubleshooting if a client ever gets stuck. This matches how the app already handles other workspace-level settings like invites.

## Phase 3 — Model badge on chat messages

Each AI reply in the chat will show a small label with the model that generated it (e.g. "Claude" or "GPT-5.1"), next to the employee's name on that message — visible in the message itself, not just in the sidebar as it is today.

---

## What "done" looks like for all three
- Existing chats, employees, and workspaces keep working unchanged for anyone who does nothing differently.
- No workspace is ever forced to provide their own key — Phase 2 is fully optional per workspace.
- Nothing here changes what models are available (still Claude Sonnet 4.6, GPT-5.1, GPT-5) or how they're chosen per employee.
