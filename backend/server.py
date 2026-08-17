from fastapi import FastAPI, APIRouter, HTTPException, UploadFile, File, Form
from fastapi.responses import StreamingResponse
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import json
import logging
from pathlib import Path
from pydantic import BaseModel, Field
from typing import List, Optional
import uuid
from datetime import datetime, timezone

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

import llm_service
import document_service

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

app = FastAPI(title="Digital Employee API")
api_router = APIRouter(prefix="/api")

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("digital_employee")


# ----------------------------- Helpers -----------------------------
def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def clean(doc: dict) -> dict:
    if not doc:
        return doc
    doc.pop("_id", None)
    return doc


# ----------------------------- Models -----------------------------
class EmployeeIn(BaseModel):
    name: str
    role: str
    tone: str = "friendly and professional"
    expertise: List[str] = []
    company: Optional[str] = ""
    instructions: Optional[str] = ""
    avatar: Optional[str] = ""


class ThreadIn(BaseModel):
    title: Optional[str] = "New Conversation"


class ThreadUpdate(BaseModel):
    title: str


class ChatIn(BaseModel):
    thread_id: str
    message: str
    web_search: bool = True


class MemoryIn(BaseModel):
    content: str
    category: Optional[str] = "General"


class MemoryUpdate(BaseModel):
    content: Optional[str] = None
    category: Optional[str] = None


class TaskIn(BaseModel):
    title: str
    description: Optional[str] = ""
    status: str = "todo"  # todo | in_progress | done
    thread_id: Optional[str] = None
    due_date: Optional[str] = None


