"""LLM service for the Digital Employee — builds context and streams replies."""
import os
from typing import List, Dict, Optional

from emergentintegrations.llm.chat import (
    LlmChat,
    UserMessage,
    TextDelta,
    ToolCallStart,
    StreamDone,
)

import crypto_utils

EMERGENT_LLM_KEY = os.environ.get("EMERGENT_LLM_KEY", "")

DEFAULT_PROVIDER = "anthropic"
DEFAULT_MODEL = "claude-sonnet-4-6"

# Models an employee can be assigned to. Keep in sync with frontend MODEL_OPTIONS.
ALLOWED_MODELS = {
    "anthropic": {"claude-sonnet-4-6"},
    "openai": {"gpt-5.1", "gpt-5"},
}


def resolve_model(employee: Dict) -> tuple:
    """Return (provider, model) for an employee, falling back to the default
    Claude model for employees created before model selection existed."""
    provider = employee.get("ai_provider") or DEFAULT_PROVIDER
    model = employee.get("ai_model") or DEFAULT_MODEL
    if provider not in ALLOWED_MODELS or model not in ALLOWED_MODELS.get(provider, set()):
        return DEFAULT_PROVIDER, DEFAULT_MODEL
    return provider, model


def resolve_api_key(provider: str, ws: Optional[Dict]) -> str:
    """Use the workspace's own BYOK key for this provider if one is configured
    and successfully decrypts; otherwise fall back to the shared Emergent key."""
    if ws:
        byok = ws.get("byok_keys") or {}
        info = byok.get(provider)
        if info and info.get("encrypted"):
            try:
                return crypto_utils.decrypt_key(info["encrypted"])
            except Exception:
                pass  # corrupted/invalid stored key — fall back safely
    return EMERGENT_LLM_KEY


# how much history / doc context to include (keep bounded)
MAX_HISTORY_MESSAGES = 20
MAX_DOC_CHARS = 12000


def build_system_message(
    employee: Dict,
    memories: List[Dict],
    history: List[Dict],
    documents: List[Dict],
) -> str:
    name = employee.get("name", "Ava")
    role = employee.get("role", "Assistant")
    tone = employee.get("tone", "friendly and professional")
    expertise = ", ".join(employee.get("expertise", []) or []) or "general business support"
    company = employee.get("company", "")
    custom = employee.get("instructions", "")

    parts = [
        f"You are '{name}', a digital employee working as a {role}.",
        f"Your communication style is {tone}.",
        f"Your areas of expertise: {expertise}.",
    ]
    if company:
        parts.append(f"You work for: {company}.")
    parts.append(
        "You are a proactive, reliable colleague. Be concise and helpful, use markdown "
        "for structure (lists, bold, headings when useful). When you use web search, "
        "briefly cite what you found. If asked to do a task, break it into clear steps."
    )
    if custom:
        parts.append(f"Additional instructions from your manager:\n{custom}")

    if memories:
        mem_lines = "\n".join(f"- {m.get('content','')}" for m in memories if m.get("content"))
        if mem_lines:
            parts.append(
                "\n[LONG-TERM MEMORY — facts you know about your manager/business, "
                "always keep these in mind]\n" + mem_lines
            )

    if documents:
        doc_block = []
        budget = MAX_DOC_CHARS
        for d in documents:
            text = (d.get("text") or "")[:budget]
            if not text:
                continue
            doc_block.append(f"### Document: {d.get('name','file')}\n{text}")
            budget -= len(text)
            if budget <= 0:
                break
        if doc_block:
            parts.append(
                "\n[ATTACHED DOCUMENTS — reference these to answer questions]\n"
                + "\n\n".join(doc_block)
            )

    if history:
        recent = history[-MAX_HISTORY_MESSAGES:]
        convo = "\n".join(
            f"{'Manager' if m.get('role')=='user' else name}: {m.get('text','')}"
            for m in recent
        )
        parts.append(
            "\n[RECENT CONVERSATION HISTORY — continue naturally from here]\n" + convo
        )

    return "\n\n".join(parts)


def build_chat(
    session_id: str,
    system_message: str,
    use_web_search: bool = True,
    provider: str = DEFAULT_PROVIDER,
    model: str = DEFAULT_MODEL,
    api_key: Optional[str] = None,
):
    chat = LlmChat(
        api_key=api_key or EMERGENT_LLM_KEY,
        session_id=session_id,
        system_message=system_message,
    ).with_model(provider, model)
    if use_web_search and provider == "anthropic":
        chat = chat.with_tools([
            {"type": "web_search_20250305", "name": "web_search", "max_uses": 4}
        ])
    # Note: OpenAI's web_search_options is NOT supported by gpt-5/gpt-5.1 via the
    # litellm backend (raises UnsupportedParamsError), so we skip it for openai
    # models rather than risk breaking every request. Web search is Claude-only for now.
    return chat


