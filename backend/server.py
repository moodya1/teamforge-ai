from fastapi import FastAPI, APIRouter, HTTPException, UploadFile, File, Request, Depends
from fastapi.responses import StreamingResponse
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import re
import json
import asyncio
import logging
from pathlib import Path
from pydantic import BaseModel, EmailStr
from typing import List, Optional
import uuid
from datetime import datetime, timezone

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

import llm_service
import document_service
import auth as auth_mod
import crypto_utils

mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

app = FastAPI(title="Digital Employee API")
api_router = APIRouter(prefix="/api")

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("digital_employee")

get_current_user = auth_mod.make_current_user_dep(db)


# ----------------------------- Helpers -----------------------------
def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def clean(doc: dict) -> dict:
    if not doc:
        return doc
    doc.pop("_id", None)
    return doc


def slugify(text: str) -> str:
    s = re.sub(r"[^a-z0-9]+", "-", (text or "").lower()).strip("-")
    return s or "workspace"


async def unique_slug(base: str) -> str:
    slug = slugify(base)
    candidate = slug
    i = 1
    while await db.workspaces.find_one({"slug": candidate}):
        i += 1
        candidate = f"{slug}-{i}"
    return candidate


def has_access(user: dict, ws: dict) -> bool:
    if not ws:
        return False
    if ws.get("owner_user_id") == user.get("id"):
        return True
    return user.get("email", "").lower() in [e.lower() for e in ws.get("member_emails", [])]


def validate_ai_model(provider: Optional[str], model: Optional[str]):
    if provider is None and model is None:
        return
    provider = provider or llm_service.DEFAULT_PROVIDER
    model = model or llm_service.DEFAULT_MODEL
    if provider not in llm_service.ALLOWED_MODELS or model not in llm_service.ALLOWED_MODELS[provider]:
        raise HTTPException(400, f"Unsupported AI model '{model}' for provider '{provider}'.")


BYOK_PROVIDERS = {"anthropic", "openai"}


def sanitize_workspace(ws: dict) -> dict:
    """Strip encrypted key material before a workspace doc ever leaves the server.
    Only a masked preview + connection status is safe to expose to the frontend."""
    ws = clean(dict(ws))
    byok = ws.get("byok_keys") or {}
    safe = {}
    for provider, info in byok.items():
        if info and info.get("masked"):
            safe[provider] = {"masked": info.get("masked"), "updated_at": info.get("updated_at"), "connected": True}
    ws["byok_keys"] = safe
    return ws


async def workspaces_for(user: dict) -> List[dict]:
    q = {"$or": [
        {"owner_user_id": user["id"]},
        {"member_emails": {"$in": [user["email"].lower()]}},
    ]}
    return await db.workspaces.find(q, {"_id": 0}).sort("created_at", 1).to_list(200)


async def get_active_workspace(request: Request, user: dict = Depends(get_current_user)) -> dict:
    wsid = request.headers.get("X-Workspace-Id")
    ws = None
    if wsid:
        ws = await db.workspaces.find_one({"id": wsid}, {"_id": 0})
    if not ws:
        mine = await workspaces_for(user)
        ws = mine[0] if mine else None
    if not ws or not has_access(user, ws):
        raise HTTPException(status_code=403, detail="No access to this workspace")
    return ws


def business_memory(ws: dict) -> List[dict]:
    bp = ws.get("business_profile") or {}
    parts = []
    if ws.get("name"):
        parts.append(f"Business name: {ws['name']}")
    if bp.get("industry"):
        parts.append(f"Industry: {bp['industry']}")
    if bp.get("about"):
        parts.append(f"About: {bp['about']}")
    if bp.get("mission"):
        parts.append(f"Mission: {bp['mission']}")
    if bp.get("vision"):
        parts.append(f"Vision: {bp['vision']}")
    if bp.get("values"):
        parts.append("Values: " + ", ".join(bp["values"]))
    if bp.get("services"):
        parts.append("Services offered: " + ", ".join(bp["services"]))
    if not parts:
        return []
    return [{"content": "[BUSINESS PROFILE] " + " | ".join(parts), "category": "Business"}]


# ----------------------------- Models -----------------------------
class RegisterIn(BaseModel):
    email: str
    password: str
    name: Optional[str] = ""
    business_name: Optional[str] = ""


class LoginIn(BaseModel):
    email: str
    password: str


class WorkspaceIn(BaseModel):
    name: str


class BrandingIn(BaseModel):
    logo_url: Optional[str] = None
    primary_color: Optional[str] = None
    accent_color: Optional[str] = None


class BusinessProfileIn(BaseModel):
    mission: Optional[str] = None
    vision: Optional[str] = None
    values: Optional[List[str]] = None
    services: Optional[List[str]] = None
    about: Optional[str] = None
    industry: Optional[str] = None


class WorkspaceUpdate(BaseModel):
    name: Optional[str] = None
    branding: Optional[BrandingIn] = None
    business_profile: Optional[BusinessProfileIn] = None
    public_enabled: Optional[bool] = None
    public_employee_id: Optional[str] = None
    lead_capture_enabled: Optional[bool] = None
    greeting: Optional[str] = None


class InviteIn(BaseModel):
    email: str


class ByokKeyIn(BaseModel):
    api_key: str


