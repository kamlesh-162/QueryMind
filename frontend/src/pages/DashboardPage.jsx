import React, { useEffect, useRef, useState } from "react";
import * as api from "../api.js";
import Sidebar from "../components/Sidebar.jsx";
import WelcomeScreen from "../components/WelcomeScreen.jsx";
import ChatMessage from "../components/ChatMessage.jsx";
import Composer from "../components/Composer.jsx";
import SettingsModal from "../components/SettingsModal.jsx";
import SchemaDrawer from "../components/SchemaDrawer.jsx";

function loadSavedPrefs() {
  try {
    return {
      defaultChart: localStorage.getItem("querymind-default-chart") || "auto",
      autoChart: localStorage.getItem("querymind-auto-chart") !== "false",
      autoScroll: localStorage.getItem("querymind-auto-scroll") !== "false",
      density: localStorage.getItem("querymind-density") || "comfortable",
    };
  } catch {
    return {
      defaultChart: "auto",
      autoChart: true,
      autoScroll: true,
      density: "comfortable",
    };
  }
}

// Main ChatGPT-style dashboard page styled cleanly with Tailwind utilities.
export default function DashboardPage({ theme, user, onSignOut, onChangeTheme, onGoHome }) {
  const [db, setDb] = useState(null);
  const [localDbs, setLocalDbs] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [uploadText, setUploadText] = useState("Processing files…");
  const [dragActive, setDragActive] = useState(false);

  const [currentChatId, setCurrentChatId] = useState(null);
  const [savedChats, setSavedChats] = useState([]);
  const [messages, setMessages] = useState([]);
  const [inputValue, setInputValue] = useState("");
  const [busy, setBusy] = useState(false);

  const [prefs, setPrefs] = useState(loadSavedPrefs);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [schemaOpen, setSchemaOpen] = useState(false);
  const [toasts, setToasts] = useState([]);

  const fileInputRef = useRef(null);
  const threadRef = useRef(null);
  const msgCounter = useRef(0);

  function addToast(message, type = "info") {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4000);
  }

  function updatePrefs(patch) {
    setPrefs((prev) => {
      const next = { ...prev, ...patch };
      try {
        localStorage.setItem("querymind-default-chart", next.defaultChart);
        localStorage.setItem("querymind-auto-chart", String(next.autoChart));
        localStorage.setItem("querymind-auto-scroll", String(next.autoScroll));
        localStorage.setItem("querymind-density", next.density);
      } catch {
        // ignore storage errors
      }
      return next;
    });
  }

  function resetPrefs(originEl) {
    updatePrefs({
      defaultChart: "auto",
      autoChart: true,
      autoScroll: true,
      density: "comfortable",
    });
    onChangeTheme("light", originEl);
    addToast("Settings reset to defaults", "success");
  }

  useEffect(() => {
    async function init() {
      try {
        const data = await api.fetchDatabases();
        setLocalDbs(data.local_databases || []);
        if (data.default) {
          const selected = await api.selectLocalDatabase(data.default);
          setDb(selected);
        }
        await refreshSavedChats();
      } catch (err) {
        addToast(`Could not reach backend: ${err.message}`, "error");
      }
    }
    init();
  }, []);

  useEffect(() => {
    if (!prefs.autoScroll || !threadRef.current) return;
    threadRef.current.scrollTo({
      top: threadRef.current.scrollHeight,
      behavior: "smooth",
    });
  }, [messages, prefs.autoScroll]);

  useEffect(() => {
    function handleKey(e) {
      if (e.key === "Escape") {
        setSettingsOpen(false);
        setSchemaOpen(false);
        setSidebarOpen(false);
      }
    }
    document.addEventListener("keydown", handleKey);
    return () => document.removeEventListener("keydown", handleKey);
  }, []);

  async function refreshSavedChats() {
    try {
      const data = await api.fetchChats();
      setSavedChats(data.chats || []);
    } catch {
      // silent refresh
    }
  }

  async function handleSelectLocalDb(filename) {
    try {
      const selected = await api.selectLocalDatabase(filename);
      setDb(selected);
      if (messages.length > 0) {
        setMessages((prev) => [
          ...prev,
          { id: ++msgCounter.current, role: "system", text: `Switched dataset to ${selected.label}` },
        ]);
      }
      addToast(`Loaded ${filename}`, "success");
    } catch (err) {
      addToast(err.message, "error");
    }
  }

  async function handleFilesUpload(fileList) {
    const files = Array.from(fileList || []);
    if (!files.length) return;

    setUploading(true);
    setUploadText(
      files.length === 1 ? `Processing ${files[0].name}…` : `Converting ${files.length} files…`
    );

    try {
      const uploadedDb = await api.uploadFiles(files);
      setDb(uploadedDb);
      if (messages.length > 0) {
        setMessages((prev) => [
          ...prev,
          {
            id: ++msgCounter.current,
            role: "system",
            text: `Switched dataset to ${uploadedDb.label} (${uploadedDb.tables.length} table${uploadedDb.tables.length !== 1 ? "s" : ""})`,
          },
        ]);
      }
      addToast(
        uploadedDb.is_converted
          ? `Converted to SQLite (${uploadedDb.tables.length} table${uploadedDb.tables.length !== 1 ? "s" : ""})`
          : `Loaded ${uploadedDb.label}`,
        "success"
      );
    } catch (err) {
      addToast(err.message, "error");
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  async function handleSendQuestion(question) {
    if (!db) {
      addToast("Upload a dataset first.", "error");
      return;
    }
    if (!question.trim() || busy) return;

    const userText = question.trim();
    const userId = ++msgCounter.current;
    const replyId = ++msgCounter.current;

    setBusy(true);
    setInputValue("");
    setMessages((prev) => [
      ...prev,
      { id: userId, role: "user", text: userText },
      { id: replyId, role: "assistant", status: "loading", question: userText },
    ]);

    try {
      const result = await api.askQuestion(db.db_id, userText, currentChatId);
      if (result.chat_id) setCurrentChatId(result.chat_id);

      setMessages((prev) =>
        prev.map((m) =>
          m.id === replyId ? { ...m, status: "done", result, dbId: db.db_id } : m
        )
      );
      await refreshSavedChats();
    } catch (err) {
      if (err.chatId) setCurrentChatId(err.chatId);
      setMessages((prev) =>
        prev.map((m) =>
          m.id === replyId ? { ...m, status: "error", error: err.message } : m
        )
      );
      await refreshSavedChats();
    } finally {
      setBusy(false);
    }
  }

  async function handleOpenChat(chatId) {
    if (busy) return;
    try {
      const data = await api.fetchChat(chatId);
      setCurrentChatId(data.chat.id);

      let restoredDbId = db?.db_id || null;
      if (data.active_db) {
        setDb(data.active_db);
        restoredDbId = data.active_db.db_id;
      }

      const loadedMessages = [];
      if (!data.db_available && data.chat.db_label) {
        loadedMessages.push({
          id: ++msgCounter.current,
          role: "system",
          text: `Saved chat for ${data.chat.db_label} (re-upload file to ask new questions)`,
        });
      }

      (data.chat.messages || []).forEach((m) => {
        loadedMessages.push({ id: ++msgCounter.current, role: "user", text: m.question });
        loadedMessages.push(
          m.result
            ? {
                id: ++msgCounter.current,
                role: "assistant",
                status: "done",
                question: m.question,
                result: m.result,
                dbId: restoredDbId,
              }
            : {
                id: ++msgCounter.current,
                role: "assistant",
                status: "error",
                question: m.question,
                error: m.error || "Query failed.",
              }
        );
      });

      setMessages(loadedMessages);
      setSidebarOpen(false);
    } catch (err) {
      addToast(err.message, "error");
    }
  }

  function handleNewChat() {
    setCurrentChatId(null);
    setMessages([]);
    setSidebarOpen(false);
  }

  async function handleRenameChat(chat) {
    const nextTitle = window.prompt("Rename chat:", chat.title);
    if (!nextTitle || !nextTitle.trim()) return;
    try {
      await api.renameChat(chat.id, nextTitle.trim());
      await refreshSavedChats();
      addToast("Chat renamed", "success");
    } catch (err) {
      addToast(err.message, "error");
    }
  }

  async function handleDeleteChat(chatId) {
    try {
      await api.deleteChat(chatId);
      if (currentChatId === chatId) {
        setCurrentChatId(null);
        setMessages([]);
      }
      await refreshSavedChats();
      addToast("Chat deleted", "success");
    } catch (err) {
      addToast(err.message, "error");
    }
  }

  async function handleClearChats() {
    if (!window.confirm("Delete all saved chats permanently?")) return;
    try {
      await api.clearAllChats();
      setCurrentChatId(null);
      setSavedChats([]);
      setMessages([]);
      addToast("All saved chats deleted", "success");
    } catch (err) {
      addToast(err.message, "error");
    }
  }

  async function handleExportCsv(dbId, sql) {
    if (!dbId) {
      addToast("Re-upload this dataset to export full CSV.", "error");
      return;
    }
    try {
      await api.downloadQueryCsv(dbId, sql);
      addToast("Exported query_results.csv", "success");
    } catch (err) {
      addToast(err.message, "error");
    }
  }

  return (
    <div className="flex h-dvh w-full overflow-hidden bg-canvas dark:bg-dark-canvas text-ink dark:text-dark-ink">
      {/* Shared hidden file input */}
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept=".db,.sqlite,.sqlite3,.csv,.xlsx"
        hidden
        onChange={(e) => handleFilesUpload(e.target.files)}
      />

      {/* Mobile backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-ink/35 dark:bg-dark-canvas/65 backdrop-blur-xs lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <Sidebar
        open={sidebarOpen}
        db={db}
        localDbs={localDbs}
        savedChats={savedChats}
        currentChatId={currentChatId}
        theme={theme}
        user={user}
        onSignOut={onSignOut}
        onGoHome={onGoHome}
        onNewChat={handleNewChat}
        onSelectLocalDb={handleSelectLocalDb}
        onOpenSchema={() => {
          setSchemaOpen(true);
          setSidebarOpen(false);
        }}
        onOpenChat={handleOpenChat}
        onRenameChat={handleRenameChat}
        onDeleteChat={handleDeleteChat}
        onClearChats={handleClearChats}
        onCloseSidebar={() => setSidebarOpen(false)}
        onOpenSettings={() => {
          setSettingsOpen(true);
          setSidebarOpen(false);
        }}
      />

      {/* Main chat area */}
      <main
        className="relative flex min-w-0 flex-1 flex-col bg-canvas dark:bg-dark-canvas"
        onDragEnter={(e) => {
          e.preventDefault();
          setDragActive(true);
        }}
        onDragOver={(e) => {
          e.preventDefault();
          setDragActive(true);
        }}
        onDragLeave={(e) => {
          e.preventDefault();
          if (e.target === e.currentTarget) setDragActive(false);
        }}
        onDrop={(e) => {
          e.preventDefault();
          setDragActive(false);
          handleFilesUpload(e.dataTransfer.files);
        }}
      >
        {dragActive && (
          <div className="pointer-events-none absolute inset-3 z-20 grid place-items-center rounded-2xl border-2 border-dashed border-ink dark:border-dark-ink bg-canvas/85 dark:bg-dark-canvas/85 backdrop-blur-xs">
            <span className="text-lg font-semibold text-ink dark:text-dark-ink">
              Drop files to load dataset
            </span>
          </div>
        )}

        {/* Minimal mobile & tablet top bar (hidden on desktop) */}
        <header className="flex shrink-0 items-center justify-between border-b border-line dark:border-transparent bg-canvas/90 dark:bg-dark-surface px-3 py-2.5 backdrop-blur-md lg:hidden">
          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            aria-label="Open sidebar"
            title="Open sidebar"
            className="grid h-9 w-9 cursor-pointer place-items-center rounded-lg text-ink dark:text-dark-ink transition hover:bg-surface dark:hover:bg-dark-elevated"
          >
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
              <rect x="3" y="4" width="18" height="16" rx="2" />
              <line x1="9" y1="4" x2="9" y2="20" />
            </svg>
          </button>

          

          <button
            type="button"
            onClick={handleNewChat}
            aria-label="New chat"
            title="New chat"
            className="grid h-9 w-9 cursor-pointer place-items-center rounded-lg text-ink dark:text-dark-ink transition hover:bg-surface dark:hover:bg-dark-elevated"
          >
            <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <line x1="12" y1="5" x2="12" y2="19" />
              <line x1="5" y1="12" x2="19" y2="12" />
            </svg>
          </button>
        </header>

        <div
          ref={threadRef}
          className="flex-1 overflow-y-auto px-3 pt-4 pb-4 sm:px-6 sm:pt-6 sm:pb-6 lg:pt-8"
        >
          {messages.length === 0 ? (
            <WelcomeScreen
              db={db}
              uploading={uploading}
              uploadText={uploadText}
              onTriggerUpload={() => fileInputRef.current?.click()}
              onDropFiles={handleFilesUpload}
              onAskSuggestion={handleSendQuestion}
            />
          ) : (
            <div
              className={`mx-auto flex max-w-4xl flex-col ${
                prefs.density === "compact" ? "gap-3" : "gap-5"
              }`}
            >
              {messages.map((msg) => (
                <ChatMessage
                  key={msg.id}
                  msg={msg}
                  theme={theme}
                  prefs={prefs}
                  onExportCsv={handleExportCsv}
                  onToast={addToast}
                />
              ))}
            </div>
          )}
        </div>

        <Composer
          value={inputValue}
          onChange={setInputValue}
          onSend={handleSendQuestion}
          onTriggerUpload={() => fileInputRef.current?.click()}
          disabled={!db}
          busy={busy}
          placeholder={
            db
              ? `Ask a question about ${db.label}…`
              : "Upload a file or ask a question about your data…"
          }
        />
      </main>

      <SettingsModal
        open={settingsOpen}
        theme={theme}
        prefs={prefs}
        db={db}
        onClose={() => setSettingsOpen(false)}
        onChangeTheme={onChangeTheme}
        onUpdatePrefs={updatePrefs}
        onOpenSchema={() => setSchemaOpen(true)}
        onClearChats={handleClearChats}
        onResetPrefs={resetPrefs}
      />

      <SchemaDrawer
        open={schemaOpen}
        db={db}
        onClose={() => setSchemaOpen(false)}
      />

      {/* Toasts */}
      <div className="pointer-events-none fixed left-3 right-3 bottom-24 z-50 flex flex-col items-end gap-2 sm:left-auto sm:right-5 sm:bottom-24">
        {toasts.map((t) => (
          <div
            key={t.id}
            className="pointer-events-auto max-w-full sm:max-w-xs rounded-xl border border-line-strong dark:border-transparent bg-ink dark:bg-dark-elevated px-4 py-2.5 text-xs font-medium text-canvas dark:text-dark-ink shadow-lg animate-fade-up"
          >
            {t.message}
          </div>
        ))}
      </div>
    </div>
  );
}
