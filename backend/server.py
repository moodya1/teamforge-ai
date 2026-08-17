from fastapi import FastAPI, APIRouter, HTTPException, UploadFile, File
from fastapi.responses import StreamingResponse
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import json
import asyncio
import logging
from pathlib import Path
from pydantic import BaseModel
from typing import List, Optional
import uuid
from datetime import datetime, timezone

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

import llm_service
import document_service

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
    briefing_enabled: bool = False
    briefing_time: Optional[str] = "08:00"  # HH:MM server time
    briefing_instructions: Optional[str] = ""
    briefing_post_enabled: bool = False
    briefing_thread_id: Optional[str] = None
    voice_name: Optional[str] = ""
    voice_pitch: float = 1.0
    voice_rate: float = 1.0


class EmployeeUpdate(BaseModel):
    name: Optional[str] = None
    role: Optional[str] = None
    tone: Optional[str] = None
    expertise: Optional[List[str]] = None
    company: Optional[str] = None
    instructions: Optional[str] = None
    avatar: Optional[str] = None
    briefing_enabled: Optional[bool] = None
    briefing_time: Optional[str] = None
    briefing_instructions: Optional[str] = None
    briefing_post_enabled: Optional[bool] = None
    briefing_thread_id: Optional[str] = None
    voice_name: Optional[str] = None
    voice_pitch: Optional[float] = None
    voice_rate: Optional[float] = None


class ThreadIn(BaseModel):
    employee_id: str
    title: Optional[str] = "New Conversation"


class ThreadUpdate(BaseModel):
    title: str


class ChatIn(BaseModel):
    thread_id: str
    message: str
    web_search: bool = True
    responder_employee_id: Optional[str] = None


class MemoryIn(BaseModel):
    content: str
    category: Optional[str] = "General"


class MemoryUpdate(BaseModel):
    content: Optional[str] = None
    category: Optional[str] = None


class TaskIn(BaseModel):
    title: str
    description: Optional[str] = ""
    status: str = "todo"
    employee_id: Optional[str] = None
    thread_id: Optional[str] = None
    due_date: Optional[str] = None