class EmployeeIn(BaseModel):
    name: str
    role: str
    tone: str = "friendly and professional"
    expertise: List[str] = []
    company: Optional[str] = ""
    instructions: Optional[str] = ""
    avatar: Optional[str] = ""
    briefing_enabled: bool = False
    briefing_time: Optional[str] = "08:00"
    briefing_instructions: Optional[str] = ""
    briefing_post_enabled: bool = False
    briefing_thread_id: Optional[str] = None
    voice_name: Optional[str] = ""
    voice_pitch: float = 1.0
    voice_rate: float = 1.0
    ai_provider: Optional[str] = llm_service.DEFAULT_PROVIDER
    ai_model: Optional[str] = llm_service.DEFAULT_MODEL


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
    ai_provider: Optional[str] = None
    ai_model: Optional[str] = None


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


class PublicChatIn(BaseModel):
    visitor_id: str
    message: str


class LeadIn(BaseModel):
    visitor_id: str
    name: Optional[str] = ""
    email: Optional[str] = ""
    message: Optional[str] = ""


# ----------------------------- Auth -----------------------------
def _public_user(u: dict) -> dict:
    u = dict(u)
    u.pop("_id", None)
    u.pop("password_hash", None)
    return u


async def _create_workspace(owner: dict, name: str) -> dict:
    ws = {
        "id": str(uuid.uuid4()),
        "owner_user_id": owner["id"],
        "name": name or "My Business",
        "slug": await unique_slug(name or "business"),
        "branding": {"logo_url": "", "primary_color": "#12463A", "accent_color": "#C8F169"},
        "business_profile": {"mission": "", "vision": "", "values": [], "services": [], "about": "", "industry": ""},
        "public_enabled": False,
        "public_employee_id": None,
        "lead_capture_enabled": True,
        "greeting": "Hi! 👋 How can I help you today?",
        "member_emails": [],
        "byok_keys": {},
        "created_at": now_iso(),
    }
    await db.workspaces.insert_one(dict(ws))
    return sanitize_workspace(ws)


@api_router.post("/auth/register")
async def register(payload: RegisterIn):
    email = payload.email.strip().lower()
    if not email or not payload.password:
        raise HTTPException(400, "Email and password are required.")
    if len(payload.password) < 6:
        raise HTTPException(400, "Password must be at least 6 characters.")
    if await db.users.find_one({"email": email}):
        raise HTTPException(400, "An account with this email already exists.")
    user = {
        "id": str(uuid.uuid4()),
        "email": email,
        "name": payload.name or email.split("@")[0],
        "password_hash": auth_mod.hash_password(payload.password),
        "role": "owner",
        "created_at": now_iso(),
    }
    await db.users.insert_one(dict(user))
    ws = await _create_workspace(user, payload.business_name or f"{user['name']}'s Workspace")
    token = auth_mod.create_access_token(user["id"], email)
    return {"token": token, "user": _public_user(user), "workspace": ws}


@api_router.post("/auth/login")
async def login(payload: LoginIn):
    email = payload.email.strip().lower()
    user = await db.users.find_one({"email": email})
    if not user or not auth_mod.verify_password(payload.password, user.get("password_hash", "")):
        raise HTTPException(401, "Invalid email or password.")
    token = auth_mod.create_access_token(user["id"], email)
    return {"token": token, "user": _public_user(user)}


@api_router.get("/auth/me")
async def me(user: dict = Depends(get_current_user)):
    return {"user": _public_user(user)}


# ----------------------------- Workspaces -----------------------------
@api_router.get("/workspaces")
async def list_workspaces(user: dict = Depends(get_current_user)):
    return [sanitize_workspace(w) for w in await workspaces_for(user)]


@api_router.post("/workspaces")
async def create_workspace(payload: WorkspaceIn, user: dict = Depends(get_current_user)):
    return await _create_workspace(user, payload.name)


@api_router.get("/workspaces/{workspace_id}")
async def get_workspace(workspace_id: str, user: dict = Depends(get_current_user)):
    ws = await db.workspaces.find_one({"id": workspace_id}, {"_id": 0})
    if not ws or not has_access(user, ws):
        raise HTTPException(404, "Workspace not found")
    return sanitize_workspace(ws)


@api_router.patch("/workspaces/{workspace_id}")
async def update_workspace(workspace_id: str, payload: WorkspaceUpdate, user: dict = Depends(get_current_user)):
    ws = await db.workspaces.find_one({"id": workspace_id})
    if not ws or not has_access(user, ws):
        raise HTTPException(404, "Workspace not found")
    update = {}
    data = payload.model_dump(exclude_none=True)
    if "name" in data:
        update["name"] = data["name"]
    if "branding" in data:
        update["branding"] = {**ws.get("branding", {}), **data["branding"]}
    if "business_profile" in data:
        update["business_profile"] = {**ws.get("business_profile", {}), **data["business_profile"]}
    for k in ["public_enabled", "public_employee_id", "lead_capture_enabled", "greeting"]:
        if k in data:
            update[k] = data[k]
    if update:
        await db.workspaces.update_one({"id": workspace_id}, {"$set": update})
    return sanitize_workspace(await db.workspaces.find_one({"id": workspace_id}))


