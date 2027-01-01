from contextlib import closing
import hashlib
import io
import os
from pathlib import Path
import re
import sqlite3
import tempfile

import altair as alt
from dotenv import load_dotenv
from google import genai
from google.genai import errors
import pandas as pd
import streamlit as st

load_dotenv()  # load all environment variables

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


def get_client():
    api_key = os.getenv("GOOGLE_API_KEY")
    if not api_key:
        st.error("GOOGLE_API_KEY is missing. Please add it to your .env file.")
        st.stop()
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


def clean_dataframe(df):
    """Normalize column names and drop completely blank rows."""
    df = df.dropna(how="all").copy()
    used_cols = set()
    new_cols = []
    for i, col in enumerate(df.columns, start=1):
        base = sanitize_identifier(col, fallback=f"col_{i}", prefix="col_")
        new_cols.append(make_unique_name(base, used_cols))
    df.columns = new_cols
    return df


def read_csv_safe(raw_bytes, filename):
    """Read CSV bytes with encoding fallback."""
    if not raw_bytes:
        raise ValueError(f"'{filename}' is empty.")
    last_err = None
    for encoding in ("utf-8-sig", "utf-8", "latin-1"):
        try:
            df = pd.read_csv(io.BytesIO(raw_bytes), encoding=encoding)
            if len(df.columns) == 0:
                raise ValueError(f"'{filename}' has no columns.")
            return df
        except UnicodeDecodeError as e:
            last_err = e
            continue
        except pd.errors.EmptyDataError as e:
            raise ValueError(f"'{filename}' is empty or contains no header row.") from e
    raise ValueError(f"Could not decode '{filename}': {last_err}")


def read_excel_sheets(raw_bytes, filename):
    """Read all non-empty sheets from an .xlsx workbook."""
    if not raw_bytes:
        raise ValueError(f"'{filename}' is empty.")
    try:
        sheets = pd.read_excel(
            io.BytesIO(raw_bytes), sheet_name=None, engine="openpyxl"
        )
    except ImportError as e:
        raise ValueError(
            "Excel support requires 'openpyxl'. Install it with: pip install openpyxl"
        ) from e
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


def save_uploaded_db(uploaded_file):
    """Persist an uploaded SQLite file to a stable temp path keyed by content hash."""
    data = uploaded_file.getvalue()
    if not data:
        raise ValueError(f"The uploaded database file '{uploaded_file.name}' is empty.")
    digest = hashlib.sha256(data).hexdigest()[:16]
    suffix = Path(uploaded_file.name).suffix.lower() or ".db"
    target = Path(tempfile.gettempdir()) / f"sqllm_{digest}{suffix}"
    if not target.exists():
        tmp = target.with_suffix(target.suffix + ".tmp")
        tmp.write_bytes(data)
        os.replace(tmp, target)
    return str(target)


def convert_tabular_files_to_db(uploaded_files):
    """Convert one or more CSV/Excel files into a single cached SQLite database."""
    file_entries = []
    hasher = hashlib.sha256()
    for uf in sorted(uploaded_files, key=lambda f: f.name.lower()):
        raw = uf.getvalue()
        file_entries.append((uf.name, raw))
        hasher.update(uf.name.encode("utf-8"))
        hasher.update(b"\0")
        hasher.update(raw)
        hasher.update(b"\0")

    digest = hasher.hexdigest()[:16]
    target = Path(tempfile.gettempdir()) / f"sqllm_tabular_{digest}.db"
    if target.exists():
        return str(target)

    tmp_path = target.with_suffix(".db.tmp")
    if tmp_path.exists():
        tmp_path.unlink()

    used_tables = set()
    multi_file = len(file_entries) > 1
    try:
        with closing(sqlite3.connect(str(tmp_path))) as conn:
            for filename, raw in file_entries:
                ext = Path(filename).suffix.lower()
                stem = Path(filename).stem
                if ext == ".csv":
                    df = clean_dataframe(read_csv_safe(raw, filename))
                    table_base = sanitize_identifier(stem, fallback="csv_table")
                    table_name = make_unique_name(table_base, used_tables)
                    df.to_sql(table_name, conn, index=False, if_exists="replace")
                elif ext == ".xlsx":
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

    return str(target)


def list_local_dbs():
    """Find SQLite files in the app directory."""
    files = []
    for ext in DB_EXTENSIONS:
        files.extend(p.name for p in Path(".").glob(f"*{ext}") if p.is_file())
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


