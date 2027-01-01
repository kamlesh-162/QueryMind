import io
import os
from pathlib import Path
import shutil
import tempfile
from typing import List, Optional
import uuid

from fastapi import Depends, FastAPI, File, HTTPException, UploadFile
from fastapi.concurrency import run_in_threadpool
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, StreamingResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

import auth
import chat_store
import core

APP_DIR = Path(__file__).resolve().parent
FRONTEND_DIR = APP_DIR / "frontend"

chat_store.init_db()

app = FastAPI(title="QueryMind API", version="1.0.0")

# Allow configured frontend origins (for separate Vercel -> Render deployment)
_default_origins = "http://localhost:5173,http://127.0.0.1:5173,http://localhost:8000,http://127.0.0.1:8000"
_cors_origins = [
    o.strip().rstrip("/")
    for o in (os.getenv("CORS_ORIGINS") or _default_origins).split(",")
    if o.strip()
]
app.add_middleware(
    CORSMiddleware,
    allow_origins=_cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Maps opaque db_id -> {"path": str, "label": str, "is_converted": bool, "schema_text": str, "owner_id": Optional[str]}
DB_REGISTRY = {}


class SelectDbRequest(BaseModel):
    filename: str


class QueryRequest(BaseModel):
    db_id: str
    question: str
    chat_id: Optional[str] = None


class RenameChatRequest(BaseModel):
    title: str


class CsvExportRequest(BaseModel):
    db_id: str
    sql: str


def _uid(user: Optional[dict]) -> Optional[str]:
    return user["id"] if user else None


def register_database(db_path: str, label: str, is_converted: bool = False, owner_id: Optional[str] = None):
    info = core.get_db_info(db_path)
    if not info["tables"]:
        raise ValueError(f"Database '{label}' contains no tables or views.")

    # Reuse existing db_id only for same resolved path, label, and owner
    resolved = str(Path(db_path).resolve())
    db_id = None
    for existing_id, meta in DB_REGISTRY.items():
        if meta["path"] == resolved and meta["label"] == label and meta.get("owner_id") == owner_id:
            db_id = existing_id
            break
    if db_id is None:
        db_id = uuid.uuid4().hex[:12]

    DB_REGISTRY[db_id] = {
        "path": resolved,
        "label": label,
        "is_converted": is_converted,
        "schema_text": info["schema_text"],
        "owner_id": owner_id,
    }

    return {
        "db_id": db_id,
        "label": label,
        "is_converted": is_converted,
        "tables": info["tables"],
        "table_names": info["table_names"],
        "schema_text": info["schema_text"],
        "size_bytes": info["size_bytes"],
    }


def get_registered_db(db_id: str, owner_id: Optional[str] = None):
    meta = DB_REGISTRY.get(db_id)
    if not meta or not Path(meta["path"]).exists():
        raise HTTPException(
            status_code=404,
            detail="Selected database is no longer available. Please upload or select it again.",
        )
    if owner_id is not None and meta.get("owner_id") not in (None, owner_id):
        raise HTTPException(status_code=403, detail="You do not have access to this database.")
    return meta


@app.get("/api/health")
def health():
    return {
        "status": "ok",
        "api_key_configured": core.has_api_key(),
        "auth_enabled": auth.is_auth_enabled(),
        "models": core.MODELS,
    }


@app.get("/api/databases")
def list_databases(user: Optional[dict] = Depends(auth.get_current_user)):
    local = core.list_local_dbs()
    return {
        "local_databases": local,
        "default": local[0] if local else None,
        "api_key_configured": core.has_api_key(),
    }


@app.post("/api/databases/select")
def select_local_database(payload: SelectDbRequest, user: Optional[dict] = Depends(auth.get_current_user)):
    available = core.list_local_dbs()
    if payload.filename not in available:
        raise HTTPException(status_code=404, detail=f"Local database '{payload.filename}' not found.")
    try:
        return register_database(payload.filename, payload.filename, is_converted=False, owner_id=_uid(user))
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@app.post("/api/upload")
async def upload_files(
    files: List[UploadFile] = File(...),
    user: Optional[dict] = Depends(auth.get_current_user),
):
    if not files:
        raise HTTPException(status_code=400, detail="No files were uploaded.")

    db_uploads = []
    tabular_uploads = []
    for f in files:
        name = Path(f.filename or "upload").name
        ext = Path(name).suffix.lower()
        if ext in core.DB_EXTENSIONS:
            db_uploads.append((name, f))
        elif ext in core.TABULAR_EXTENSIONS:
            tabular_uploads.append((name, f))
        else:
            raise HTTPException(
                status_code=400,
                detail=f"Unsupported file type: '{name}'. Allowed: .db, .sqlite, .sqlite3, .csv, .xlsx",
            )

    if db_uploads and tabular_uploads:
        raise HTTPException(
            status_code=400,
            detail="Please upload either a SQLite database file OR CSV/Excel files, not both together.",
        )
    if len(db_uploads) > 1:
        raise HTTPException(
            status_code=400,
            detail="Please upload only one SQLite database file at a time.",
        )

    stage_dir = Path(tempfile.mkdtemp(prefix="sqllm_stage_"))
    try:
        staged_items = []
        active_list = db_uploads if db_uploads else tabular_uploads
        for idx, (name, upload) in enumerate(active_list):
            ext = Path(name).suffix.lower()
            staged_path = stage_dir / f"file_{idx}{ext}"
            with open(staged_path, "wb") as out:
                while True:
                    chunk = await upload.read(1024 * 1024)
                    if not chunk:
                        break
                    out.write(chunk)
            await upload.close()
            staged_items.append((name, str(staged_path)))

        if db_uploads:
            name, path = staged_items[0]
            db_path, _ = await run_in_threadpool(core.save_sqlite_file, path, name)
            return await run_in_threadpool(register_database, db_path, name, False, _uid(user))
        else:
            db_path, _ = await run_in_threadpool(core.convert_tabular_paths_to_db, staged_items)
            label = (
                f"{staged_items[0][0]}"
                if len(staged_items) == 1
                else f"{len(staged_items)} files merged"
            )
            return await run_in_threadpool(register_database, db_path, label, True, _uid(user))
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Upload processing failed: {e}")
    finally:
        shutil.rmtree(stage_dir, ignore_errors=True)


@app.get("/api/databases/{db_id}/download")
def download_database(db_id: str, user: Optional[dict] = Depends(auth.get_current_user)):
    meta = get_registered_db(db_id, owner_id=_uid(user))
    dl_name = "converted_data.db" if meta["is_converted"] else meta["label"]
    return FileResponse(
        meta["path"],
        media_type="application/x-sqlite3",
        filename=dl_name,
    )


@app.get("/api/chats")
def get_chats(user: Optional[dict] = Depends(auth.get_current_user)):
    return {"chats": chat_store.list_chats(user_id=_uid(user))}


@app.get("/api/chats/{chat_id}")
def get_saved_chat(chat_id: str, user: Optional[dict] = Depends(auth.get_current_user)):
    user_id = _uid(user)
    chat = chat_store.get_chat(chat_id, user_id=user_id)
    if not chat:
        raise HTTPException(status_code=404, detail="Chat not found.")

    active_db = None
    db_path = chat.get("db_path")
    if db_path and Path(db_path).exists():
        try:
            active_db = register_database(
                db_path,
                chat.get("db_label") or Path(db_path).name,
                is_converted=chat.get("db_is_converted", False),
                owner_id=user_id,
            )
        except Exception:
            active_db = None

    chat.pop("db_path", None)
    return {
        "chat": chat,
        "active_db": active_db,
        "db_available": active_db is not None,
    }


@app.patch("/api/chats/{chat_id}")
def rename_saved_chat(
    chat_id: str,
    payload: RenameChatRequest,
    user: Optional[dict] = Depends(auth.get_current_user),
):
    title = (payload.title or "").strip()
    if not title:
        raise HTTPException(status_code=400, detail="Chat title cannot be empty.")
    updated = chat_store.rename_chat(chat_id, title, user_id=_uid(user))
    if not updated:
        raise HTTPException(status_code=404, detail="Chat not found.")
    return updated


@app.delete("/api/chats/{chat_id}")
def delete_saved_chat(chat_id: str, user: Optional[dict] = Depends(auth.get_current_user)):
    deleted = chat_store.delete_chat(chat_id, user_id=_uid(user))
    if not deleted:
        raise HTTPException(status_code=404, detail="Chat not found.")
    return {"deleted": True, "id": chat_id}


@app.delete("/api/chats")
def clear_saved_chats(user: Optional[dict] = Depends(auth.get_current_user)):
    chat_store.clear_all_chats(user_id=_uid(user))
    return {"cleared": True}


@app.post("/api/query")
async def ask_question(
    payload: QueryRequest,
    user: Optional[dict] = Depends(auth.get_current_user),
):
    question = (payload.question or "").strip()
    if not question:
        raise HTTPException(status_code=400, detail="Please enter a question.")

    user_id = _uid(user)
    meta = get_registered_db(payload.db_id, owner_id=user_id)

    # Create or reuse persistent chat record
    chat_id = payload.chat_id if chat_store.chat_exists(payload.chat_id, user_id=user_id) else None
    chat_title = None
    if chat_id is None:
        created = chat_store.create_chat(
            title=question,
            db_label=meta["label"],
            db_path=meta["path"],
            db_is_converted=meta["is_converted"],
            user_id=user_id,
        )
        chat_id = created["id"]
        chat_title = created["title"]

    try:
        result = await run_in_threadpool(
            core.run_question_payload,
            meta["schema_text"],
            question,
            meta["path"],
        )
        saved_msg_id = chat_store.add_message(
            chat_id=chat_id,
            question=question,
            result=result,
            db_label=meta["label"],
            db_path=meta["path"],
            db_is_converted=meta["is_converted"],
        )
        result["chat_id"] = chat_id
        result["message_id"] = saved_msg_id
        if chat_title:
            result["chat_title"] = chat_title
        return result
    except ValueError as e:
        chat_store.add_message(
            chat_id=chat_id,
            question=question,
            error_text=str(e),
            db_label=meta["label"],
            db_path=meta["path"],
            db_is_converted=meta["is_converted"],
        )
        raise HTTPException(status_code=400, detail={"message": str(e), "chat_id": chat_id})
    except Exception as e:
        chat_store.add_message(
            chat_id=chat_id,
            question=question,
            error_text=f"Query failed: {e}",
            db_label=meta["label"],
            db_path=meta["path"],
            db_is_converted=meta["is_converted"],
        )
        raise HTTPException(status_code=500, detail={"message": f"Query failed: {e}", "chat_id": chat_id})


@app.post("/api/query/csv")
def export_csv(payload: CsvExportRequest, user: Optional[dict] = Depends(auth.get_current_user)):
    meta = get_registered_db(payload.db_id, owner_id=_uid(user))
    try:
        df = core.read_sql_query(payload.sql, meta["path"])
        buf = io.StringIO()
        df.to_csv(buf, index=False)
        buf.seek(0)
        return StreamingResponse(
            iter([buf.getvalue()]),
            media_type="text/csv; charset=utf-8",
            headers={"Content-Disposition": 'attachment; filename="query_results.csv"'},
        )
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"CSV export failed: {e}")