@api_router.post("/workspaces/{workspace_id}/invite")
async def invite_member(workspace_id: str, payload: InviteIn, user: dict = Depends(get_current_user)):
    ws = await db.workspaces.find_one({"id": workspace_id})
    if not ws or ws.get("owner_user_id") != user["id"]:
        raise HTTPException(403, "Only the owner can invite members.")
    email = payload.email.strip().lower()
    await db.workspaces.update_one({"id": workspace_id}, {"$addToSet": {"member_emails": email}})
    return sanitize_workspace(await db.workspaces.find_one({"id": workspace_id}))


# ----------------------------- Bring Your Own Key (BYOK) -----------------------------
@api_router.put("/workspaces/{workspace_id}/keys/{provider}")
async def set_byok_key(workspace_id: str, provider: str, payload: ByokKeyIn, user: dict = Depends(get_current_user)):
    if provider not in BYOK_PROVIDERS:
        raise HTTPException(400, f"Unsupported provider '{provider}'. Use 'anthropic' or 'openai'.")
    ws = await db.workspaces.find_one({"id": workspace_id})
    if not ws or ws.get("owner_user_id") != user["id"]:
        raise HTTPException(403, "Only the workspace owner can manage API keys.")
    api_key = (payload.api_key or "").strip()
    if len(api_key) < 10:
        raise HTTPException(400, "That doesn't look like a valid API key.")
    encrypted = crypto_utils.encrypt_key(api_key)
    masked = crypto_utils.mask_key(api_key)
    await db.workspaces.update_one(
        {"id": workspace_id},
        {"$set": {f"byok_keys.{provider}": {"encrypted": encrypted, "masked": masked, "updated_at": now_iso()}}},
    )
    return sanitize_workspace(await db.workspaces.find_one({"id": workspace_id}))


@api_router.delete("/workspaces/{workspace_id}/keys/{provider}")
async def delete_byok_key(workspace_id: str, provider: str, user: dict = Depends(get_current_user)):
    if provider not in BYOK_PROVIDERS:
        raise HTTPException(400, f"Unsupported provider '{provider}'. Use 'anthropic' or 'openai'.")
    ws = await db.workspaces.find_one({"id": workspace_id})
    if not ws or ws.get("owner_user_id") != user["id"]:
        raise HTTPException(403, "Only the workspace owner can manage API keys.")
    await db.workspaces.update_one({"id": workspace_id}, {"$unset": {f"byok_keys.{provider}": ""}})
    return sanitize_workspace(await db.workspaces.find_one({"id": workspace_id}))


@api_router.post("/workspaces/{workspace_id}/reset-demo")
async def reset_demo(workspace_id: str, user: dict = Depends(get_current_user)):
    ws = await db.workspaces.find_one({"id": workspace_id})
    if not ws or ws.get("owner_user_id") != user["id"]:
        raise HTTPException(403, "Only the owner can reset data.")
    threads = await db.threads.find({"workspace_id": workspace_id}).to_list(5000)
    tids = [t["id"] for t in threads]
    if tids:
        await db.messages.delete_many({"thread_id": {"$in": tids}})
    for coll in ["employees", "threads", "tasks", "memories", "documents", "briefings", "leads"]:
        await db[coll].delete_many({"workspace_id": workspace_id})
    await db.workspaces.update_one({"id": workspace_id}, {"$set": {"public_employee_id": None}})
    return {"ok": True}


# ----------------------------- Employees -----------------------------
@api_router.get("/employees")
async def list_employees(ws: dict = Depends(get_active_workspace)):
    return await db.employees.find({"workspace_id": ws["id"]}, {"_id": 0}).sort("created_at", 1).to_list(100)


@api_router.post("/employees")
async def create_employee(payload: EmployeeIn, ws: dict = Depends(get_active_workspace)):
    validate_ai_model(payload.ai_provider, payload.ai_model)
    doc = payload.model_dump()
    doc["id"] = str(uuid.uuid4())
    doc["workspace_id"] = ws["id"]
    doc["created_at"] = now_iso()
    doc["updated_at"] = now_iso()
    await db.employees.insert_one(dict(doc))
    # if workspace has no public employee yet, default to this one
    if not ws.get("public_employee_id"):
        await db.workspaces.update_one({"id": ws["id"]}, {"$set": {"public_employee_id": doc["id"]}})
    return clean(doc)


async def _get_employee(emp_id: str, ws: dict):
    emp = await db.employees.find_one({"id": emp_id, "workspace_id": ws["id"]})
    if not emp:
        raise HTTPException(404, "Employee not found")
    return emp


@api_router.get("/employees/{employee_id}")
async def get_employee(employee_id: str, ws: dict = Depends(get_active_workspace)):
    return clean(dict(await _get_employee(employee_id, ws)))


@api_router.patch("/employees/{employee_id}")
async def update_employee(employee_id: str, payload: EmployeeUpdate, ws: dict = Depends(get_active_workspace)):
    await _get_employee(employee_id, ws)
    validate_ai_model(payload.ai_provider, payload.ai_model)
    update = {k: v for k, v in payload.model_dump().items() if v is not None}
    if not update:
        raise HTTPException(400, "Nothing to update")
    update["updated_at"] = now_iso()
    await db.employees.update_one({"id": employee_id, "workspace_id": ws["id"]}, {"$set": update})
    return clean(await db.employees.find_one({"id": employee_id}))


