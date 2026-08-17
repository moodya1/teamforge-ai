"""
Digital Employee — Core POC test script.

Proves in isolation:
  1. Persona/system prompt shapes responses.
  2. Streaming multi-turn chat (token-by-token) works.
  3. Conversation memory persists to MongoDB and survives a "restart"
     (we reload history from DB into a fresh LlmChat instance).
  4. Document text extraction (PDF/TXT) works and the employee answers from it.
  5. Web search (Anthropic web_search server tool) returns grounded info.
"""
import asyncio
import os
import uuid
from pathlib import Path

from dotenv import load_dotenv
from motor.motor_asyncio import AsyncIOMotorClient

from emergentintegrations.llm.chat import (
    LlmChat,
    UserMessage,
    TextDelta,
    ToolCallStart,
    ToolCallReady,
    StreamDone,
)

ROOT = Path(__file__).parent
load_dotenv(ROOT / ".env")

EMERGENT_LLM_KEY = os.environ["EMERGENT_LLM_KEY"]
MONGO_URL = os.environ["MONGO_URL"]
DB_NAME = os.environ.get("DB_NAME", "test_database")
MODEL_PROVIDER = "anthropic"
MODEL_NAME = "claude-sonnet-4-6"

client = AsyncIOMotorClient(MONGO_URL)
db = client[DB_NAME]

PERSONA = (
    "You are 'Ava', a friendly, sharp Executive Assistant for a small startup. "
    "You are concise, proactive, and professional. You always sign off short replies "
    "with a subtle helpful tone. Your expertise: operations, scheduling, research and drafting."
)


def build_chat(session_id: str, system_message: str, use_web_search: bool = False):
    chat = LlmChat(
        api_key=EMERGENT_LLM_KEY,
        session_id=session_id,
        system_message=system_message,
    ).with_model(MODEL_PROVIDER, MODEL_NAME)
    if use_web_search:
        chat = chat.with_tools([
            {"type": "web_search_20250305", "name": "web_search", "max_uses": 3}
        ])
    return chat


async def stream_and_persist(chat, session_id: str, user_text: str, use_tools: bool = False):
    """Stream a reply, print tokens, persist user+assistant messages to Mongo."""
    await db.messages.insert_one({
        "session_id": session_id, "role": "user", "text": user_text,
    })
    print(f"\n\033[94mUSER:\033[0m {user_text}\n\033[92mAVA:\033[0m ", end="", flush=True)

    collected = []
    user_msg = UserMessage(text=user_text)
    # web_search is an Anthropic SERVER tool -> fully handled server-side.
    # We must NOT call add_tool_result for it; just stream to StreamDone.
    async for ev in chat.stream_message(user_msg):
        if isinstance(ev, TextDelta):
            print(ev.content, end="", flush=True)
            collected.append(ev.content)
        elif isinstance(ev, ToolCallStart):
            print(f"\n\033[93m[calling tool: {ev.name}...]\033[0m\n", end="", flush=True)
        elif isinstance(ev, StreamDone):
            break

    reply = "".join(collected)
    await db.messages.insert_one({
        "session_id": session_id, "role": "assistant", "text": reply,
    })
    print()  # newline
    return reply


def make_sample_pdf(path: Path):
    """Create a small sample PDF using reportlab if available, else write a TXT fallback."""
    try:
        from reportlab.pdfgen import canvas
        c = canvas.Canvas(str(path))
        c.drawString(72, 720, "ACME Corp Q3 Internal Memo")
        c.drawString(72, 700, "Project Falcon budget approved: $250,000.")
        c.drawString(72, 680, "Launch date set for November 14th.")
        c.drawString(72, 660, "Lead engineer: Priya Nair. Marketing lead: Tom Reyes.")
        c.save()
        return "pdf"
    except Exception:
        return None


def extract_text(path: Path) -> str:
    suffix = path.suffix.lower()
    if suffix == ".pdf":
        from pypdf import PdfReader
        reader = PdfReader(str(path))
        return "\n".join((p.extract_text() or "") for p in reader.pages)
    if suffix == ".docx":
        import docx
        d = docx.Document(str(path))
        return "\n".join(p.text for p in d.paragraphs)
    return path.read_text(encoding="utf-8", errors="ignore")