class TaskUpdate(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    status: Optional[str] = None
    due_date: Optional[str] = None


# ----------------------------- Migration -----------------------------
async def migrate_singleton_employee():
    """Migrate the old singleton employee to the employees collection."""
    count = await db.employees.count_documents({})
    if count > 0:
        return
    old = await db.employee.find_one({"_id_key": "singleton"})
    if old:
        old = clean(dict(old))
        old.pop("_id_key", None)
        emp_id = old.get("id") or str(uuid.uuid4())
        old["id"] = emp_id
        old.setdefault("briefing_enabled", False)
        old.setdefault("briefing_time", "08:00")
        old.setdefault("briefing_instructions", "")
        old.setdefault("created_at", now_iso())
        old["updated_at"] = now_iso()
        await db.employees.insert_one(dict(old))
        # attach orphan threads/tasks to this employee
        await db.threads.update_many({"employee_id": {"$exists": False}}, {"$set": {"employee_id": emp_id}})
        await db.tasks.update_many({"employee_id": {"$exists": False}}, {"$set": {"employee_id": emp_id}})
        logger.info(f"Migrated singleton employee -> {emp_id}")


# ----------------------------- Employees -----------------------------
@api_router.get("/employees")
async def list_employees():
    return await db.employees.find({}, {"_id": 0}).sort("created_at", 1).to_list(100)


@api_router.post("/employees")
async def create_employee(payload: EmployeeIn):
    doc = payload.model_dump()
    doc["id"] = str(uuid.uuid4())
    doc["created_at"] = now_iso()
    doc["updated_at"] = now_iso()
    await db.employees.insert_one(dict(doc))
    return clean(doc)


@api_router.get("/employees/{employee_id}")
async def get_employee(employee_id: str):
    emp = await db.employees.find_one({"id": employee_id}, {"_id": 0})
    if not emp:
        raise HTTPException(404, "Employee not found")
    return emp


@api_router.patch("/employees/{employee_id}")
async def update_employee(employee_id: str, payload: EmployeeUpdate):
    update = {k: v for k, v in payload.model_dump().items() if v is not None}
    if not update:
        raise HTTPException(400, "Nothing to update")
    update["updated_at"] = now_iso()
    res = await db.employees.update_one({"id": employee_id}, {"$set": update})
    if res.matched_count == 0:
        raise HTTPException(404, "Employee not found")
    return clean(await db.employees.find_one({"id": employee_id}))


@api_router.delete("/employees/{employee_id}")
async def delete_employee(employee_id: str):
    total = await db.employees.count_documents({})
    if total <= 1:
        raise HTTPException(400, "You must keep at least one employee.")
    await db.employees.delete_one({"id": employee_id})
    threads = await db.threads.find({"employee_id": employee_id}).to_list(1000)
    tids = [t["id"] for t in threads]
    await db.threads.delete_many({"employee_id": employee_id})
    await db.tasks.delete_many({"employee_id": employee_id})
    await db.briefings.delete_many({"employee_id": employee_id})
    if tids:
        await db.messages.delete_many({"thread_id": {"$in": tids}})
        await db.documents.delete_many({"thread_id": {"$in": tids}})
    return {"ok": True}


# ----------------------------- Threads -----------------------------
@api_router.get("/threads")
async def list_threads(employee_id: Optional[str] = None):
    q = {"employee_id": employee_id} if employee_id else {}
    return await db.threads.find(q, {"_id": 0}).sort("updated_at", -1).to_list(500)


@api_router.post("/threads")
async def create_thread(payload: ThreadIn):
    doc = {
        "id": str(uuid.uuid4()),
        "employee_id": payload.employee_id,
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
    return await db.messages.find({"thread_id": thread_id}, {"_id": 0}).sort("created_at", 1).to_list(2000)


# ----------------------------- Chat (SSE) -----------------------------
@api_router.post("/chat")
async def chat(payload: ChatIn):
    thread = await db.threads.find_one({"id": payload.thread_id})
    if not thread:
        raise HTTPException(404, "Thread not found")

    employee = await db.employees.find_one({"id": thread.get("employee_id")})
    if not employee:
        raise HTTPException(400, "Employee for this thread not found")
    employee = clean(dict(employee))

    # Handoff: allow a different teammate to answer in this thread
    responder = employee
    if payload.responder_employee_id and payload.responder_employee_id != employee.get("id"):
        r = await db.employees.find_one({"id": payload.responder_employee_id})
        if r:
            responder = clean(dict(r))

    memories = await db.memories.find({}, {"_id": 0}).to_list(200)
    history = await db.messages.find({"thread_id": payload.thread_id}, {"_id": 0}).sort("created_at", 1).to_list(2000)
    thread_docs = await db.documents.find({"thread_id": payload.thread_id}, {"_id": 0}).to_list(50)
    library_docs = await db.documents.find({"scope": "library"}, {"_id": 0}).to_list(50)
    documents = library_docs + thread_docs

    user_msg = {
        "id": str(uuid.uuid4()),
        "thread_id": payload.thread_id,
        "role": "user",
        "text": payload.message,
        "created_at": now_iso(),
    }
    await db.messages.insert_one(dict(user_msg))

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
            responder_ctx = dict(responder)
            if responder.get("id") != employee.get("id"):
                note = (
                    f"\n\n[TEAM HANDOFF] You ({responder.get('name')}, {responder.get('role')}) "
                    f"have been brought into a conversation that {employee.get('name')} "
                    f"({employee.get('role')}) has been handling. Review the history above and "
                    "contribute your expertise directly. Briefly acknowledge you're stepping in."
                )
                responder_ctx["instructions"] = (responder_ctx.get("instructions") or "") + note
            async for ev in llm_service.stream_reply(
                session_id=payload.thread_id,
                user_text=payload.message,
                employee=responder_ctx,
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
                "employee_id": responder.get("id"),
                "employee_name": responder.get("name"),
                "employee_avatar": responder.get("avatar"),
                "created_at": now_iso(),
            }
            await db.messages.insert_one(dict(assistant_msg))
            await db.threads.update_one({"id": payload.thread_id}, {"$set": {"updated_at": now_iso()}})
            yield f"data: {json.dumps({'type': 'done', 'message_id': assistant_msg['id'], 'tools_used': tools_used, 'employee_id': responder.get('id'), 'employee_name': responder.get('name'), 'employee_avatar': responder.get('avatar')})}\n\n"
        except Exception as e:
            logger.exception("chat stream error")
            yield f"data: {json.dumps({'type': 'error', 'error': str(e)})}\n\n"

    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no", "Connection": "keep-alive"},
    )


# ----------------------------- Memories (shared across team) -----------------------------
@api_router.get("/memories")
async def list_memories():
    return await db.memories.find({}, {"_id": 0}).sort("created_at", -1).to_list(500)


@api_router.post("/memories")
async def create_memory(payload: MemoryIn):
    doc = {"id": str(uuid.uuid4()), "content": payload.content, "category": payload.category or "General", "created_at": now_iso()}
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
    thread = await db.threads.find_one({"id": thread_id})
    employee = await db.employees.find_one({"id": thread.get("employee_id")}) if thread else None
    history = await db.messages.find({"thread_id": thread_id}, {"_id": 0}).sort("created_at", 1).to_list(2000)
    if not history:
        return {"added": [], "message": "No conversation to learn from yet."}
    facts = await llm_service.generate_memory_from_thread(history, clean(dict(employee)) if employee else {})
    added = []
    for f in facts:
        if await db.memories.find_one({"content": f}):
            continue
        doc = {"id": str(uuid.uuid4()), "content": f, "category": "Learned", "created_at": now_iso()}
        await db.memories.insert_one(dict(doc))
        added.append(clean(doc))
    return {"added": added, "message": f"Learned {len(added)} new fact(s)."}


# ----------------------------- Documents -----------------------------
async def _store_document(data: bytes, filename: str, content_type, thread_id=None, scope="thread"):
    kind = document_service.detect_kind(filename, content_type)
    if not kind:
        raise HTTPException(400, "Unsupported file type. Use PDF, DOCX, TXT or MD.")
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
        "scope": scope,
        "name": filename,
        "kind": kind,
        "size": len(data),
        "text": text,
        "char_count": len(text),
        "created_at": now_iso(),
    }
    await db.documents.insert_one(dict(doc))
    out = clean(dict(doc))
    out.pop("text", None)
    return out