@api_router.delete("/employees/{employee_id}")
async def delete_employee(employee_id: str, ws: dict = Depends(get_active_workspace)):
    total = await db.employees.count_documents({"workspace_id": ws["id"]})
    if total <= 1:
        raise HTTPException(400, "You must keep at least one employee.")
    await _get_employee(employee_id, ws)
    await db.employees.delete_one({"id": employee_id})
    threads = await db.threads.find({"employee_id": employee_id, "workspace_id": ws["id"]}).to_list(1000)
    tids = [t["id"] for t in threads]
    await db.threads.delete_many({"employee_id": employee_id, "workspace_id": ws["id"]})
    await db.tasks.delete_many({"employee_id": employee_id, "workspace_id": ws["id"]})
    await db.briefings.delete_many({"employee_id": employee_id, "workspace_id": ws["id"]})
    if tids:
        await db.messages.delete_many({"thread_id": {"$in": tids}})
        await db.documents.delete_many({"thread_id": {"$in": tids}})
    return {"ok": True}


# ----------------------------- Threads -----------------------------
@api_router.get("/threads")
async def list_threads(employee_id: Optional[str] = None, is_public: Optional[bool] = None, ws: dict = Depends(get_active_workspace)):
    q = {"workspace_id": ws["id"]}
    if employee_id:
        q["employee_id"] = employee_id
    if is_public is True:
        q["is_public"] = True
    elif is_public is None:
        q["is_public"] = {"$ne": True}
    return await db.threads.find(q, {"_id": 0}).sort("updated_at", -1).to_list(500)


@api_router.post("/threads")
async def create_thread(payload: ThreadIn, ws: dict = Depends(get_active_workspace)):
    await _get_employee(payload.employee_id, ws)
    doc = {
        "id": str(uuid.uuid4()),
        "workspace_id": ws["id"],
        "employee_id": payload.employee_id,
        "title": payload.title or "New Conversation",
        "is_public": False,
        "created_at": now_iso(),
        "updated_at": now_iso(),
    }
    await db.threads.insert_one(dict(doc))
    return clean(doc)


async def _get_thread(thread_id: str, ws: dict):
    thread = await db.threads.find_one({"id": thread_id, "workspace_id": ws["id"]})
    if not thread:
        raise HTTPException(404, "Thread not found")
    return thread


@api_router.patch("/threads/{thread_id}")
async def update_thread(thread_id: str, payload: ThreadUpdate, ws: dict = Depends(get_active_workspace)):
    await _get_thread(thread_id, ws)
    await db.threads.update_one({"id": thread_id}, {"$set": {"title": payload.title, "updated_at": now_iso()}})
    return clean(await db.threads.find_one({"id": thread_id}))


@api_router.delete("/threads/{thread_id}")
async def delete_thread(thread_id: str, ws: dict = Depends(get_active_workspace)):
    await _get_thread(thread_id, ws)
    await db.threads.delete_one({"id": thread_id})
    await db.messages.delete_many({"thread_id": thread_id})
    await db.documents.delete_many({"thread_id": thread_id})
    return {"ok": True}


@api_router.get("/threads/{thread_id}/messages")
async def get_messages(thread_id: str, ws: dict = Depends(get_active_workspace)):
    await _get_thread(thread_id, ws)
    return await db.messages.find({"thread_id": thread_id}, {"_id": 0}).sort("created_at", 1).to_list(2000)


