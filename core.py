from contextlib import closing
import hashlib
import io
import math
import os
from pathlib import Path
import re
import sqlite3
import tempfile
import time

from dotenv import load_dotenv
from google import genai
from google.genai import errors
import pandas as pd

load_dotenv()

MODELS = [
    "gemini-3.1-flash-lite",
    "gemini-3.5-flash-lite",
    "gemini-3.8-flash",
]

FORBIDDEN_SQL_KEYWORDS = re.compile(
    r"\b(INSERT|UPDATE|DELETE|DROP|ALTER|CREATE|ATTACH|DETACH|PRAGMA|VACUUM|REPLACE)\b",
    re.IGNORECASE,
)

DEFAULT_DB = "student.db"
DB_EXTENSIONS = (".db", ".sqlite", ".sqlite3")
TABULAR_EXTENSIONS = (".csv", ".xlsx")
MAX_PREVIEW_ROWS = 2000
CSV_CHUNK_SIZE = 50_000


def has_api_key():
    return bool(os.getenv("GOOGLE_API_KEY"))


def get_client():
    api_key = os.getenv("GOOGLE_API_KEY")
    if not api_key:
        raise ValueError("GOOGLE_API_KEY is missing. Please add it to your .env file.")
    return genai.Client(api_key=api_key)


def connect_readonly(db_path):
    """Open a SQLite database safely in read-only mode (Windows path safe)."""
    uri = Path(db_path).resolve().as_uri() + "?mode=ro"
    return sqlite3.connect(uri, uri=True)


def sanitize_identifier(name, fallback="table", prefix="t_"):
    """Turn arbitrary filenames/sheet/column names into clean SQLite identifiers."""
    text = re.sub(r"[^0-9a-zA-Z_]+", "_", str(name).strip())
    text = re.sub(r"_+", "_", text).strip("_")
    if not text:
        text = fallback
    if text[0].isdigit():
        text = f"{prefix}{text}"
    return text


def make_unique_name(base, used):
    """Ensure identifier uniqueness case-insensitively."""
    candidate = base
    counter = 2
    used_lower = {u.lower() for u in used}
    while candidate.lower() in used_lower:
        candidate = f"{base}_{counter}"
        counter += 1
    used.add(candidate)
    return candidate


def clean_columns_list(columns):
    used_cols = set()
    new_cols = []
    for i, col in enumerate(columns, start=1):
        base = sanitize_identifier(col, fallback=f"col_{i}", prefix="col_")
        new_cols.append(make_unique_name(base, used_cols))
    return new_cols


def clean_dataframe(df, fixed_columns=None):
    """Normalize column names and drop completely blank rows."""
    df = df.dropna(how="all").copy()
    df.columns = fixed_columns if fixed_columns is not None else clean_columns_list(df.columns)
    return df


def detect_csv_encoding(file_path):
    """Detect a working text encoding for a CSV file without loading it all into RAM."""
    with open(file_path, "rb") as f:
        sample = f.read(65536)
    if not sample:
        raise ValueError("CSV file is empty.")
    for encoding in ("utf-8-sig", "utf-8", "latin-1"):
        try:
            sample.decode(encoding)
            return encoding
        except UnicodeDecodeError:
            continue
    return "latin-1"