@api_router.post("/threads/{thread_id}/documents")
async def upload_document(thread_id: str, file: UploadFile = File(...)):
    if not await db.threads.find_one({"id": thread_id}):
        raise HTTPException(404, "Thread not found")
    data = await file.read()
    return await _store_document(data, file.filename, file.content_type, thread_id=thread_id, scope="thread")


@api_router.get("/threads/{thread_id}/documents")
async def list_documents(thread_id: str):
    return await db.documents.find({"thread_id": thread_id, "scope": "thread"}, {"_id": 0, "text": 0}).sort("created_at", -1).to_list(100)


@api_router.post("/library/documents")
async def upload_library_document(file: UploadFile = File(...)):
    data = await file.read()
    return await _store_document(data, file.filename, file.content_type, thread_id=None, scope="library")


@api_router.get("/library/documents")
async def list_library_documents():
    return await db.documents.find({"scope": "library"}, {"_id": 0, "text": 0}).sort("created_at", -1).to_list(200)


@api_router.delete("/documents/{document_id}")
async def delete_document(document_id: str):
    await db.documents.delete_one({"id": document_id})
    return {"ok": True}


# ----------------------------- Tasks (per employee) -----------------------------
@api_router.get("/tasks")
async def list_tasks(employee_id: Optional[str] = None, thread_id: Optional[str] = None):
    q = {}
    if employee_id:
        q["employee_id"] = employee_id
    if thread_id:
        q["thread_id"] = thread_id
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


