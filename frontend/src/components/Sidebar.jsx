import React, { useEffect, useState } from "react";
import { downloadDatabase } from "../api.js";
import { formatBytes } from "../utils/theme.js";

// Full-height left sidebar (slide-out drawer on mobile & tablet, static on lg+).
export default function Sidebar({
  open,
  db,
  localDbs,
  savedChats,
  currentChatId,
  user,
  onSignOut,
  onGoHome,
  onNewChat,
  onSelectLocalDb,
  onOpenSchema,
  onOpenChat,
  onRenameChat,
  onDeleteChat,
  onClearChats,
  onCloseSidebar,
  onOpenSettings,
}) {
  const [menuState, setMenuState] = useState(null); // { chat, top, left }

  useEffect(() => {
    if (!menuState) return;
    function close() {
      setMenuState(null);
    }
    function handleKey(e) {
      if (e.key === "Escape") close();
    }
    window.addEventListener("click", close);
    window.addEventListener("resize", close);
    window.addEventListener("keydown", handleKey);
    return () => {
      window.removeEventListener("click", close);
      window.removeEventListener("resize", close);
      window.removeEventListener("keydown", handleKey);
    };
  }, [menuState]);

  function handleToggleMenu(e, chat) {
    e.stopPropagation();
    if (menuState?.chat.id === chat.id) {
      setMenuState(null);
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const menuWidth = 136;
    const menuHeight = 76;
    const openUp = rect.bottom + menuHeight + 8 > window.innerHeight;
    setMenuState({
      chat,
      top: openUp ? rect.top - menuHeight - 4 : rect.bottom + 4,
      left: Math.max(8, rect.right - menuWidth),
    });
  }
  return (
    <>
      {/* Full sidebar (always visible on lg+, slide-out drawer on mobile & tablet) */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex h-dvh w-[min(18rem,85vw)] shrink-0 flex-col border-r border-line dark:border-transparent bg-sidebar dark:bg-dark-sidebar transition-transform duration-300 lg:static lg:h-full lg:w-72 lg:translate-x-0 ${
          open ? "translate-x-0 shadow-2xl lg:shadow-none" : "-translate-x-full"
        }`}
      >
      {/* Top: Logo + Name + subtle Home/Close icons */}
      <div className="flex shrink-0 items-center justify-between gap-2 px-4 pt-3.5 pb-2">
        <button
          type="button"
          onClick={onGoHome}
          title="Back to Home"
          className="flex min-w-0 cursor-pointer items-center gap-2.5 text-ink dark:text-dark-ink transition hover:opacity-75"
        >
          <img src="/logo.png" alt="QueryMind" className="qm-logo h-6 w-6 shrink-0 object-contain" />
          <span className="truncate text-[15px] font-bold tracking-tight">QueryMind</span>
        </button>

        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={onGoHome}
            title="Home"
            aria-label="Back to Home"
            className="grid h-8 w-8 cursor-pointer place-items-center rounded-lg text-ink-muted dark:text-dark-muted transition hover:bg-surface dark:hover:bg-dark-elevated hover:text-ink dark:hover:text-dark-ink"
          >
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 10.5 12 3l9 7.5" />
              <path d="M5 9.5V20a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9.5" />
            </svg>
          </button>

          {onCloseSidebar && (
            <button
              type="button"
              onClick={onCloseSidebar}
              title="Close sidebar"
              aria-label="Close sidebar"
              className="grid h-8 w-8 cursor-pointer place-items-center rounded-lg text-ink-muted dark:text-dark-muted transition hover:bg-surface dark:hover:bg-dark-elevated hover:text-ink dark:hover:text-dark-ink lg:hidden"
            >
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </button>
          )}
        </div>
      </div>

      {/* New chat button */}
      <div className="shrink-0 px-3 py-2">
        <button
          type="button"
          onClick={onNewChat}
          className="flex h-9 w-full cursor-pointer items-center gap-2 rounded-lg px-3 text-sm font-medium text-ink dark:text-dark-ink transition hover:bg-surface dark:hover:bg-dark-elevated"
        >
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <line x1="12" y1="5" x2="12" y2="19" />
            <line x1="5" y1="12" x2="19" y2="12" />
          </svg>
          <span>New chat</span>
        </button>
      </div>

      {/* Scrollable middle: compact dataset row + clean single-line chat list */}
      <div className="flex flex-1 flex-col gap-5 overflow-y-auto px-3 py-2">
        {/* Compact active dataset */}
        {(db || localDbs.length > 0) && (
          <section className="flex flex-col gap-1.5">
            {db && (
              <div className="flex items-center justify-between gap-2 rounded-lg bg-surface/70 dark:bg-dark-surface/70 px-3 py-2">
                <div className="min-w-0">
                  <div className="truncate text-xs font-medium text-ink dark:text-dark-ink" title={db.label}>
                    {db.label}
                  </div>
                  <div className="text-[11px] text-ink-dim dark:text-dark-dim">
                    {formatBytes(db.size_bytes)} · {db.tables.length} table{db.tables.length !== 1 ? "s" : ""}
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    onClick={onOpenSchema}
                    title="View schema"
                    className="cursor-pointer rounded-md px-2 py-1 text-[11px] font-medium text-ink-muted dark:text-dark-muted transition hover:bg-muted-bg dark:hover:bg-dark-elevated hover:text-ink dark:hover:text-dark-ink"
                  >
                    Schema
                  </button>
                  {db.is_converted && (
                    <button
                      type="button"
                      onClick={() => downloadDatabase(db.db_id, "converted_data.db")}
                      title="Download SQLite (.db)"
                      aria-label="Download SQLite database"
                      className="grid h-6 w-6 cursor-pointer place-items-center rounded-md text-ink-muted dark:text-dark-muted transition hover:bg-muted-bg dark:hover:bg-dark-elevated hover:text-ink dark:hover:text-dark-ink"
                    >
                      <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                        <polyline points="7 10 12 15 17 10" />
                        <line x1="12" y1="15" x2="12" y2="3" />
                      </svg>
                    </button>
                  )}
                </div>
              </div>
            )}

            {localDbs.length > 0 && (
              <div className="flex flex-wrap gap-1 px-1 pt-0.5">
                {localDbs.map((name) => {
                  const active = !db?.is_converted && db?.label === name;
                  return (
                    <button
                      key={name}
                      type="button"
                      onClick={() => onSelectLocalDb(name)}
                      className={`cursor-pointer rounded-md px-2 py-0.5 text-[11px] transition ${
                        active
                          ? "bg-ink dark:bg-dark-accent font-medium text-canvas dark:text-dark-accent-ink"
                          : "text-ink-muted dark:text-dark-muted hover:bg-surface dark:hover:bg-dark-elevated hover:text-ink dark:hover:text-dark-ink"
                      }`}
                    >
                      {name}
                    </button>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* Saved Chats */}
        <section className="flex min-h-0 flex-1 flex-col gap-1">
          <div className="flex items-center justify-between px-3 pb-1">
            <h2 className="text-[11px] font-medium text-ink-dim dark:text-dark-dim">
              Chats
            </h2>
            {savedChats.length > 0 && (
              <button
                type="button"
                onClick={onClearChats}
                className="cursor-pointer text-[11px] text-ink-dim dark:text-dark-dim transition hover:text-ink dark:hover:text-dark-ink"
              >
                Clear
              </button>
            )}
          </div>

          <div
            onScroll={() => menuState && setMenuState(null)}
            className="flex flex-1 flex-col gap-0.5 overflow-y-auto"
          >
            {savedChats.length === 0 ? (
              <p className="px-3 py-1 text-xs text-ink-dim dark:text-dark-dim">
                No chats yet.
              </p>
            ) : (
              savedChats.map((chat) => {
                const isActive = currentChatId === chat.id;
                const menuOpen = menuState?.chat.id === chat.id;
                return (
                  <div
                    key={chat.id}
                    className={`group flex items-center gap-1 rounded-lg px-2.5 py-1.5 transition ${
                      isActive || menuOpen
                        ? "bg-surface dark:bg-dark-elevated text-ink dark:text-dark-ink"
                        : "text-ink-muted dark:text-dark-muted hover:bg-surface/70 dark:hover:bg-dark-elevated/60 hover:text-ink dark:hover:text-dark-ink"
                    }`}
                  >
                    <button
                      type="button"
                      title={chat.title}
                      onClick={() => onOpenChat(chat.id)}
                      className="min-w-0 flex-1 cursor-pointer truncate text-left text-[13px]"
                    >
                      {chat.title}
                    </button>

                    <button
                      type="button"
                      title="Chat options"
                      aria-label="Chat options"
                      aria-expanded={menuOpen}
                      onClick={(e) => handleToggleMenu(e, chat)}
                      className={`grid h-6 w-6 shrink-0 cursor-pointer place-items-center rounded-md text-ink-dim dark:text-dark-dim transition hover:bg-muted-bg dark:hover:bg-dark-line hover:text-ink dark:hover:text-dark-ink ${
                        isActive || menuOpen
                          ? "opacity-100"
                          : "opacity-100 lg:opacity-0 lg:group-hover:opacity-100 lg:focus-within:opacity-100"
                      }`}
                    >
                      <svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor">
                        <circle cx="12" cy="5" r="1.8" />
                        <circle cx="12" cy="12" r="1.8" />
                        <circle cx="12" cy="19" r="1.8" />
                      </svg>
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </section>
      </div>

      {/* Bottom pinned Settings, with signed-in user profile below */}
      <div className="shrink-0 border-t border-line dark:border-transparent p-2.5 flex flex-col gap-1">
        <button
          type="button"
          onClick={onOpenSettings}
          className="flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-ink dark:text-dark-ink transition hover:bg-surface dark:hover:bg-dark-elevated"
        >
          <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="3" />
            <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
          </svg>
          <span>Settings</span>
        </button>

        {user && (() => {
          const displayName =
            user.user_metadata?.full_name ||
            user.user_metadata?.name ||
            (user.email ? user.email.split("@")[0] : "Account");
          const initial = (displayName[0] || "U").toUpperCase();
          return (
            <div className="flex items-center gap-2.5 rounded-lg bg-surface/70 dark:bg-dark-elevated/60 px-2.5 py-2">
              <div className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-ink dark:bg-dark-accent text-xs font-bold text-canvas dark:text-dark-accent-ink">
                {initial}
              </div>
              <div className="min-w-0 flex-1">
                <div className="truncate text-xs font-semibold text-ink dark:text-dark-ink" title={displayName}>
                  {displayName}
                </div>
                <div className="mt-0.5 flex items-center gap-1 text-[11px] text-ink-dim dark:text-dark-dim" title={user.email}>
                  <svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0">
                    <rect x="2" y="4" width="20" height="16" rx="2" />
                    <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
                  </svg>
                  <span className="truncate">{user.email}</span>
                </div>
              </div>
              <button
                type="button"
                onClick={onSignOut}
                title="Sign out"
                aria-label="Sign out"
                className="grid h-7 w-7 shrink-0 cursor-pointer place-items-center rounded-md text-ink-dim dark:text-dark-dim transition hover:bg-muted-bg dark:hover:bg-dark-line-strong hover:text-ink dark:hover:text-dark-ink"
              >
                <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                  <polyline points="16 17 21 12 16 7" />
                  <line x1="21" y1="12" x2="9" y2="12" />
                </svg>
              </button>
            </div>
          );
        })()}
      </div>
      </aside>

      {/* Dropdown menu for chat three-dots button (fixed so scroll containers never clip it) */}
      {menuState && (
        <div
          role="menu"
          onClick={(e) => e.stopPropagation()}
          style={{ top: menuState.top, left: menuState.left }}
          className="fixed z-50 w-34 rounded-xl border border-line-strong dark:border-transparent bg-surface dark:bg-dark-elevated p-1 shadow-lg animate-fade-in"
        >
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              const target = menuState.chat;
              setMenuState(null);
              onRenameChat(target);
            }}
            className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs font-medium text-ink dark:text-dark-ink transition hover:bg-muted-bg dark:hover:bg-dark-elevated"
          >
            <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 20h9" />
              <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
            </svg>
            <span>Rename</span>
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              const id = menuState.chat.id;
              setMenuState(null);
              onDeleteChat(id);
            }}
            className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs font-medium text-ink dark:text-dark-ink transition hover:bg-muted-bg dark:hover:bg-dark-elevated"
          >
            <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="3 6 5 6 21 6" />
              <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
              <path d="M10 11v6M14 11v6" />
            </svg>
            <span>Delete</span>
          </button>
        </div>
      )}
    </>
  );
}
