import React from "react";

// Clean centered empty-chat screen: logo, heading, and drag-and-drop uploader.
export default function WelcomeScreen({
  db,
  uploading,
  uploadText,
  onTriggerUpload,
  onDropFiles,
}) {
  return (
    <div className="mx-auto mt-[6vh] max-w-xl px-1 text-center animate-fade-up sm:mt-[10vh] sm:px-0">
      <div className="mx-auto mb-4 flex h-11 w-11 items-center justify-center sm:h-12 sm:w-12">
        <img src="/logo.png" alt="QueryMind" className="qm-logo h-10 w-10 object-contain sm:h-11 sm:w-11" />
      </div>

      <h1 className="mb-6 break-words text-xl font-semibold tracking-tight text-ink dark:text-dark-ink sm:text-3xl">
        {db ? `Ask anything about ${db.label}` : "Upload data to start chatting"}
      </h1>

      <div
        role="button"
        tabIndex={0}
        onClick={onTriggerUpload}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") onTriggerUpload();
        }}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          e.stopPropagation();
          onDropFiles(e.dataTransfer.files);
        }}
        className="mx-auto flex max-w-md cursor-pointer flex-col items-center rounded-2xl border border-dashed border-line-strong dark:border-transparent bg-surface dark:bg-dark-surface px-4 py-6 transition hover:border-ink hover:bg-muted-bg/60 dark:hover:bg-dark-elevated sm:px-6 sm:py-8"
      >
        <div className="mb-3 grid h-11 w-11 place-items-center rounded-xl bg-muted-bg dark:bg-dark-elevated text-ink dark:text-dark-ink">
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
            <polyline points="17 8 12 3 7 8" />
            <line x1="12" y1="3" x2="12" y2="15" />
          </svg>
        </div>
        <p className="text-sm font-medium text-ink dark:text-dark-ink">
          Drop files here or <span className="underline underline-offset-2">browse</span>
        </p>
        <p className="mt-1 text-xs text-ink-dim dark:text-dark-dim">
          .db · .csv · .xlsx
        </p>
      </div>

      {uploading && (
        <div className="mx-auto mt-3 inline-flex items-center gap-2.5 rounded-xl border border-line dark:border-transparent bg-surface dark:bg-dark-surface px-4 py-2 text-xs font-medium text-ink dark:text-dark-ink">
          <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-line-strong border-t-ink dark:border-dark-line-strong dark:border-t-dark-ink" />
          <span>{uploadText}</span>
        </div>
      )}
    </div>
  );
}
