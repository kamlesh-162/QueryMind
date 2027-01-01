import React from "react";

// Slide-out drawer showing the detected SQLite CREATE TABLE schema.
export default function SchemaDrawer({ open, db, onClose }) {
  if (!open || !db) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-ink/35 dark:bg-dark-canvas/70 backdrop-blur-sm animate-fade-in"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <aside
        className="flex h-dvh w-full max-w-xl flex-col border-l border-line dark:border-transparent bg-surface dark:bg-dark-surface animate-slide-in"
        role="dialog"
        aria-label="Database Schema"
      >
        <div className="flex items-center justify-between gap-3 border-b border-line dark:border-dark-elevated px-4 py-3.5 sm:px-6 sm:py-4">
          <div>
            <h3 className="text-base font-semibold text-ink dark:text-dark-ink">
              Database Schema
            </h3>
            <p className="mt-0.5 text-xs text-ink-muted dark:text-dark-muted">
              {db.label} · {db.tables.length} table(s)
            </p>
          </div>
          <button
            type="button"
            className="grid h-9 w-9 cursor-pointer place-items-center rounded-lg border border-line dark:border-transparent text-ink-muted dark:text-dark-muted transition hover:bg-muted-bg dark:hover:bg-dark-elevated hover:text-ink dark:hover:text-dark-ink"
            onClick={onClose}
            aria-label="Close schema drawer"
          >
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>

        <div className="flex-1 overflow-auto p-3.5 sm:p-5">
          <pre className="m-0 whitespace-pre-wrap break-words rounded-xl border border-line dark:border-transparent bg-canvas dark:bg-dark-elevated p-4 font-mono text-xs leading-relaxed text-ink dark:text-dark-ink">
            <code>{db.schema_text}</code>
          </pre>
        </div>
      </aside>
    </div>
  );
}