# ----------------------------- Briefings -----------------------------
async def _run_briefing_for(employee: dict) -> dict:
    memories = await db.memories.find({}, {"_id": 0}).to_list(200)
    tasks = await db.tasks.find({"employee_id": employee["id"]}, {"_id": 0}).to_list(1000)
    content = await llm_service.generate_briefing(employee, memories, tasks, use_web_search=True)
    doc = {
        "id": str(uuid.uuid4()),
        "employee_id": employee["id"],
        "content": content,
        "read": False,
        "created_at": now_iso(),
    }
    await db.briefings.insert_one(dict(doc))

    # Optionally deliver into a conversation thread
    if employee.get("briefing_post_enabled"):
        thread_id = employee.get("briefing_thread_id")
        thread = await db.threads.find_one({"id": thread_id}) if thread_id else None
        if not thread:
            thread = {
                "id": str(uuid.uuid4()),
                "employee_id": employee["id"],
                "title": "\u2600\ufe0f Daily Briefings",
                "created_at": now_iso(),
                "updated_at": now_iso(),
            }
            await db.threads.insert_one(dict(thread))
            await db.employees.update_one({"id": employee["id"]}, {"$set": {"briefing_thread_id": thread["id"]}})
        await db.messages.insert_one({
            "id": str(uuid.uuid4()),
            "thread_id": thread["id"],
            "role": "assistant",
            "text": f"**Daily Briefing** \u2014 {datetime.now(timezone.utc).strftime('%b %d, %Y')}\n\n{content}",
            "tools_used": [],
            "employee_id": employee["id"],
            "employee_name": employee.get("name"),
            "employee_avatar": employee.get("avatar"),
            "created_at": now_iso(),
        })
        await db.threads.update_one({"id": thread["id"]}, {"$set": {"updated_at": now_iso()}})
        doc["posted_thread_id"] = thread["id"]

    return clean(doc)


@api_router.get("/employees/{employee_id}/briefings")
async def list_briefings(employee_id: str):
    return await db.briefings.find({"employee_id": employee_id}, {"_id": 0}).sort("created_at", -1).to_list(100)


@api_router.post("/employees/{employee_id}/briefings/run")
async def run_briefing(employee_id: str):
    employee = await db.employees.find_one({"id": employee_id})
    if not employee:
        raise HTTPException(404, "Employee not found")
    return await _run_briefing_for(clean(dict(employee)))


@api_router.patch("/briefings/{briefing_id}/read")
async def mark_briefing_read(briefing_id: str):
    await db.briefings.update_one({"id": briefing_id}, {"$set": {"read": True}})
    return {"ok": True}


@api_router.delete("/briefings/{briefing_id}")
async def delete_briefing(briefing_id: str):
    await db.briefings.delete_one({"id": briefing_id})
    return {"ok": True}


# ----------------------------- Scheduler loop -----------------------------
_scheduler_task = None


async def briefing_scheduler():
    """Every 60s, fire briefings for employees whose briefing_time matches now (once/day)."""
    await asyncio.sleep(10)
    while True:
        try:
            now = datetime.now(timezone.utc)
            hhmm = now.strftime("%H:%M")
            today = now.strftime("%Y-%m-%d")
            emps = await db.employees.find({"briefing_enabled": True}).to_list(200)
            for emp in emps:
                if (emp.get("briefing_time") or "08:00") != hhmm:
                    continue
                if emp.get("last_briefing_date") == today:
                    continue
                await db.employees.update_one({"id": emp["id"]}, {"$set": {"last_briefing_date": today}})
                try:
                    await _run_briefing_for(clean(dict(emp)))
                    logger.info(f"Auto briefing generated for {emp.get('name')}")
                except Exception as e:
                    logger.warning(f"auto briefing failed: {e}")
        except Exception as e:
            logger.warning(f"scheduler error: {e}")
        await asyncio.sleep(60)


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


@app.on_event("startup")
async def on_startup():
    global _scheduler_task
    await migrate_singleton_employee()
    _scheduler_task = asyncio.create_task(briefing_scheduler())
    logger.info("Startup complete; briefing scheduler running.")


@app.on_event("shutdown")
async def shutdown_db_client():
    global _scheduler_task
    if _scheduler_task:
        _scheduler_task.cancel()
    client.close()