def import_csv_to_sqlite(file_path, filename, table_name, conn):
    """Stream a CSV file into SQLite in chunks so even huge CSVs use low memory."""
    encoding = detect_csv_encoding(file_path)
    try:
        reader = pd.read_csv(file_path, encoding=encoding, chunksize=CSV_CHUNK_SIZE)
        fixed_cols = None
        wrote_any = False
        for chunk in reader:
            if len(chunk.columns) == 0:
                raise ValueError(f"'{filename}' has no columns.")
            if fixed_cols is None:
                fixed_cols = clean_columns_list(chunk.columns)
            chunk = clean_dataframe(chunk, fixed_columns=fixed_cols)
            if chunk.empty and wrote_any:
                continue
            chunk.to_sql(
                table_name,
                conn,
                index=False,
                if_exists="append" if wrote_any else "replace",
            )
            wrote_any = True
        if not wrote_any:
            raise ValueError(f"'{filename}' is empty or contains no rows.")
    except pd.errors.EmptyDataError as e:
        raise ValueError(f"'{filename}' is empty or contains no header row.") from e
    except UnicodeDecodeError:
        # Rare case where a non-UTF-8 byte appears after the first 64 KB
        reader = pd.read_csv(file_path, encoding="latin-1", chunksize=CSV_CHUNK_SIZE)
        fixed_cols = None
        wrote_any = False
        for chunk in reader:
            if fixed_cols is None:
                fixed_cols = clean_columns_list(chunk.columns)
            chunk = clean_dataframe(chunk, fixed_columns=fixed_cols)
            chunk.to_sql(
                table_name,
                conn,
                index=False,
                if_exists="append" if wrote_any else "replace",
            )
            wrote_any = True
        if not wrote_any:
            raise ValueError(f"'{filename}' is empty or contains no rows.")


def read_excel_sheets(raw_bytes, filename):
    """Read all non-empty sheets from an .xlsx workbook."""
    if not raw_bytes:
        raise ValueError(f"'{filename}' is empty.")
    try:
        sheets = pd.read_excel(io.BytesIO(raw_bytes), sheet_name=None, engine="openpyxl")
    except Exception as e:
        raise ValueError(f"Could not read Excel file '{filename}': {e}") from e

    non_empty = {
        sheet_name: df
        for sheet_name, df in sheets.items()
        if df is not None and len(df.columns) > 0 and not df.dropna(how="all").empty
    }
    if not non_empty:
        raise ValueError(f"Excel file '{filename}' contains no non-empty sheets.")
    return non_empty


def save_sqlite_file(file_path, original_name):
    """Copy/cache an uploaded SQLite file keyed by content hash."""
    hasher = hashlib.sha256()
    total = 0
    with open(file_path, "rb") as f:
        for block in iter(lambda: f.read(1024 * 1024), b""):
            hasher.update(block)
            total += len(block)
    if total == 0:
        raise ValueError(f"The uploaded database file '{original_name}' is empty.")

    digest = hasher.hexdigest()[:16]
    suffix = Path(original_name).suffix.lower() or ".db"
    target = Path(tempfile.gettempdir()) / f"sqllm_{digest}{suffix}"
    if not target.exists():
        tmp = target.with_suffix(target.suffix + ".tmp")
        with open(file_path, "rb") as src, open(tmp, "wb") as dst:
            for block in iter(lambda: src.read(1024 * 1024), b""):
                dst.write(block)
        os.replace(tmp, target)
    return str(target), digest


def convert_tabular_paths_to_db(file_items):
    """
    Convert one or more (original_name, temp_file_path) CSV/Excel entries
    into a single cached SQLite database using streaming for CSV files.
    """
    sorted_items = sorted(file_items, key=lambda item: item[0].lower())
    hasher = hashlib.sha256()
    for name, path in sorted_items:
        hasher.update(name.encode("utf-8"))
        hasher.update(b"\0")
        with open(path, "rb") as f:
            for block in iter(lambda: f.read(1024 * 1024), b""):
                hasher.update(block)
        hasher.update(b"\0")

    digest = hasher.hexdigest()[:16]
    target = Path(tempfile.gettempdir()) / f"sqllm_tabular_{digest}.db"
    if target.exists():
        return str(target), digest

    tmp_path = target.with_suffix(".db.tmp")
    if tmp_path.exists():
        tmp_path.unlink()

    used_tables = set()
    multi_file = len(sorted_items) > 1
    try:
        with closing(sqlite3.connect(str(tmp_path))) as conn:
            for filename, path in sorted_items:
                ext = Path(filename).suffix.lower()
                stem = Path(filename).stem
                if ext == ".csv":
                    table_base = sanitize_identifier(stem, fallback="csv_table")
                    table_name = make_unique_name(table_base, used_tables)
                    import_csv_to_sqlite(path, filename, table_name, conn)
                elif ext == ".xlsx":
                    raw = Path(path).read_bytes()
                    sheets = read_excel_sheets(raw, filename)
                    single_sheet = len(sheets) == 1
                    for sheet_name, df in sheets.items():
                        df = clean_dataframe(df)
                        if single_sheet:
                            raw_table_name = stem
                        elif multi_file:
                            raw_table_name = f"{stem}_{sheet_name}"
                        else:
                            raw_table_name = sheet_name
                        table_base = sanitize_identifier(
                            raw_table_name, fallback="excel_table"
                        )
                        table_name = make_unique_name(table_base, used_tables)
                        df.to_sql(table_name, conn, index=False, if_exists="replace")
                else:
                    raise ValueError(f"Unsupported file type: '{filename}'.")
            conn.commit()
        os.replace(tmp_path, target)
    except Exception:
        if tmp_path.exists():
            try:
                tmp_path.unlink()
            except OSError:
                pass
        raise

    return str(target), digest