async def stream_reply(
    session_id: str,
    user_text: str,
    employee: Dict,
    memories: List[Dict],
    history: List[Dict],
    documents: List[Dict],
    use_web_search: bool = True,
    ws: Optional[Dict] = None,
):
    """Async generator yielding dict events: {'type': 'delta'|'tool'|'done', ...}."""
    system_message = build_system_message(employee, memories, history, documents)
    provider, model = resolve_model(employee)
    api_key = resolve_api_key(provider, ws)
    chat = build_chat(session_id, system_message, use_web_search=use_web_search, provider=provider, model=model, api_key=api_key)

    async for ev in chat.stream_message(UserMessage(text=user_text)):
        if isinstance(ev, TextDelta):
            yield {"type": "delta", "content": ev.content}
        elif isinstance(ev, ToolCallStart):
            yield {"type": "tool", "name": ev.name}
        elif isinstance(ev, StreamDone):
            break


async def generate_memory_from_thread(history: List[Dict], employee: Dict, ws: Optional[Dict] = None) -> List[str]:
    """Extract durable facts about the manager/business from a conversation."""
    convo = "\n".join(
        f"{'Manager' if m.get('role')=='user' else 'Assistant'}: {m.get('text','')}"
        for m in history[-40:]
    )
    system = (
        "You extract durable, useful facts about a user/business from a conversation "
        "so an assistant can remember them long-term. Return ONLY a short bullet list "
        "(max 8 bullets) of concrete facts, preferences, names, goals. No preamble. "
        "If nothing memorable, return 'NONE'."
    )
    chat = LlmChat(
        api_key=resolve_api_key(DEFAULT_PROVIDER, ws),
        session_id="mem-extract",
        system_message=system,
    ).with_model(DEFAULT_PROVIDER, DEFAULT_MODEL)

    collected = []
    async for ev in chat.stream_message(UserMessage(text=f"Conversation:\n{convo}")):
        if isinstance(ev, TextDelta):
            collected.append(ev.content)
        elif isinstance(ev, StreamDone):
            break
    text = "".join(collected).strip()
    if not text or text.upper().startswith("NONE"):
        return []
    facts = []
    for line in text.splitlines():
        line = line.strip().lstrip("-*•").strip()
        if line and len(line) > 3:
            facts.append(line)
    return facts[:8]


async def suggest_thread_title(first_message: str, ws: Optional[Dict] = None) -> str:
    system = (
        "You create very short chat thread titles (3-5 words, no quotes, Title Case). "
        "Return only the title."
    )
    chat = LlmChat(
        api_key=resolve_api_key(DEFAULT_PROVIDER, ws),
        session_id="title-gen",
        system_message=system,
    ).with_model(DEFAULT_PROVIDER, "claude-haiku-4-5-20251001")
    collected = []
    try:
        async for ev in chat.stream_message(UserMessage(text=first_message[:500])):
            if isinstance(ev, TextDelta):
                collected.append(ev.content)
            elif isinstance(ev, StreamDone):
                break
    except Exception:
        return "New Conversation"
    title = "".join(collected).strip().strip('"').strip()
    return title[:60] or "New Conversation"


async def generate_briefing(
    employee: Dict,
    memories: List[Dict],
    tasks: List[Dict],
    use_web_search: bool = True,
    ws: Optional[Dict] = None,
) -> str:
    """Generate a daily briefing in the employee's voice."""
    name = employee.get("name", "Ava")
    role = employee.get("role", "Assistant")
    tone = employee.get("tone", "friendly and professional")
    company = employee.get("company", "")
    custom = employee.get("briefing_instructions", "")

    open_tasks = [t for t in tasks if t.get("status") != "done"]
    done_tasks = [t for t in tasks if t.get("status") == "done"]
    task_lines = "\n".join(
        f"- [{t.get('status')}] {t.get('title')}" for t in open_tasks[:15]
    ) or "- (no open tasks)"
    mem_lines = "\n".join(f"- {m.get('content','')}" for m in memories[:12]) or "- (nothing yet)"

    system = (
        f"You are '{name}', a digital employee working as a {role}"
        + (f" at {company}" if company else "")
        + f". Your style is {tone}. Write a concise, well-structured DAILY BRIEFING for your manager "
        "using markdown. Keep it skimmable: a short warm greeting, a 'Your open tasks' section, "
        "2-4 concrete 'Suggested focus for today' bullets, and one short closing line. "
        "Do NOT invent facts. If web search is available and relevant to your role/instructions, "
        "you may include 1-2 timely, cited notes. Keep it under ~250 words."
    )
    if custom:
        system += f"\n\nManager's briefing instructions: {custom}"

    context = (
        f"Open tasks:\n{task_lines}\n\n"
        f"Completed recently: {len(done_tasks)} task(s).\n\n"
        f"What you know about your manager/business (memory):\n{mem_lines}\n\n"
        "Write today's briefing now."
    )

    provider, model = resolve_model(employee)
    api_key = resolve_api_key(provider, ws)
    chat = build_chat("briefing-" + str(employee.get("id", "x")), system, use_web_search=use_web_search, provider=provider, model=model, api_key=api_key)
    collected = []
    try:
        async for ev in chat.stream_message(UserMessage(text=context)):
            if isinstance(ev, TextDelta):
                collected.append(ev.content)
            elif isinstance(ev, StreamDone):
                break
    except Exception as e:
        return f"I couldn't generate today's briefing (error: {e})."
    return "".join(collected).strip() or "No briefing content was generated."