def get_schema(db_path):
    """Inspect any SQLite database and return (table_names, schema_text)."""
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

            table_names = []
            parts = []
            for name, obj_type, ddl in objects:
                if not ddl:
                    continue
                table_names.append(name)
                safe_name = name.replace('"', '""')
                try:
                    sample_rows = cur.execute(
                        f'SELECT * FROM "{safe_name}" LIMIT 3'
                    ).fetchall()
                    formatted_rows = [
                        tuple(format_sample_value(v) for v in row)
                        for row in sample_rows
                    ]
                    parts.append(f"{ddl.strip()};\n-- Sample rows: {formatted_rows}")
                except sqlite3.Error:
                    parts.append(f"{ddl.strip()};")

            return table_names, "\n\n".join(parts)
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
    """Remove SQL comments, string literals, and quoted identifiers for safety checks."""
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
    """Ensure the generated SQL is a single read-only SELECT or WITH statement."""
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
    """Call Gemini with automatic fallback across MODELS for transient errors."""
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
    """Validate and execute a read-only SQL query, returning a DataFrame."""
    validate_readonly_sql(sql)
    with closing(connect_readonly(db_path)) as conn:
        return pd.read_sql_query(sql, conn)


def run_question(client, schema_text, question, db_path):
    """Generate SQL from English, execute it read-only, and retry once on SQL errors."""
    system_prompt = build_prompt(schema_text)
    sql_query, model_used = generate_sql(client, system_prompt, question)
    try:
        df = read_sql_query(sql_query, db_path)
        return sql_query, df, model_used
    except (sqlite3.Error, pd.errors.DatabaseError) as sql_err:
        repair_request = (
            f"Original question: {question}\n\n"
            f"Previous SQL query:\n{sql_query}\n\n"
            f"SQLite error:\n{sql_err}\n\n"
            "Fix the SQL query so it runs validly in SQLite. Return only the SQL query."
        )
        fixed_sql, model_used = generate_sql(client, system_prompt, repair_request)
        df = read_sql_query(fixed_sql, db_path)
        return fixed_sql, df, model_used


def ensure_unique_df_columns(df):
    """Deduplicate duplicate SQL column names so charting and display never fail."""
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
    """Return (numeric_cols, date_cols, categorical_cols) for a DataFrame."""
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
            # Avoid treating plain numeric strings as dates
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
    """Suggest the best default chart type from the question and column types."""
    q = (question or "").lower()
    if any(k in q for k in ("pie", "donut", "proportion", "share", "percentage")):
        return "Pie"
    if any(k in q for k in ("scatter", "correlation", "relationship", "vs ", "versus")):
        return "Scatter"
    if any(k in q for k in ("line", "trend", "over time", "timeline")):
        return "Line"
    if "area" in q:
        return "Area"
    if any(k in q for k in ("bar", "compare", "comparison", "ranking", "top ")):
        return "Bar"

    if x_col in date_cols:
        return "Line"
    if len(numeric_cols) >= 2 and not categorical_cols and not date_cols:
        return "Scatter"
    return "Bar"