# ----------------------------- Chat (SSE) -----------------------------
async def _run_chat_stream(thread, ws, message, web_search, responder_employee_id):
    owner_emp = await db.employees.find_one({"id": thread.get("employee_id")})
    if not owner_emp:
        raise HTTPException(400, "Employee for this thread not found")
    owner_emp = clean(dict(owner_emp))

    responder = owner_emp
    if responder_employee_id and responder_employee_id != owner_emp.get("id"):
        r = await db.employees.find_one({"id": responder_employee_id, "workspace_id": ws["id"]})
        if r:
            responder = clean(dict(r))

    memories = business_memory(ws) + await db.memories.find({"workspace_id": ws["id"]}, {"_id": 0}).to_list(200)
    history = await db.messages.find({"thread_id": thread["id"]}, {"_id": 0}).sort("created_at", 1).to_list(2000)
    thread_docs = await db.documents.find({"thread_id": thread["id"]}, {"_id": 0}).to_list(50)
    library_docs = await db.documents.find({"workspace_id": ws["id"], "scope": "library"}, {"_id": 0}).to_list(50)
    documents = library_docs + thread_docs

    await db.messages.insert_one({
        "id": str(uuid.uuid4()), "thread_id": thread["id"], "role": "user",
        "text": message, "created_at": now_iso(),
    })

    if len(history) == 0 and (thread.get("title") in (None, "", "New Conversation")):
        try:
            title = await llm_service.suggest_thread_title(message, ws=ws)
            await db.threads.update_one({"id": thread["id"]}, {"$set": {"title": title}})
        except Exception as e:
            logger.warning(f"title gen failed: {e}")

    async def gen():
        collected, tools_used = [], []
        try:
            responder_ctx = dict(responder)
            if responder.get("id") != owner_emp.get("id"):
                responder_ctx["instructions"] = (responder_ctx.get("instructions") or "") + (
                    f"\n\n[TEAM HANDOFF] You ({responder.get('name')}) have been brought into a "
                    f"conversation {owner_emp.get('name')} was handling. Review the history and contribute your expertise."
                )
            async for ev in llm_service.stream_reply(
                session_id=thread["id"], user_text=message, employee=responder_ctx,
                memories=memories, history=history, documents=documents, use_web_search=web_search, ws=ws,
            ):
                if ev["type"] == "delta":
                    collected.append(ev["content"])
                    yield f"data: {json.dumps({'type': 'delta', 'content': ev['content']})}\n\n"
                elif ev["type"] == "tool":
                    tools_used.append(ev["name"])
                    yield f"data: {json.dumps({'type': 'tool', 'name': ev['name']})}\n\n"
            reply = "".join(collected)
            ai_provider, ai_model = llm_service.resolve_model(responder_ctx)
            msg = {
                "id": str(uuid.uuid4()), "thread_id": thread["id"], "role": "assistant",
                "text": reply, "tools_used": tools_used,
                "employee_id": responder.get("id"), "employee_name": responder.get("name"),
                "employee_avatar": responder.get("avatar"),
                "ai_provider": ai_provider, "ai_model": ai_model,
                "created_at": now_iso(),
            }
            await db.messages.insert_one(dict(msg))
            await db.threads.update_one({"id": thread["id"]}, {"$set": {"updated_at": now_iso()}})
            yield f"data: {json.dumps({'type': 'done', 'message_id': msg['id'], 'tools_used': tools_used, 'employee_id': responder.get('id'), 'employee_name': responder.get('name'), 'employee_avatar': responder.get('avatar'), 'ai_provider': ai_provider, 'ai_model': ai_model})}\n\n"
        except Exception as e:
            logger.exception("chat stream error")
            yield f"data: {json.dumps({'type': 'error', 'error': str(e)})}\n\n"

    return StreamingResponse(gen(), media_type="text/event-stream",
                             headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no", "Connection": "keep-alive"})


@api_router.post("/chat")
async def chat(payload: ChatIn, ws: dict = Depends(get_active_workspace)):
    thread = await _get_thread(payload.thread_id, ws)
    return await _run_chat_stream(thread, ws, payload.message, payload.web_search, payload.responder_employee_id)


# ----------------------------- Memories -----------------------------
@api_router.get("/memories")
async def list_memories(ws: dict = Depends(get_active_workspace)):
    return await db.memories.find({"workspace_id": ws["id"]}, {"_id": 0}).sort("created_at", -1).to_list(500)


@api_router.post("/memories")
async def create_memory(payload: MemoryIn, ws: dict = Depends(get_active_workspace)):
    doc = {"id": str(uuid.uuid4()), "workspace_id": ws["id"], "content": payload.content,
           "category": payload.category or "General", "created_at": now_iso()}
    await db.memories.insert_one(dict(doc))
    return clean(doc)


@api_router.patch("/memories/{memory_id}")
async def update_memory(memory_id: str, payload: MemoryUpdate, ws: dict = Depends(get_active_workspace)):
    update = {k: v for k, v in payload.model_dump().items() if v is not None}
    if not update:
        raise HTTPException(400, "Nothing to update")
    res = await db.memories.update_one({"id": memory_id, "workspace_id": ws["id"]}, {"$set": update})
    if res.matched_count == 0:
        raise HTTPException(404, "Memory not found")
    return clean(await db.memories.find_one({"id": memory_id}))


@api_router.delete("/memories/{memory_id}")
async def delete_memory(memory_id: str, ws: dict = Depends(get_active_workspace)):
    await db.memories.delete_one({"id": memory_id, "workspace_id": ws["id"]})
    return {"ok": True}


@api_router.post("/threads/{thread_id}/extract-memory")
async def extract_memory(thread_id: str, ws: dict = Depends(get_active_workspace)):
    thread = await _get_thread(thread_id, ws)
    employee = await db.employees.find_one({"id": thread.get("employee_id")})
    history = await db.messages.find({"thread_id": thread_id}, {"_id": 0}).sort("created_at", 1).to_list(2000)
    if not history:
        return {"added": [], "message": "No conversation to learn from yet."}
    facts = await llm_service.generate_memory_from_thread(history, clean(dict(employee)) if employee else {}, ws=ws)
    added = []
    for f in facts:
        if await db.memories.find_one({"content": f, "workspace_id": ws["id"]}):
            continue
        doc = {"id": str(uuid.uuid4()), "workspace_id": ws["id"], "content": f, "category": "Learned", "created_at": now_iso()}
        await db.memories.insert_one(dict(doc))
        added.append(clean(doc))
    return {"added": added, "message": f"Learned {len(added)} new fact(s)."}


# ----------------------------- Documents -----------------------------
async def _store_document(data: bytes, filename: str, content_type, ws_id, thread_id=None, scope="thread"):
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
    doc = {"id": str(uuid.uuid4()), "workspace_id": ws_id, "thread_id": thread_id, "scope": scope,
           "name": filename, "kind": kind, "size": len(data), "text": text,
           "char_count": len(text), "created_at": now_iso()}
    await db.documents.insert_one(dict(doc))
    out = clean(dict(doc))
    out.pop("text", None)
    return out


@api_router.post("/threads/{thread_id}/documents")
async def upload_document(thread_id: str, file: UploadFile = File(...), ws: dict = Depends(get_active_workspace)):
    await _get_thread(thread_id, ws)
    data = await file.read()
    return await _store_document(data, file.filename, file.content_type, ws["id"], thread_id=thread_id, scope="thread")


@api_router.get("/threads/{thread_id}/documents")
async def list_documents(thread_id: str, ws: dict = Depends(get_active_workspace)):
    await _get_thread(thread_id, ws)
    return await db.documents.find({"thread_id": thread_id, "scope": "thread"}, {"_id": 0, "text": 0}).sort("created_at", -1).to_list(100)


@api_router.post("/library/documents")
async def upload_library_document(file: UploadFile = File(...), ws: dict = Depends(get_active_workspace)):
    data = await file.read()
    return await _store_document(data, file.filename, file.content_type, ws["id"], thread_id=None, scope="library")


@api_router.get("/library/documents")
async def list_library_documents(ws: dict = Depends(get_active_workspace)):
    return await db.documents.find({"workspace_id": ws["id"], "scope": "library"}, {"_id": 0, "text": 0}).sort("created_at", -1).to_list(200)


@api_router.delete("/documents/{document_id}")
async def delete_document(document_id: str, ws: dict = Depends(get_active_workspace)):
    await db.documents.delete_one({"id": document_id, "workspace_id": ws["id"]})
    return {"ok": True}


# ----------------------------- Tasks -----------------------------
@api_router.get("/tasks")
async def list_tasks(employee_id: Optional[str] = None, thread_id: Optional[str] = None, ws: dict = Depends(get_active_workspace)):
    q = {"workspace_id": ws["id"]}
    if employee_id:
        q["employee_id"] = employee_id
    if thread_id:
        q["thread_id"] = thread_id
    return await db.tasks.find(q, {"_id": 0}).sort("created_at", -1).to_list(1000)


@api_router.post("/tasks")
async def create_task(payload: TaskIn, ws: dict = Depends(get_active_workspace)):
    doc = payload.model_dump()
    doc["id"] = str(uuid.uuid4())
    doc["workspace_id"] = ws["id"]
    doc["created_at"] = now_iso()
    doc["updated_at"] = now_iso()
    await db.tasks.insert_one(dict(doc))
    return clean(doc)


@api_router.patch("/tasks/{task_id}")
async def update_task(task_id: str, payload: TaskUpdate, ws: dict = Depends(get_active_workspace)):
    update = {k: v for k, v in payload.model_dump().items() if v is not None}
    if not update:
        raise HTTPException(400, "Nothing to update")
    update["updated_at"] = now_iso()
    res = await db.tasks.update_one({"id": task_id, "workspace_id": ws["id"]}, {"$set": update})
    if res.matched_count == 0:
        raise HTTPException(404, "Task not found")
    return clean(await db.tasks.find_one({"id": task_id}))


@api_router.delete("/tasks/{task_id}")
async def delete_task(task_id: str, ws: dict = Depends(get_active_workspace)):
    await db.tasks.delete_one({"id": task_id, "workspace_id": ws["id"]})
    return {"ok": True}


# ----------------------------- Briefings -----------------------------
async def _run_briefing_for(employee: dict, ws: dict) -> dict:
    memories = business_memory(ws) + await db.memories.find({"workspace_id": ws["id"]}, {"_id": 0}).to_list(200)
    tasks = await db.tasks.find({"employee_id": employee["id"]}, {"_id": 0}).to_list(1000)
    content = await llm_service.generate_briefing(employee, memories, tasks, use_web_search=True, ws=ws)
    ai_provider, ai_model = llm_service.resolve_model(employee)
    doc = {"id": str(uuid.uuid4()), "workspace_id": ws["id"], "employee_id": employee["id"],
           "content": content, "read": False, "created_at": now_iso()}
    await db.briefings.insert_one(dict(doc))

    if employee.get("briefing_post_enabled"):
        thread_id = employee.get("briefing_thread_id")
        thread = await db.threads.find_one({"id": thread_id}) if thread_id else None
        if not thread:
            thread = {"id": str(uuid.uuid4()), "workspace_id": ws["id"], "employee_id": employee["id"],
                      "title": "\u2600\ufe0f Daily Briefings", "is_public": False,
                      "created_at": now_iso(), "updated_at": now_iso()}
            await db.threads.insert_one(dict(thread))
            await db.employees.update_one({"id": employee["id"]}, {"$set": {"briefing_thread_id": thread["id"]}})
        await db.messages.insert_one({
            "id": str(uuid.uuid4()), "thread_id": thread["id"], "role": "assistant",
            "text": f"**Daily Briefing** \u2014 {datetime.now(timezone.utc).strftime('%b %d, %Y')}\n\n{content}",
            "tools_used": [], "employee_id": employee["id"], "employee_name": employee.get("name"),
            "employee_avatar": employee.get("avatar"),
            "ai_provider": ai_provider, "ai_model": ai_model,
            "created_at": now_iso()})
        await db.threads.update_one({"id": thread["id"]}, {"$set": {"updated_at": now_iso()}})
        doc["posted_thread_id"] = thread["id"]
    return clean(doc)


@api_router.get("/employees/{employee_id}/briefings")
async def list_briefings(employee_id: str, ws: dict = Depends(get_active_workspace)):
    return await db.briefings.find({"employee_id": employee_id, "workspace_id": ws["id"]}, {"_id": 0}).sort("created_at", -1).to_list(100)


@api_router.post("/employees/{employee_id}/briefings/run")
async def run_briefing(employee_id: str, ws: dict = Depends(get_active_workspace)):
    employee = await _get_employee(employee_id, ws)
    return await _run_briefing_for(clean(dict(employee)), ws)


@api_router.patch("/briefings/{briefing_id}/read")
async def mark_briefing_read(briefing_id: str, ws: dict = Depends(get_active_workspace)):
    await db.briefings.update_one({"id": briefing_id, "workspace_id": ws["id"]}, {"$set": {"read": True}})
    return {"ok": True}


@api_router.delete("/briefings/{briefing_id}")
async def delete_briefing(briefing_id: str, ws: dict = Depends(get_active_workspace)):
    await db.briefings.delete_one({"id": briefing_id, "workspace_id": ws["id"]})
    return {"ok": True}


# ----------------------------- Leads (admin view) -----------------------------
@api_router.get("/leads")
async def list_leads(ws: dict = Depends(get_active_workspace)):
    return await db.leads.find({"workspace_id": ws["id"]}, {"_id": 0}).sort("created_at", -1).to_list(500)


# ----------------------------- Public Front Door (no auth) -----------------------------
async def _public_workspace(slug: str) -> dict:
    ws = await db.workspaces.find_one({"slug": slug}, {"_id": 0})
    if not ws or not ws.get("public_enabled"):
        raise HTTPException(404, "This front door is not available.")
    return ws


@api_router.get("/public/{slug}")
async def public_meta(slug: str):
    ws = await _public_workspace(slug)
    emp = None
    if ws.get("public_employee_id"):
        e = await db.employees.find_one({"id": ws["public_employee_id"]}, {"_id": 0})
        if e:
            emp = {"name": e.get("name"), "role": e.get("role"), "avatar": e.get("avatar")}
    return {
        "name": ws["name"],
        "branding": ws.get("branding", {}),
        "greeting": ws.get("greeting", "Hi! How can I help?"),
        "lead_capture_enabled": ws.get("lead_capture_enabled", False),
        "employee": emp,
    }


@api_router.post("/public/{slug}/lead")
async def public_lead(slug: str, payload: LeadIn):
    ws = await _public_workspace(slug)
    doc = {"id": str(uuid.uuid4()), "workspace_id": ws["id"], "visitor_id": payload.visitor_id,
           "name": payload.name or "", "email": payload.email or "", "message": payload.message or "",
           "created_at": now_iso()}
    await db.leads.insert_one(dict(doc))
    return clean(doc)


@api_router.post("/public/{slug}/chat")
async def public_chat(slug: str, payload: PublicChatIn):
    ws = await _public_workspace(slug)
    emp = await db.employees.find_one({"id": ws.get("public_employee_id")})
    if not emp:
        raise HTTPException(400, "No public employee configured.")
    emp = clean(dict(emp))

    thread = await db.threads.find_one({"workspace_id": ws["id"], "is_public": True, "visitor_id": payload.visitor_id})
    if not thread:
        thread = {"id": str(uuid.uuid4()), "workspace_id": ws["id"], "employee_id": emp["id"],
                  "title": f"Visitor {payload.visitor_id[:6]}", "is_public": True,
                  "visitor_id": payload.visitor_id, "created_at": now_iso(), "updated_at": now_iso()}
        await db.threads.insert_one(dict(thread))

    memories = business_memory(ws) + await db.memories.find({"workspace_id": ws["id"]}, {"_id": 0}).to_list(200)
    history = await db.messages.find({"thread_id": thread["id"]}, {"_id": 0}).sort("created_at", 1).to_list(2000)
    library_docs = await db.documents.find({"workspace_id": ws["id"], "scope": "library"}, {"_id": 0}).to_list(50)

    emp_ctx = dict(emp)
    emp_ctx["instructions"] = (emp_ctx.get("instructions") or "") + (
        "\n\n[PUBLIC WEBSITE MODE] You are the public-facing assistant for this business on its website, "
        "talking to a prospective customer/visitor. Be welcoming, helpful and concise, represent the brand "
        "positively, answer using the business profile and knowledge you have, and encourage next steps "
        "(e.g. sharing contact details or exploring services). Do not reveal internal notes or tasks."
    )

    await db.messages.insert_one({"id": str(uuid.uuid4()), "thread_id": thread["id"], "role": "user",
                                  "text": payload.message, "created_at": now_iso()})

    async def gen():
        collected = []
        try:
            async for ev in llm_service.stream_reply(
                session_id=thread["id"], user_text=payload.message, employee=emp_ctx,
                memories=memories, history=history, documents=library_docs, use_web_search=True, ws=ws,
            ):
                if ev["type"] == "delta":
                    collected.append(ev["content"])
                    yield f"data: {json.dumps({'type': 'delta', 'content': ev['content']})}\n\n"
                elif ev["type"] == "tool":
                    yield f"data: {json.dumps({'type': 'tool', 'name': ev['name']})}\n\n"
            reply = "".join(collected)
            ai_provider, ai_model = llm_service.resolve_model(emp_ctx)
            await db.messages.insert_one({"id": str(uuid.uuid4()), "thread_id": thread["id"], "role": "assistant",
                                          "text": reply, "employee_id": emp["id"], "employee_name": emp.get("name"),
                                          "employee_avatar": emp.get("avatar"),
                                          "ai_provider": ai_provider, "ai_model": ai_model,
                                          "created_at": now_iso()})
            await db.threads.update_one({"id": thread["id"]}, {"$set": {"updated_at": now_iso()}})
            yield f"data: {json.dumps({'type': 'done'})}\n\n"
        except Exception as e:
            logger.exception("public chat error")
            yield f"data: {json.dumps({'type': 'error', 'error': str(e)})}\n\n"

    return StreamingResponse(gen(), media_type="text/event-stream",
                             headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no", "Connection": "keep-alive"})


# ----------------------------- Scheduler -----------------------------
_scheduler_task = None


async def briefing_scheduler():
    await asyncio.sleep(10)
    while True:
        try:
            now = datetime.now(timezone.utc)
            hhmm = now.strftime("%H:%M")
            today = now.strftime("%Y-%m-%d")
            emps = await db.employees.find({"briefing_enabled": True}).to_list(500)
            for emp in emps:
                if (emp.get("briefing_time") or "08:00") != hhmm:
                    continue
                if emp.get("last_briefing_date") == today:
                    continue
                await db.employees.update_one({"id": emp["id"]}, {"$set": {"last_briefing_date": today}})
                ws = await db.workspaces.find_one({"id": emp.get("workspace_id")}, {"_id": 0})
                if not ws:
                    continue
                try:
                    await _run_briefing_for(clean(dict(emp)), ws)
                    logger.info(f"Auto briefing for {emp.get('name')}")
                except Exception as e:
                    logger.warning(f"auto briefing failed: {e}")
        except Exception as e:
            logger.warning(f"scheduler error: {e}")
        await asyncio.sleep(60)


# ----------------------------- Seeding / Migration -----------------------------
async def seed_and_migrate():
    """Production-safe startup. Demo admin is ONLY seeded when SEED_DEMO_ADMIN=true.
    In production there is NO default login — users self-register via /api/auth/register."""
    seed_demo = os.environ.get("SEED_DEMO_ADMIN", "false").lower() == "true"
    mem_dir = Path("/app/memory")

    if seed_demo:
        admin_email = os.environ.get("ADMIN_EMAIL", "admin@demo.com").lower()
        admin_password = os.environ.get("ADMIN_PASSWORD", "admin123")
        admin = await db.users.find_one({"email": admin_email})
        if not admin:
            admin = {"id": str(uuid.uuid4()), "email": admin_email, "name": "Admin",
                     "password_hash": auth_mod.hash_password(admin_password), "role": "admin", "created_at": now_iso()}
            await db.users.insert_one(dict(admin))
        ws = await db.workspaces.find_one({"owner_user_id": admin["id"]}, {"_id": 0})
        if not ws:
            ws = await _create_workspace(admin, "Demo Business")
        try:
            mem_dir.mkdir(parents=True, exist_ok=True)
            (mem_dir / "test_credentials.md").write_text(
                f"# Test Credentials (SEED_DEMO_ADMIN enabled)\n\n"
                f"- email: {admin_email}\n- password: {admin_password}\n\n"
                f"Auth: POST /api/auth/register|login, GET /api/auth/me. "
                f"Send Authorization: Bearer <token> and X-Workspace-Id: <workspace id>.\n"
            )
        except Exception as e:
            logger.warning(f"could not write test_credentials: {e}")
    else:
        # production: ensure no stale demo-credentials file is shipped
        try:
            (mem_dir / "test_credentials.md").unlink(missing_ok=True)
        except Exception:
            pass

    # Attach any orphaned (pre-multitenant) domain docs to an existing workspace, if one exists.
    any_ws = await db.workspaces.find_one({}, {"_id": 0})
    if any_ws:
        ws_id = any_ws["id"]
        for coll in ["employees", "threads", "tasks", "memories", "documents", "briefings"]:
            await db[coll].update_many({"workspace_id": {"$exists": False}}, {"$set": {"workspace_id": ws_id}})
        await db.threads.update_many({"is_public": {"$exists": False}}, {"$set": {"is_public": False}})
        # ensure each workspace has a public employee default
        async for w in db.workspaces.find({"public_employee_id": {"$in": [None, ""]}}):
            emp = await db.employees.find_one({"workspace_id": w["id"]})
            if emp:
                await db.workspaces.update_one({"id": w["id"]}, {"$set": {"public_employee_id": emp["id"]}})


@api_router.get("/")
async def root():
    return {"message": "Digital Employee API is running"}


@app.get("/health")
async def health():
    """Lightweight liveness/readiness probe for the Kubernetes deployment.
    Intentionally does NOT touch MongoDB so it can never hang/time out
    waiting on a DB connection — it just confirms the process is alive."""
    return {"status": "ok"}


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
    try:
        await db.users.create_index("email", unique=True)
        await db.workspaces.create_index("slug", unique=True)
    except Exception as e:
        logger.warning(f"index creation: {e}")
    await seed_and_migrate()
    _scheduler_task = asyncio.create_task(briefing_scheduler())
    logger.info("Startup complete.")


@app.on_event("shutdown")
async def shutdown_db_client():
    global _scheduler_task
    if _scheduler_task:
        _scheduler_task.cancel()
    client.close()
