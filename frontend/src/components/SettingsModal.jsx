import React from "react";

// Minimal settings modal: theme, spacing, chart defaults, and chat cleanup.
export default function SettingsModal({
  open,
  theme,
  prefs,
  onClose,
  onChangeTheme,
  onUpdatePrefs,
  onClearChats,
  onResetPrefs,
}) {
  if (!open) return null;

  const rowClass =
    "flex items-center justify-between gap-4 rounded-xl border border-line dark:border-transparent bg-canvas/70 dark:bg-dark-elevated/70 px-4 py-3";
  const segWrap =
    "inline-flex shrink-0 gap-0.5 rounded-lg border border-line dark:border-transparent bg-sidebar dark:bg-dark-canvas p-0.5";
  const segBtn = (active) =>
    `cursor-pointer rounded-md px-3 py-1.5 text-xs font-semibold transition ${
      active
        ? "bg-ink dark:bg-dark-accent text-canvas dark:text-dark-accent-ink"
        : "text-ink-muted dark:text-dark-muted hover:text-ink dark:hover:text-dark-ink"
    }`;
  const actionBtn =
    "shrink-0 cursor-pointer rounded-lg border border-line-strong dark:border-transparent bg-surface dark:bg-dark-surface px-3 py-1.5 text-xs font-medium text-ink dark:text-dark-ink transition hover:bg-muted-bg dark:hover:bg-dark-canvas";

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-ink/35 dark:bg-dark-canvas/75 p-3 backdrop-blur-sm animate-fade-in sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="flex max-h-[90dvh] w-full max-w-md flex-col overflow-hidden rounded-2xl border border-line-strong dark:border-transparent bg-surface dark:bg-dark-surface shadow-xl animate-fade-up"
        role="dialog"
        aria-modal="true"
        aria-label="Settings"
      >
        <div className="flex items-center justify-between border-b border-line dark:border-dark-elevated px-5 py-3.5">
          <h3 className="text-base font-semibold text-ink dark:text-dark-ink">Settings</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="grid h-8 w-8 cursor-pointer place-items-center rounded-lg text-ink-muted dark:text-dark-muted transition hover:bg-muted-bg dark:hover:bg-dark-elevated hover:text-ink dark:hover:text-dark-ink"
          >
            <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>

        <div className="flex flex-col gap-2 overflow-y-auto p-4">
          <div className={rowClass}>
            <span className="text-sm font-medium text-ink dark:text-dark-ink">Theme</span>
            <div className={segWrap}>
              <button
                type="button"
                className={segBtn(theme === "light")}
                onClick={(e) => onChangeTheme("light", e.currentTarget)}
              >
                Light
              </button>
              <button
                type="button"
                className={segBtn(theme === "dark")}
                onClick={(e) => onChangeTheme("dark", e.currentTarget)}
              >
                Dark
              </button>
            </div>
          </div>

          <div className={rowClass}>
            <span className="text-sm font-medium text-ink dark:text-dark-ink">Spacing</span>
            <div className={segWrap}>
              <button
                type="button"
                className={segBtn(prefs.density === "comfortable")}
                onClick={() => onUpdatePrefs({ density: "comfortable" })}
              >
                Comfortable
              </button>
              <button
                type="button"
                className={segBtn(prefs.density === "compact")}
                onClick={() => onUpdatePrefs({ density: "compact" })}
              >
                Compact
              </button>
            </div>
          </div>

          <div className={rowClass}>
            <span className="text-sm font-medium text-ink dark:text-dark-ink">Default chart</span>
            <select
              value={prefs.defaultChart}
              onChange={(e) => onUpdatePrefs({ defaultChart: e.target.value })}
              className="h-8 shrink-0 rounded-lg border border-line-strong dark:border-transparent bg-surface dark:bg-dark-surface px-2.5 text-xs text-ink dark:text-dark-ink outline-none"
            >
              <option value="auto">Auto</option>
              <option value="bar">Bar</option>
              <option value="line">Line</option>
              <option value="area">Area</option>
              <option value="scatter">Scatter</option>
              <option value="pie">Donut / Pie</option>
            </select>
          </div>

          <label className={`${rowClass} cursor-pointer`}>
            <span className="text-sm font-medium text-ink dark:text-dark-ink">Auto-open chart</span>
            <input
              type="checkbox"
              checked={prefs.autoChart}
              onChange={(e) => onUpdatePrefs({ autoChart: e.target.checked })}
              className="h-4 w-4 cursor-pointer accent-ink dark:accent-dark-ink"
            />
          </label>

          <label className={`${rowClass} cursor-pointer`}>
            <span className="text-sm font-medium text-ink dark:text-dark-ink">Auto-scroll</span>
            <input
              type="checkbox"
              checked={prefs.autoScroll}
              onChange={(e) => onUpdatePrefs({ autoScroll: e.target.checked })}
              className="h-4 w-4 cursor-pointer accent-ink dark:accent-dark-ink"
            />
          </label>

          <div className={rowClass}>
            <span className="text-sm font-medium text-ink dark:text-dark-ink">Saved chats</span>
            <button
              type="button"
              className={actionBtn}
              onClick={() => {
                onClose();
                onClearChats();
              }}
            >
              Clear all
            </button>
          </div>

          <div className={rowClass}>
            <span className="text-sm font-medium text-ink dark:text-dark-ink">Defaults</span>
            <button
              type="button"
              className={actionBtn}
              onClick={(e) => onResetPrefs(e.currentTarget)}
            >
              Reset
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