DIST_DIR = FRONTEND_DIR / "dist"
ASSETS_DIR = DIST_DIR / "assets"
PUBLIC_DIR = FRONTEND_DIR / "public"
NO_CACHE_HEADERS = {"Cache-Control": "no-store, must-revalidate"}

if ASSETS_DIR.exists():
    app.mount("/assets", StaticFiles(directory=str(ASSETS_DIR)), name="assets")
if PUBLIC_DIR.exists():
    app.mount("/public", StaticFiles(directory=str(PUBLIC_DIR)), name="public")


@app.get("/logo.png")
def serve_logo():
    for candidate in (DIST_DIR / "logo.png", PUBLIC_DIR / "logo.png"):
        if candidate.exists():
            return FileResponse(str(candidate), media_type="image/png")
    raise HTTPException(status_code=404, detail="logo.png not found.")


@app.get("/logo-white.png")
def serve_logo_white():
    for candidate in (DIST_DIR / "logo-white.png", PUBLIC_DIR / "logo-white.png"):
        if candidate.exists():
            return FileResponse(str(candidate), media_type="image/png")
    raise HTTPException(status_code=404, detail="logo-white.png not found.")


@app.get("/dashboard-preview.png")
def serve_dashboard_preview():
    for candidate in (DIST_DIR / "dashboard-preview.png", PUBLIC_DIR / "dashboard-preview.png"):
        if candidate.exists():
            return FileResponse(str(candidate), media_type="image/png")
    raise HTTPException(status_code=404, detail="dashboard-preview.png not found.")


@app.get("/preview-area.png")
def serve_preview_area():
    for candidate in (DIST_DIR / "preview-area.png", PUBLIC_DIR / "preview-area.png"):
        if candidate.exists():
            return FileResponse(str(candidate), media_type="image/png")
    raise HTTPException(status_code=404, detail="preview-area.png not found.")


@app.get("/preview-bar.png")
def serve_preview_bar():
    for candidate in (DIST_DIR / "preview-bar.png", PUBLIC_DIR / "preview-bar.png"):
        if candidate.exists():
            return FileResponse(str(candidate), media_type="image/png")
    raise HTTPException(status_code=404, detail="preview-bar.png not found.")


@app.get("/")
@app.get("/index.html")
@app.get("/dashboard")
@app.get("/dashboard.html")
def serve_react_app():
    index_path = DIST_DIR / "index.html"
    if not index_path.exists():
        raise HTTPException(
            status_code=404,
            detail="React build not found. Run 'npm run build' inside frontend/.",
        )
    return FileResponse(str(index_path), headers=NO_CACHE_HEADERS)
