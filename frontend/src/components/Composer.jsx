import React, { useRef } from "react";

// Sticky bottom ChatGPT-style input box with a paperclip upload button.
export default function Composer({
  value,
  onChange,
  onSend,
  onTriggerUpload,
  disabled,
  busy,
  placeholder,
}) {
  const textareaRef = useRef(null);

  function autoResize(el) {
    el.style.height = "auto";
    el.style.height = Math.min(el.scrollHeight, 150) + "px";
  }

  function handleSubmit(e) {
    e.preventDefault();
    if (!disabled && !busy && value.trim()) {
      onSend(value.trim());
      if (textareaRef.current) textareaRef.current.style.height = "auto";
    }
  }

  function handleKeyDown(e) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSubmit(e);
    }
  }

  return (
    <div className="shrink-0 bg-gradient-to-b from-transparent via-canvas/85 to-canvas dark:via-dark-canvas/85 dark:to-dark-canvas px-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))] pt-2 sm:px-6 sm:pb-3.5 sm:pt-2.5">
      <form
        onSubmit={handleSubmit}
        className="mx-auto flex max-w-4xl items-end gap-2 rounded-2xl border border-line-strong dark:border-transparent bg-surface dark:bg-dark-surface p-2 shadow-[0_12px_30px_rgba(29,29,31,0.06),0_2px_6px_rgba(29,29,31,0.03)] dark:shadow-none transition-all duration-200 hover:-translate-y-0.5 dark:hover:bg-dark-elevated/90 focus-within:-translate-y-0.5 focus-within:border-ink/40 dark:focus-within:border-transparent focus-within:shadow-[0_16px_38px_rgba(29,29,31,0.08),0_4px_10px_rgba(29,29,31,0.04)] dark:focus-within:bg-dark-elevated dark:focus-within:shadow-none"
      >
        <button
          type="button"
          onClick={onTriggerUpload}
          title="Upload or replace dataset"
          aria-label="Upload file"
          className="grid h-9 w-9 shrink-0 cursor-pointer place-items-center rounded-full text-ink-muted dark:text-dark-muted transition hover:bg-muted-bg dark:hover:bg-dark-elevated hover:text-ink dark:hover:text-dark-ink"
        >
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48" />
          </svg>
        </button>

        <textarea
          ref={textareaRef}
          rows={1}
          value={value}
          placeholder={placeholder}
          disabled={disabled}
          onChange={(e) => {
            onChange(e.target.value);
            autoResize(e.target);
          }}
          onKeyDown={handleKeyDown}
          className="max-h-36 flex-1 resize-none border-none bg-transparent py-2 px-1 text-base leading-relaxed text-ink dark:text-dark-ink placeholder:text-ink-dim dark:placeholder:text-dark-dim outline-none disabled:cursor-not-allowed disabled:opacity-55 sm:text-sm"
        />

        <button
          type="submit"
          disabled={disabled || busy || !value.trim()}
          aria-label="Send question"
          title="Send"
          className="grid h-9 w-9 shrink-0 cursor-pointer place-items-center rounded-full bg-ink dark:bg-dark-accent text-canvas dark:text-dark-accent-ink transition hover:opacity-85 disabled:cursor-not-allowed disabled:opacity-35"
        >
          <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
            <line x1="12" y1="19" x2="12" y2="5" />
            <polyline points="5 12 12 5 19 12" />
          </svg>
        </button>
      </form>
    </div>
  );
}