def build_altair_chart(df, chart_type, x_col, y_col, date_cols=None):
    """Build a safe Altair chart using internal field names to avoid syntax errors."""
    date_cols = date_cols or []
    plot_df = pd.DataFrame(
        {
            "x_val": df[x_col],
            "y_val": pd.to_numeric(df[y_col], errors="coerce"),
        }
    )

    x_is_date = x_col in date_cols
    x_is_num = (
        not x_is_date
        and pd.api.types.is_numeric_dtype(df[x_col])
        and not pd.api.types.is_bool_dtype(df[x_col])
    )

    if x_is_date:
        plot_df["x_val"] = pd.to_datetime(
            plot_df["x_val"], errors="coerce", format="mixed"
        )
    elif x_is_num and chart_type == "Scatter":
        plot_df["x_val"] = pd.to_numeric(plot_df["x_val"], errors="coerce")
    else:
        plot_df["x_val"] = plot_df["x_val"].astype(str)

    plot_df = plot_df.dropna(subset=["x_val", "y_val"])
    if plot_df.empty:
        raise ValueError("No valid non-null values to plot for the selected columns.")

    aggregated = False
    if chart_type in ("Bar", "Line", "Area", "Pie"):
        if plot_df["x_val"].duplicated().any():
            plot_df = plot_df.groupby("x_val", as_index=False, sort=True)["y_val"].sum()
            aggregated = True

    if chart_type == "Pie":
        if (plot_df["y_val"] < 0).any():
            raise ValueError(
                "Pie charts cannot display negative values. Choose Bar or Line instead."
            )
        if plot_df["y_val"].sum() == 0:
            raise ValueError("Pie charts require at least one positive value.")
        plot_df["x_val"] = plot_df["x_val"].astype(str)
        chart = (
            alt.Chart(plot_df)
            .mark_arc(innerRadius=50)
            .encode(
                theta=alt.Theta("y_val:Q", title=str(y_col)),
                color=alt.Color("x_val:N", title=str(x_col)),
                tooltip=[
                    alt.Tooltip("x_val:N", title=str(x_col)),
                    alt.Tooltip("y_val:Q", title=str(y_col)),
                ],
            )
            .properties(height=360)
        )
        return chart, aggregated

    if x_is_date:
        x_enc = alt.X("x_val:T", title=str(x_col))
        x_tip = alt.Tooltip("x_val:T", title=str(x_col))
    elif x_is_num and chart_type == "Scatter":
        x_enc = alt.X("x_val:Q", title=str(x_col))
        x_tip = alt.Tooltip("x_val:Q", title=str(x_col))
    else:
        x_enc = alt.X("x_val:N", title=str(x_col), sort=None)
        x_tip = alt.Tooltip("x_val:N", title=str(x_col))

    y_enc = alt.Y("y_val:Q", title=str(y_col))
    y_tip = alt.Tooltip("y_val:Q", title=str(y_col))

    base = alt.Chart(plot_df).encode(x=x_enc, y=y_enc, tooltip=[x_tip, y_tip])

    if chart_type == "Bar":
        chart = base.mark_bar()
    elif chart_type == "Line":
        chart = base.mark_line(point=True)
    elif chart_type == "Area":
        chart = base.mark_area(opacity=0.6)
    elif chart_type == "Scatter":
        chart = base.mark_circle(size=80)
    else:
        raise ValueError(f"Unsupported chart type: {chart_type}")

    return chart.properties(height=360).interactive(), aggregated


def render_visualization(df, question):
    """Render interactive chart controls safely for a query result DataFrame."""
    st.subheader("Visualization")
    if len(df) < 2:
        st.info("Need at least 2 rows to display a chart.")
        return

    numeric_cols, date_cols, categorical_cols = detect_column_types(df)
    if not numeric_cols:
        st.info("No numeric columns found in this result to plot.")
        return

    all_x_candidates = date_cols + categorical_cols + numeric_cols
    default_x = all_x_candidates[0]
    default_y = numeric_cols[0]
    if default_x == default_y and len(numeric_cols) > 1:
        default_y = numeric_cols[1]

    chart_options = ["Bar", "Line", "Area", "Scatter", "Pie"]
    suggested = suggest_chart_type(
        question, default_x, date_cols, numeric_cols, categorical_cols
    )

    col1, col2, col3 = st.columns(3)
    with col1:
        chart_type = st.selectbox(
            "Chart type",
            chart_options,
            index=chart_options.index(suggested),
            key="chart_type_select",
        )
    with col2:
        x_col = st.selectbox(
            "X-axis / Category",
            all_x_candidates,
            index=all_x_candidates.index(default_x),
            key="chart_x_select",
        )
    with col3:
        y_col = st.selectbox(
            "Y-axis / Value",
            numeric_cols,
            index=numeric_cols.index(default_y),
            key="chart_y_select",
        )

    try:
        chart, aggregated = build_altair_chart(
            df, chart_type, x_col, y_col, date_cols=date_cols
        )
        if aggregated:
            st.caption(
                f"Note: duplicate '{x_col}' entries were summed by '{y_col}' for plotting."
            )
        if chart_type == "Pie" and df[x_col].astype(str).nunique() > 12:
            st.caption(
                "Tip: Pie charts are easier to read with fewer categories; try Bar chart for many items."
            )
        st.altair_chart(chart, width="stretch")
    except Exception as e:
        st.warning(f"Could not render chart: {e}")


# ---------------- Streamlit App ----------------

st.set_page_config(page_title="SQL Query Assistant", layout="centered")
st.header("Gemini App To Retrieve SQL Data")

client = get_client()