class TaskUpdate(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    status: Optional[str] = None
    due_date: Optional[str] = None


# ----------------------------- Employee -----------------------------
@api_router.get("/employee")
async def get_employee():
    emp = await db.employee.find_one({"_id_key": "singleton"})
    return clean(emp) if emp else None


@api_router.post("/employee")
async def upsert_employee(payload: EmployeeIn):
    doc = payload.model_dump()
    doc["_id_key"] = "singleton"
    existing = await db.employee.find_one({"_id_key": "singleton"})
    if existing:
        doc["id"] = existing.get("id")
        doc["created_at"] = existing.get("created_at", now_iso())
        doc["updated_at"] = now_iso()
        await db.employee.update_one({"_id_key": "singleton"}, {"$set": doc})
    else:
        doc["id"] = str(uuid.uuid4())
        doc["created_at"] = now_iso()
        doc["updated_at"] = now_iso()
        await db.employee.insert_one(dict(doc))
    return clean(await db.employee.find_one({"_id_key": "singleton"}))


# ----------------------------- Threads -----------------------------
@api_router.get("/threads")
async def list_threads():
    threads = await db.threads.find({}, {"_id": 0}).sort("updated_at", -1).to_list(500)
    return threads


@api_router.post("/threads")
async def create_thread(payload: ThreadIn):
    doc = {
        "id": str(uuid.uuid4()),
        "title": payload.title or "New Conversation",
        "created_at": now_iso(),
        "updated_at": now_iso(),
    }
    await db.threads.insert_one(dict(doc))
    return clean(doc)


@api_router.patch("/threads/{thread_id}")
async def update_thread(thread_id: str, payload: ThreadUpdate):
    res = await db.threads.update_one(
        {"id": thread_id}, {"$set": {"title": payload.title, "updated_at": now_iso()}}
    )
    if res.matched_count == 0:
        raise HTTPException(404, "Thread not found")
    return clean(await db.threads.find_one({"id": thread_id}))


@api_router.delete("/threads/{thread_id}")
async def delete_thread(thread_id: str):
    await db.threads.delete_one({"id": thread_id})
    await db.messages.delete_many({"thread_id": thread_id})
    await db.documents.delete_many({"thread_id": thread_id})
    return {"ok": True}


@api_router.get("/threads/{thread_id}/messages")
async def get_messages(thread_id: str):
    msgs = await db.messages.find({"thread_id": thread_id}, {"_id": 0}).sort("created_at", 1).to_list(2000)
    return msgs


# ----------------------------- Chat (SSE) -----------------------------
@api_router.post("/chat")
async def chat(payload: ChatIn):
    thread = await db.threads.find_one({"id": payload.thread_id})
    if not thread:
        raise HTTPException(404, "Thread not found")

    employee = await db.employee.find_one({"_id_key": "singleton"})
    if not employee:
        raise HTTPException(400, "No employee configured")
    employee = clean(dict(employee))

    memories = await db.memories.find({}, {"_id": 0}).to_list(200)
    history = await db.messages.find({"thread_id": payload.thread_id}, {"_id": 0}).sort("created_at", 1).to_list(2000)
    documents = await db.documents.find({"thread_id": payload.thread_id}, {"_id": 0}).to_list(50)

    # persist user message
    user_msg = {
        "id": str(uuid.uuid4()),
        "thread_id": payload.thread_id,
        "role": "user",
        "text": payload.message,
        "created_at": now_iso(),
    }
    await db.messages.insert_one(dict(user_msg))

    # auto-title thread if it's the first message
    if len(history) == 0 and (thread.get("title") in (None, "", "New Conversation")):
        try:
            title = await llm_service.suggest_thread_title(payload.message)
            await db.threads.update_one({"id": payload.thread_id}, {"$set": {"title": title}})
        except Exception as e:
            logger.warning(f"title gen failed: {e}")

    async def event_generator():
        collected = []
        tools_used = []
        try:
            async for ev in llm_service.stream_reply(
                session_id=payload.thread_id,
                user_text=payload.message,
                employee=employee,
                memories=memories,
                history=history,
                documents=documents,
                use_web_search=payload.web_search,
            ):
                if ev["type"] == "delta":
                    collected.append(ev["content"])
                    yield f"data: {json.dumps({'type': 'delta', 'content': ev['content']})}\n\n"
                elif ev["type"] == "tool":
                    tools_used.append(ev["name"])
                    yield f"data: {json.dumps({'type': 'tool', 'name': ev['name']})}\n\n"
            reply = "".join(collected)
            assistant_msg = {
                "id": str(uuid.uuid4()),
                "thread_id": payload.thread_id,
                "role": "assistant",
                "text": reply,
                "tools_used": tools_used,
                "created_at": now_iso(),
            }
            await db.messages.insert_one(dict(assistant_msg))
            await db.threads.update_one(
                {"id": payload.thread_id}, {"$set": {"updated_at": now_iso()}}
            )
            yield f"data: {json.dumps({'type': 'done', 'message_id': assistant_msg['id'], 'tools_used': tools_used})}\n\n"
        except Exception as e:
            logger.exception("chat stream error")
            yield f"data: {json.dumps({'type': 'error', 'error': str(e)})}\n\n"

    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no", "Connection": "keep-alive"},
    )


# ----------------------------- Memories -----------------------------
@api_router.get("/memories")
async def list_memories():
    return await db.memories.find({}, {"_id": 0}).sort("created_at", -1).to_list(500)


@api_router.post("/memories")
async def create_memory(payload: MemoryIn):
    doc = {
        "id": str(uuid.uuid4()),
        "content": payload.content,
        "category": payload.category or "General",
        "created_at": now_iso(),
    }
    await db.memories.insert_one(dict(doc))
    return clean(doc)


@api_router.patch("/memories/{memory_id}")
async def update_memory(memory_id: str, payload: MemoryUpdate):
    update = {k: v for k, v in payload.model_dump().items() if v is not None}
    if not update:
        raise HTTPException(400, "Nothing to update")
    res = await db.memories.update_one({"id": memory_id}, {"$set": update})
    if res.matched_count == 0:
        raise HTTPException(404, "Memory not found")
    return clean(await db.memories.find_one({"id": memory_id}))