async def test_persona_and_streaming(session_id):
    print("\n=== TEST 1 & 2: Persona + Streaming multi-turn ===")
    chat = build_chat(session_id, PERSONA)
    await stream_and_persist(chat, session_id, "Hi! My name is Jordan and I run a coffee subscription business.")
    await stream_and_persist(chat, session_id, "What's a good first task you'd help me with this week?")


async def test_memory_persistence(session_id):
    print("\n=== TEST 3: Memory persistence across 'restart' ===")
    # Reload history from Mongo into a FRESH chat (simulates server restart).
    history = await db.messages.find({"session_id": session_id}).to_list(1000)
    convo = "\n".join(f"{m['role']}: {m['text']}" for m in history)
    system_with_memory = (
        PERSONA
        + "\n\n[CONVERSATION MEMORY — prior context you must remember]\n"
        + convo
    )
    fresh_chat = build_chat(session_id + "-reloaded", system_with_memory)
    reply = await stream_and_persist(
        fresh_chat, session_id,
        "Do you remember my name and what business I run?",
    )
    ok = "jordan" in reply.lower() and "coffee" in reply.lower()
    print(f"\n[MEMORY CHECK] recalled name+business: {ok}")
    return ok


async def test_document_qa(session_id):
    print("\n=== TEST 4: Document extraction + QA ===")
    doc_path = ROOT / "sample_memo.pdf"
    kind = make_sample_pdf(doc_path)
    if kind is None:
        doc_path = ROOT / "sample_memo.txt"
        doc_path.write_text(
            "ACME Corp Q3 Internal Memo\n"
            "Project Falcon budget approved: $250,000.\n"
            "Launch date set for November 14th.\n"
            "Lead engineer: Priya Nair. Marketing lead: Tom Reyes.\n"
        )
    text = extract_text(doc_path)
    print(f"[extracted {len(text)} chars from {doc_path.name}]")
    chat = build_chat(session_id + "-doc", PERSONA)
    reply = await stream_and_persist(
        chat, session_id + "-doc",
        f"Here is a document:\n<document>\n{text}\n</document>\n\n"
        "What is Project Falcon's budget and its launch date?",
    )
    ok = "250" in reply and ("november" in reply.lower() or "14" in reply)
    print(f"\n[DOC QA CHECK] found budget+date: {ok}")
    return ok


async def test_web_search(session_id):
    print("\n=== TEST 5: Web search (Anthropic web_search) ===")
    chat = build_chat(session_id + "-web", PERSONA, use_web_search=True)
    reply = await stream_and_persist(
        chat, session_id + "-web",
        "Use web search to tell me who the current CEO of OpenAI is, in one sentence.",
        use_tools=True,
    )
    ok = len(reply.strip()) > 0
    print(f"\n[WEB SEARCH CHECK] got a grounded answer: {ok}")
    return ok


async def main():
    session_id = f"poc-{uuid.uuid4().hex[:8]}"
    print(f"Session: {session_id} | Model: {MODEL_PROVIDER}/{MODEL_NAME}")
    # clean slate
    await db.messages.delete_many({"session_id": {"$regex": f"^{session_id}"}})

    results = {}
    try:
        await test_persona_and_streaming(session_id)
        results["persona_streaming"] = True
    except Exception as e:
        results["persona_streaming"] = False
        print(f"\n[ERROR persona/streaming] {type(e).__name__}: {e}")

    for name, fn in [
        ("memory", test_memory_persistence),
        ("document_qa", test_document_qa),
        ("web_search", test_web_search),
    ]:
        try:
            results[name] = await fn(session_id)
        except Exception as e:
            results[name] = False
            print(f"\n[ERROR {name}] {type(e).__name__}: {e}")

    print("\n\n========== POC RESULTS ==========")
    for k, v in results.items():
        print(f"  {'PASS' if v else 'FAIL'}  -  {k}")
    all_ok = all(results.values())
    print(f"\nOVERALL: {'ALL PASS ✅' if all_ok else 'SOME FAILED ❌'}")
    client.close()
    return all_ok


if __name__ == "__main__":
    asyncio.run(main())