def list_local_dbs():
    """Find user SQLite files in the project directory (excluding internal app DBs)."""
    excluded = {"chat_history.db"}
    files = []
    for ext in DB_EXTENSIONS:
        files.extend(
            p.name
            for p in Path(".").glob(f"*{ext}")
            if p.is_file() and p.name.lower() not in excluded
        )
    files = sorted(set(files))
    if DEFAULT_DB in files:
        files.remove(DEFAULT_DB)
        files.insert(0, DEFAULT_DB)
    return files


def format_sample_value(value, max_len=60):
    if isinstance(value, (bytes, bytearray)):
        return f"<BLOB {len(value)} bytes>"
    if isinstance(value, str) and len(value) > max_len:
        return value[:max_len] + "..."
    return value


def get_db_info(db_path):
    """Inspect any SQLite DB and return schema text + rich table metadata."""
    try:
        with closing(connect_readonly(db_path)) as conn:
            cur = conn.cursor()
            objects = cur.execute(
                """
                SELECT name, type, sql
                FROM sqlite_master
                WHERE type IN ('table', 'view')
                  AND name NOT LIKE 'sqlite_%'
                ORDER BY type, name
                """
            ).fetchall()

            tables_meta = []
            schema_parts = []
            for name, obj_type, ddl in objects:
                if not ddl:
                    continue
                safe_name = name.replace('"', '""')
                col_rows = cur.execute(f'PRAGMA table_info("{safe_name}")').fetchall()
                columns = [
                    {"name": c[1], "type": c[2] or "ANY", "pk": bool(c[5])}
                    for c in col_rows
                ]
                try:
                    row_count = cur.execute(
                        f'SELECT COUNT(*) FROM "{safe_name}"'
                    ).fetchone()[0]
                except sqlite3.Error:
                    row_count = 0

                try:
                    sample_rows = cur.execute(
                        f'SELECT * FROM "{safe_name}" LIMIT 3'
                    ).fetchall()
                    formatted_rows = [
                        tuple(format_sample_value(v) for v in row)
                        for row in sample_rows
                    ]
                    schema_parts.append(f"{ddl.strip()};\n-- Sample rows: {formatted_rows}")
                except sqlite3.Error:
                    schema_parts.append(f"{ddl.strip()};")

                tables_meta.append(
                    {
                        "name": name,
                        "type": obj_type,
                        "row_count": row_count,
                        "columns": columns,
                    }
                )

            return {
                "tables": tables_meta,
                "table_names": [t["name"] for t in tables_meta],
                "schema_text": "\n\n".join(schema_parts),
                "size_bytes": Path(db_path).stat().st_size,
            }
    except sqlite3.DatabaseError as e:
        raise ValueError(f"Could not read SQLite database: {e}") from e


