from contextlib import closing
from datetime import datetime, timezone
import json
from pathlib import Path
import re
import sqlite3
import uuid

CHAT_DB_FILENAME = "chat_history.db"
CHAT_DB_PATH = Path(__file__).resolve().parent / CHAT_DB_FILENAME


def _utc_now():
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def _connect():
    conn = sqlite3.connect(str(CHAT_DB_PATH))
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    return conn


def init_db():
    """Create chat history tables if they do not exist."""
    with closing(_connect()) as conn:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS chats (
                id TEXT PRIMARY KEY,
                user_id TEXT,
                title TEXT NOT NULL,
                db_label TEXT,
                db_path TEXT,
                db_is_converted INTEGER NOT NULL DEFAULT 0,
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS messages (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                chat_id TEXT NOT NULL,
                question TEXT NOT NULL,
                result_json TEXT,
                error_text TEXT,
                created_at TEXT NOT NULL,
                FOREIGN KEY (chat_id) REFERENCES chats(id) ON DELETE CASCADE
            );

            CREATE INDEX IF NOT EXISTS idx_messages_chat_id
                ON messages(chat_id, id);
            """
        )
        # Safe migration for existing chat_history.db files created before user auth
        cols = {row["name"] for row in conn.execute("PRAGMA table_info(chats)").fetchall()}
        if "user_id" not in cols:
            conn.execute("ALTER TABLE chats ADD COLUMN user_id TEXT")
        conn.commit()


def make_title(question, max_len=52):
    text = re.sub(r"\s+", " ", (question or "").strip())
    if not text:
        return "New chat"
    if len(text) <= max_len:
        return text
    return text[: max_len - 1].rstrip() + "…"


def create_chat(title, db_label=None, db_path=None, db_is_converted=False, user_id=None):
    chat_id = uuid.uuid4().hex[:12]
    now = _utc_now()
    clean_title = make_title(title)
    with closing(_connect()) as conn:
        conn.execute(
            """
            INSERT INTO chats (id, user_id, title, db_label, db_path, db_is_converted, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                chat_id,
                user_id,
                clean_title,
                db_label,
                str(db_path) if db_path else None,
                1 if db_is_converted else 0,
                now,
                now,
            ),
        )
        conn.commit()
    return {
        "id": chat_id,
        "title": clean_title,
        "db_label": db_label,
        "db_path": str(db_path) if db_path else None,
        "db_is_converted": bool(db_is_converted),
        "created_at": now,
        "updated_at": now,
    }


def list_chats(limit=60, user_id=None):
    with closing(_connect()) as conn:
        if user_id:
            rows = conn.execute(
                """
                SELECT
                    c.id, c.title, c.db_label, c.db_is_converted, c.created_at, c.updated_at,
                    COUNT(m.id) AS message_count
                FROM chats c
                LEFT JOIN messages m ON m.chat_id = c.id
                WHERE c.user_id = ?
                GROUP BY c.id
                ORDER BY c.updated_at DESC, c.rowid DESC
                LIMIT ?
                """,
                (user_id, limit),
            ).fetchall()
        else:
            rows = conn.execute(
                """
                SELECT
                    c.id, c.title, c.db_label, c.db_is_converted, c.created_at, c.updated_at,
                    COUNT(m.id) AS message_count
                FROM chats c
                LEFT JOIN messages m ON m.chat_id = c.id
                GROUP BY c.id
                ORDER BY c.updated_at DESC, c.rowid DESC
                LIMIT ?
                """,
                (limit,),
            ).fetchall()
    return [
        {
            "id": r["id"],
            "title": r["title"],
            "db_label": r["db_label"],
            "db_is_converted": bool(r["db_is_converted"]),
            "created_at": r["created_at"],
            "updated_at": r["updated_at"],
            "message_count": r["message_count"],
        }
        for r in rows
    ]


def chat_exists(chat_id, user_id=None):
    if not chat_id:
        return False
    with closing(_connect()) as conn:
        if user_id:
            row = conn.execute(
                "SELECT 1 FROM chats WHERE id = ? AND user_id = ?", (chat_id, user_id)
            ).fetchone()
        else:
            row = conn.execute("SELECT 1 FROM chats WHERE id = ?", (chat_id,)).fetchone()
    return row is not None