@api_router.delete("/memories/{memory_id}")
async def delete_memory(memory_id: str):
    await db.memories.delete_one({"id": memory_id})
    return {"ok": True}


@api_router.post("/threads/{thread_id}/extract-memory")
async def extract_memory(thread_id: str):
    employee = await db.employee.find_one({"_id_key": "singleton"})
    history = await db.messages.find({"thread_id": thread_id}, {"_id": 0}).sort("created_at", 1).to_list(2000)
    if not history:
        return {"added": [], "message": "No conversation to learn from yet."}
    facts = await llm_service.generate_memory_from_thread(history, clean(dict(employee)) if employee else {})
    added = []
    for f in facts:
        exists = await db.memories.find_one({"content": f})
        if exists:
            continue
        doc = {"id": str(uuid.uuid4()), "content": f, "category": "Learned", "created_at": now_iso()}
        await db.memories.insert_one(dict(doc))
        added.append(clean(doc))
    return {"added": added, "message": f"Learned {len(added)} new fact(s)."}


# ----------------------------- Documents -----------------------------
@api_router.post("/threads/{thread_id}/documents")
async def upload_document(thread_id: str, file: UploadFile = File(...)):
    thread = await db.threads.find_one({"id": thread_id})
    if not thread:
        raise HTTPException(404, "Thread not found")
    kind = document_service.detect_kind(file.filename, file.content_type)
    if not kind:
        raise HTTPException(400, "Unsupported file type. Use PDF, DOCX, TXT or MD.")
    data = await file.read()
    if len(data) > 15 * 1024 * 1024:
        raise HTTPException(400, "File too large (max 15MB).")
    try:
        text = document_service.extract_text(kind, data)
    except Exception as e:
        raise HTTPException(400, f"Could not read file: {e}")
    if not text:
        raise HTTPException(400, "No readable text found in the document.")
    doc = {
        "id": str(uuid.uuid4()),
        "thread_id": thread_id,
        "name": file.filename,
        "kind": kind,
        "size": len(data),
        "text": text,
        "char_count": len(text),
        "created_at": now_iso(),
    }
    await db.documents.insert_one(dict(doc))
    out = clean(dict(doc))
    out.pop("text", None)  # don't send full text to client list
    return out


@api_router.get("/threads/{thread_id}/documents")
async def list_documents(thread_id: str):
    docs = await db.documents.find({"thread_id": thread_id}, {"_id": 0, "text": 0}).sort("created_at", -1).to_list(100)
    return docs


@api_router.delete("/documents/{document_id}")
async def delete_document(document_id: str):
    await db.documents.delete_one({"id": document_id})
    return {"ok": True}


# ----------------------------- Tasks -----------------------------
@api_router.get("/tasks")
async def list_tasks(thread_id: Optional[str] = None):
    q = {"thread_id": thread_id} if thread_id else {}
    return await db.tasks.find(q, {"_id": 0}).sort("created_at", -1).to_list(1000)


@api_router.post("/tasks")
async def create_task(payload: TaskIn):
    doc = payload.model_dump()
    doc["id"] = str(uuid.uuid4())
    doc["created_at"] = now_iso()
    doc["updated_at"] = now_iso()
    await db.tasks.insert_one(dict(doc))
    return clean(doc)


@api_router.patch("/tasks/{task_id}")
async def update_task(task_id: str, payload: TaskUpdate):
    update = {k: v for k, v in payload.model_dump().items() if v is not None}
    if not update:
        raise HTTPException(400, "Nothing to update")
    update["updated_at"] = now_iso()
    res = await db.tasks.update_one({"id": task_id}, {"$set": update})
    if res.matched_count == 0:
        raise HTTPException(404, "Task not found")
    return clean(await db.tasks.find_one({"id": task_id}))


@api_router.delete("/tasks/{task_id}")
async def delete_task(task_id: str):
    await db.tasks.delete_one({"id": task_id})
    return {"ok": True}


@api_router.get("/")
async def root():
    return {"message": "Digital Employee API is running"}


app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