def build_prompt(schema_text):
    return f"""
You are an expert in converting English questions into valid SQLite SQL queries.
Use ONLY the tables, views, and columns defined in the database schema below:

{schema_text}

Rules:
- Return exactly ONE read-only SQL query starting with SELECT or WITH.
- Use SQLite syntax. Double-quote table or column names if they contain spaces or special characters.
- Match string values carefully based on the sample rows when relevant.
- If the user asks for a chart, graph, plot, or visualization, write the SQL query that fetches the underlying data to plot.
- Do NOT include markdown code fences (```), explanations, or extra text—output only the SQL query.
""".strip()


def clean_sql(text):
    if not text:
        return ""
    sql = text.strip()
    if sql.startswith("```"):
        lines = sql.splitlines()
        if lines and lines[0].startswith("```"):
            lines = lines[1:]
        if lines and lines[-1].strip().startswith("```"):
            lines = lines[:-1]
        sql = "\n".join(lines).strip()
    if sql.lower().startswith("sql\n"):
        sql = sql[4:].strip()
    return sql


def strip_comments_and_literals(sql):
    pattern = re.compile(
        r"""
        --[^\n]*                  |   # single-line comment
        /\*[\s\S]*?\*/            |   # block comment
        '(?:''|[^'])*'            |   # single-quoted string literal
        "(?:""|[^"])*"            |   # double-quoted identifier
        `(?:``|[^`])*`            |   # backtick identifier
        \[[^\]]*\]                    # bracket identifier
        """,
        re.VERBOSE,
    )
    return pattern.sub(" ", sql)


def strip_leading_comments(sql):
    return re.sub(r"^\s*(?:--[^\n]*\n|/\*[\s\S]*?\*/\s*)+", "", sql).strip()


def validate_readonly_sql(sql):
    if not sql or not sql.strip():
        raise ValueError("The model returned an empty SQL query.")

    no_leading_comments = strip_leading_comments(sql)
    if not re.match(r"^(SELECT|WITH)\b", no_leading_comments, re.IGNORECASE):
        raise ValueError("Only read-only SELECT or WITH queries are allowed.")

    sanitized = strip_comments_and_literals(sql).strip()
    if sanitized.endswith(";"):
        sanitized = sanitized[:-1].strip()
    if ";" in sanitized:
        raise ValueError("Multiple SQL statements are not allowed.")

    match = FORBIDDEN_SQL_KEYWORDS.search(sanitized)
    if match:
        raise ValueError(f"Disallowed SQL keyword detected: {match.group(1).upper()}")


def generate_sql(client, prompt_text, user_content):
    last_err = None
    for model in MODELS:
        try:
            response = client.models.generate_content(
                model=model,
                contents=[prompt_text, user_content],
            )
            sql = clean_sql(response.text)
            if not sql:
                raise ValueError(f"Model {model} returned an empty response.")
            return sql, model
        except errors.APIError as e:
            if e.code in (429, 500, 503, 504):
                last_err = e
                continue
            raise
    raise last_err


def read_sql_query(sql, db_path):
    validate_readonly_sql(sql)
    with closing(connect_readonly(db_path)) as conn:
        return pd.read_sql_query(sql, conn)


def ensure_unique_df_columns(df):
    used = set()
    cols = []
    for i, col in enumerate(df.columns, start=1):
        base = str(col) if str(col).strip() else f"col_{i}"
        candidate = base
        counter = 2
        while candidate in used:
            candidate = f"{base}_{counter}"
            counter += 1
        used.add(candidate)
        cols.append(candidate)
    if cols != list(df.columns):
        df = df.copy()
        df.columns = cols
    return df


def detect_column_types(df):
    numeric_cols = []
    date_cols = []
    categorical_cols = []

    for col in df.columns:
        series = df[col]
        if series.dropna().empty:
            continue
        if pd.api.types.is_bool_dtype(series):
            categorical_cols.append(col)
        elif pd.api.types.is_numeric_dtype(series):
            numeric_cols.append(col)
        elif pd.api.types.is_datetime64_any_dtype(series):
            date_cols.append(col)
        else:
            sample = series.dropna().astype(str).head(25)
            looks_numeric = sample.str.fullmatch(r"-?\d+(?:\.\d+)?").all()
            if not looks_numeric and len(sample) > 0:
                try:
                    parsed = pd.to_datetime(sample, errors="coerce", format="mixed")
                    if parsed.notna().mean() >= 0.8:
                        date_cols.append(col)
                        continue
                except (TypeError, ValueError):
                    pass
            categorical_cols.append(col)

    return numeric_cols, date_cols, categorical_cols