def get_chat(chat_id, user_id=None):
    with closing(_connect()) as conn:
        if user_id:
            chat_row = conn.execute(
                """
                SELECT id, title, db_label, db_path, db_is_converted, created_at, updated_at
                FROM chats WHERE id = ? AND user_id = ?
                """,
                (chat_id, user_id),
            ).fetchone()
        else:
            chat_row = conn.execute(
                """
                SELECT id, title, db_label, db_path, db_is_converted, created_at, updated_at
                FROM chats WHERE id = ?
                """,
                (chat_id,),
            ).fetchone()
        if not chat_row:
            return None

        msg_rows = conn.execute(
            """
            SELECT id, question, result_json, error_text, created_at
            FROM messages
            WHERE chat_id = ?
            ORDER BY id ASC
            """,
            (chat_id,),
        ).fetchall()

    messages = []
    for m in msg_rows:
        parsed_result = None
        if m["result_json"]:
            try:
                parsed_result = json.loads(m["result_json"])
            except json.JSONDecodeError:
                parsed_result = None
        messages.append(
            {
                "id": m["id"],
                "question": m["question"],
                "result": parsed_result,
                "error": m["error_text"],
                "created_at": m["created_at"],
            }
        )

    return {
        "id": chat_row["id"],
        "title": chat_row["title"],
        "db_label": chat_row["db_label"],
        "db_path": chat_row["db_path"],
        "db_is_converted": bool(chat_row["db_is_converted"]),
        "created_at": chat_row["created_at"],
        "updated_at": chat_row["updated_at"],
        "messages": messages,
    }


def add_message(chat_id, question, result=None, error_text=None, db_label=None, db_path=None, db_is_converted=None):
    now = _utc_now()
    result_json = json.dumps(result, ensure_ascii=False) if result is not None else None
    with closing(_connect()) as conn:
        cur = conn.execute(
            """
            INSERT INTO messages (chat_id, question, result_json, error_text, created_at)
            VALUES (?, ?, ?, ?, ?)
            """,
            (chat_id, question, result_json, error_text, now),
        )
        if db_path is not None:
            conn.execute(
                """
                UPDATE chats
                SET updated_at = ?, db_label = ?, db_path = ?, db_is_converted = ?
                WHERE id = ?
                """,
                (now, db_label, str(db_path), 1 if db_is_converted else 0, chat_id),
            )
        else:
            conn.execute(
                "UPDATE chats SET updated_at = ? WHERE id = ?",
                (now, chat_id),
            )
        conn.commit()
        return cur.lastrowid


def rename_chat(chat_id, new_title, user_id=None):
    clean_title = make_title(new_title, max_len=80)
    now = _utc_now()
    with closing(_connect()) as conn:
        if user_id:
            cur = conn.execute(
                "UPDATE chats SET title = ?, updated_at = ? WHERE id = ? AND user_id = ?",
                (clean_title, now, chat_id, user_id),
            )
        else:
            cur = conn.execute(
                "UPDATE chats SET title = ?, updated_at = ? WHERE id = ?",
                (clean_title, now, chat_id),
            )
        conn.commit()
        if cur.rowcount == 0:
            return None
    return {"id": chat_id, "title": clean_title, "updated_at": now}


def delete_chat(chat_id, user_id=None):
    with closing(_connect()) as conn:
        if user_id:
            cur = conn.execute(
                "DELETE FROM chats WHERE id = ? AND user_id = ?", (chat_id, user_id)
            )
        else:
            cur = conn.execute("DELETE FROM chats WHERE id = ?", (chat_id,))
        conn.commit()
        return cur.rowcount > 0


def clear_all_chats(user_id=None):
    with closing(_connect()) as conn:
        if user_id:
            conn.execute("DELETE FROM chats WHERE user_id = ?", (user_id,))
        else:
            conn.execute("DELETE FROM messages")
            conn.execute("DELETE FROM chats")
        conn.commit()