uploaded_files = st.file_uploader(
    "Upload a SQLite database, CSV, or Excel file (optional)",
    type=["db", "sqlite", "sqlite3", "csv", "xlsx"],
    accept_multiple_files=True,
    help=(
        "Upload a .db/.sqlite/.sqlite3 file, OR one/more .csv/.xlsx files "
        "(they are automatically converted into a SQLite database—each Excel "
        "sheet becomes its own table). Leave empty to use a local database."
    ),
)

db_path = None
db_label = None
is_converted = False

try:
    if uploaded_files:
        db_uploads = [
            f for f in uploaded_files if Path(f.name).suffix.lower() in DB_EXTENSIONS
        ]
        tabular_uploads = [
            f
            for f in uploaded_files
            if Path(f.name).suffix.lower() in TABULAR_EXTENSIONS
        ]

        if db_uploads and tabular_uploads:
            raise ValueError(
                "Please upload either a SQLite database file OR CSV/Excel files, not both together."
            )
        if len(db_uploads) > 1:
            raise ValueError("Please upload only one SQLite database file at a time.")

        if db_uploads:
            db_path = save_uploaded_db(db_uploads[0])
            db_label = db_uploads[0].name
        elif tabular_uploads:
            db_path = convert_tabular_files_to_db(tabular_uploads)
            db_label = (
                f"{tabular_uploads[0].name} (converted to SQLite)"
                if len(tabular_uploads) == 1
                else f"{len(tabular_uploads)} files (converted to SQLite)"
            )
            is_converted = True
    else:
        local_dbs = list_local_dbs()
        if len(local_dbs) == 1:
            db_path = local_dbs[0]
            db_label = local_dbs[0]
        elif len(local_dbs) > 1:
            db_label = st.selectbox("Or select a local database", local_dbs)
            db_path = db_label
        else:
            st.info(
                "No local database found. Upload a SQLite, CSV, or Excel file above to get started."
            )
except Exception as e:
    st.error(f"Database error: {e}")
    st.stop()

if db_path:
    try:
        table_names, schema_text = get_schema(db_path)
    except Exception as e:
        st.error(f"Failed to inspect '{db_label}': {e}")
        st.stop()

    if not table_names:
        st.warning(f"Database '{db_label}' has no tables or views.")
        st.stop()

    st.caption(
        f"Active database: **{db_label}** — {len(table_names)} "
        f"table{'s' if len(table_names) != 1 else ''}: {', '.join(table_names)}"
    )

    if is_converted:
        st.download_button(
            label="Download converted SQLite (.db)",
            data=Path(db_path).read_bytes(),
            file_name="converted_data.db",
            mime="application/x-sqlite3",
        )

    with st.expander("View detected database schema"):
        st.code(schema_text, language="sql")

    db_signature = f"{db_label}|{db_path}|{len(table_names)}"
    if st.session_state.get("db_signature") != db_signature:
        st.session_state["db_signature"] = db_signature
        st.session_state.pop("last_result", None)

    question = st.text_input("Input: ", key="input")
    submit = st.button("Ask the question")

    if submit:
        if not question.strip():
            st.warning("Please enter a question.")
        else:
            with st.spinner("Generating and running SQL query..."):
                try:
                    sql_query, df, model_used = run_question(
                        client, schema_text, question, db_path
                    )
                    df = ensure_unique_df_columns(df)
                    st.session_state["last_result"] = {
                        "question": question,
                        "sql": sql_query,
                        "df": df,
                        "model": model_used,
                    }
                    # Reset chart widgets so the new question gets its suggested defaults
                    for widget_key in (
                        "chart_type_select",
                        "chart_x_select",
                        "chart_y_select",
                    ):
                        st.session_state.pop(widget_key, None)
                except Exception as e:
                    st.session_state.pop("last_result", None)
                    st.error(f"Error: {e}")

    last_result = st.session_state.get("last_result")
    if last_result is not None:
        sql_query = last_result["sql"]
        df = last_result["df"]
        asked_question = last_result["question"]

        st.subheader("Generated SQL")
        st.code(sql_query, language="sql")
        st.subheader("The Response is")
        if df.empty:
            st.info("Query ran successfully, but returned 0 rows.")
        else:
            st.dataframe(df, width="stretch")
            st.download_button(
                label="Download results (CSV)",
                data=df.to_csv(index=False).encode("utf-8"),
                file_name="query_results.csv",
                mime="text/csv",
            )
            render_visualization(df, asked_question)