def suggest_chart_type(question, x_col, date_cols, numeric_cols, categorical_cols):
    q = (question or "").lower()
    if any(k in q for k in ("pie", "donut", "proportion", "share", "percentage")):
        return "pie"
    if any(k in q for k in ("scatter", "correlation", "relationship", "vs ", "versus")):
        return "scatter"
    if any(k in q for k in ("line", "trend", "over time", "timeline")):
        return "line"
    if "area" in q:
        return "area"
    if any(k in q for k in ("bar", "compare", "comparison", "ranking", "top ")):
        return "bar"
    if x_col in date_cols:
        return "line"
    if len(numeric_cols) >= 2 and not categorical_cols and not date_cols:
        return "scatter"
    return "bar"


def to_json_safe(value):
    if value is None:
        return None
    if isinstance(value, (bytes, bytearray)):
        return f"<BLOB {len(value)} bytes>"
    if isinstance(value, bool):
        return value
    if isinstance(value, float):
        if math.isnan(value) or math.isinf(value):
            return None
        return value
    if isinstance(value, (int, str)):
        return value
    if pd.isna(value):
        return None
    if hasattr(value, "item"):
        return to_json_safe(value.item())
    if hasattr(value, "isoformat"):
        return value.isoformat()
    return str(value)


def run_question_payload(schema_text, question, db_path):
    """Execute full Text-to-SQL pipeline and return a JSON-serializable response."""
    client = get_client()
    t0 = time.perf_counter()
    system_prompt = build_prompt(schema_text)
    sql_query, model_used = generate_sql(client, system_prompt, question)
    repaired = False
    try:
        df = read_sql_query(sql_query, db_path)
    except (sqlite3.Error, pd.errors.DatabaseError) as sql_err:
        repair_request = (
            f"Original question: {question}\n\n"
            f"Previous SQL query:\n{sql_query}\n\n"
            f"SQLite error:\n{sql_err}\n\n"
            "Fix the SQL query so it runs validly in SQLite. Return only the SQL query."
        )
        sql_query, model_used = generate_sql(client, system_prompt, repair_request)
        df = read_sql_query(sql_query, db_path)
        repaired = True

    df = ensure_unique_df_columns(df)
    execution_ms = round((time.perf_counter() - t0) * 1000)

    total_rows = len(df)
    truncated = total_rows > MAX_PREVIEW_ROWS
    preview_df = df.head(MAX_PREVIEW_ROWS) if truncated else df

    numeric_cols, date_cols, categorical_cols = detect_column_types(preview_df)
    x_candidates = date_cols + categorical_cols + numeric_cols
    default_x = x_candidates[0] if x_candidates else None
    default_y = numeric_cols[0] if numeric_cols else None
    if default_x == default_y and len(numeric_cols) > 1:
        default_y = numeric_cols[1]

    suggested_chart = (
        suggest_chart_type(question, default_x, date_cols, numeric_cols, categorical_cols)
        if numeric_cols and total_rows >= 2
        else None
    )

    columns = [str(c) for c in preview_df.columns]
    rows = [
        [to_json_safe(v) for v in row]
        for row in preview_df.itertuples(index=False, name=None)
    ]

    return {
        "question": question,
        "sql": sql_query,
        "model": model_used,
        "repaired": repaired,
        "execution_ms": execution_ms,
        "columns": columns,
        "rows": rows,
        "total_rows": total_rows,
        "truncated": truncated,
        "preview_limit": MAX_PREVIEW_ROWS,
        "column_types": {
            "numeric": numeric_cols,
            "date": date_cols,
            "categorical": categorical_cols,
        },
        "suggested_chart": suggested_chart,
        "default_x": default_x,
        "default_y": default_y,
    }
