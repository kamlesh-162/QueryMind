// All communication with our FastAPI backend lives in this one file.
// Uses VITE_API_BASE when deployed separately (e.g. Vercel -> Render),
// and attaches the Supabase Bearer token automatically when signed in.
import { getAccessToken } from "./lib/supabase.js";

const API_BASE = (import.meta.env.VITE_API_BASE || "").trim().replace(/\/+$/, "");

async function apiFetch(path, options = {}) {
  const token = await getAccessToken();
  const headers = new Headers(options.headers || {});
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }
  return fetch(`${API_BASE}${path}`, { ...options, headers });
}

async function readJson(res) {
  const data = await res.json();
  if (!res.ok) {
    const message =
      typeof data.detail === "string"
        ? data.detail
        : data.detail?.message || "Something went wrong";
    const err = new Error(message);
    err.status = res.status;
    err.chatId = data.detail?.chat_id || null;
    throw err;
  }
  return data;
}

export async function fetchDatabases() {
  return readJson(await apiFetch("/api/databases"));
}

export async function selectLocalDatabase(filename) {
  return readJson(
    await apiFetch("/api/databases/select", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ filename }),
    })
  );
}

export async function uploadFiles(fileList) {
  const formData = new FormData();
  Array.from(fileList).forEach((file) => formData.append("files", file));
  return readJson(await apiFetch("/api/upload", { method: "POST", body: formData }));
}

export function getDownloadDbUrl(dbId) {
  return `${API_BASE}/api/databases/${dbId}/download`;
}

export async function downloadDatabase(dbId, filename = "database.db") {
  const res = await apiFetch(`/api/databases/${dbId}/download`);
  if (!res.ok) await readJson(res);
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export async function askQuestion(dbId, question, chatId = null) {
  return readJson(
    await apiFetch("/api/query", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ db_id: dbId, question, chat_id: chatId }),
    })
  );
}

export async function downloadQueryCsv(dbId, sql) {
  const res = await apiFetch("/api/query/csv", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ db_id: dbId, sql }),
  });
  if (!res.ok) {
    await readJson(res);
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "query_results.csv";
  a.click();
  URL.revokeObjectURL(url);
}

export async function fetchChats() {
  return readJson(await apiFetch("/api/chats"));
}

export async function fetchChat(chatId) {
  return readJson(await apiFetch(`/api/chats/${chatId}`));
}

export async function renameChat(chatId, title) {
  return readJson(
    await apiFetch(`/api/chats/${chatId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title }),
    })
  );
}

export async function deleteChat(chatId) {
  return readJson(await apiFetch(`/api/chats/${chatId}`, { method: "DELETE" }));
}

export async function clearAllChats() {
  return readJson(await apiFetch("/api/chats", { method: "DELETE" }));
}
