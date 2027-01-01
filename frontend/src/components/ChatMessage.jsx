import React, { useEffect, useState } from "react";
import DataTable from "./DataTable.jsx";
import ChartView from "./ChartView.jsx";

const THINKING_STAGES = [
  "Analyzing schema…",
  "Generating SQL query…",
  "Running read-only query…",
  "Preparing table & chart…",
];

// Formats SQL neatly across lines so it reads clearly without horizontal scrolling.
function formatSql(raw) {
  if (!raw) return "";
  const sql = String(raw).trim().replace(/\s+/g, " ");
  // Protect quoted strings/identifiers so keywords inside them are never split.
  const tokens = [];
  const masked = sql.replace(/'(?:''|[^'])*'|"(?:""|[^"])*"/g, (m) => {
    tokens.push(m);
    return `__SQLTOK_${tokens.length - 1}__`;
  });

  const formatted = masked
    .replace(
      /\s+(LEFT\s+OUTER\s+JOIN|RIGHT\s+OUTER\s+JOIN|FULL\s+OUTER\s+JOIN|INNER\s+JOIN|LEFT\s+JOIN|RIGHT\s+JOIN|CROSS\s+JOIN|JOIN|FROM|WHERE|GROUP\s+BY|HAVING|ORDER\s+BY|UNION\s+ALL|UNION|LIMIT|OFFSET|SET|VALUES)\b/gi,
      "\n$1"
    )
    .replace(/\s+(AND|OR)\b/gi, "\n  $1");

  const lines = formatted.split("\n").map((line) => {
    // Wrap long SELECT column lists onto indented lines.
    if (/^SELECT\b/i.test(line) && line.length > 52) {
      let depth = 0;
      const parts = [];
      let start = 0;
      for (let i = 0; i < line.length; i++) {
        if (line[i] === "(") depth++;
        else if (line[i] === ")") depth--;
        else if (line[i] === "," && depth === 0) {
          parts.push(line.slice(start, i + 1).trim());
          start = i + 1;
        }
      }
      parts.push(line.slice(start).trim());
      if (parts.length > 1) {
        const first = parts[0].replace(/^(SELECT(?:\s+DISTINCT)?)\s+/i, "$1\n  ");
        return [first, ...parts.slice(1).map((p) => `  ${p}`)].join("\n");
      }
    }
    return line;
  });

  return lines.join("\n").replace(/__SQLTOK_(\d+)__/g, (_, idx) => tokens[Number(idx)]);
}

// Renders one chat turn: system notice, user bubble, thinking loader, error, or answer/visualize/SQL view.
export default function ChatMessage({ msg, theme, prefs, onToast }) {
  const autoOpenChart =
    msg.result &&
    prefs.autoChart &&
    /\b(chart|graph|plot|visualiz|pie|donut|bar chart|line chart|scatter)\b/i.test(
      msg.question
    ) &&
    Boolean(msg.result.suggested_chart);

  const [activeTab, setActiveTab] = useState(autoOpenChart ? "chart" : "table");
  const [copied, setCopied] = useState(false);
  const [stageIdx, setStageIdx] = useState(0);

  const compact = prefs.density === "compact";

  useEffect(() => {
    if (msg.status !== "loading") return;
    setStageIdx(0);
    const timer = setInterval(() => {
      setStageIdx((prev) => (prev < THINKING_STAGES.length - 1 ? prev + 1 : prev));
    }, 650);
    return () => clearInterval(timer);
  }, [msg.status]);

  if (msg.role === "system") {
    return (
      <div className="max-w-full self-center break-words rounded-2xl border border-line dark:border-transparent bg-muted-bg/80 dark:bg-dark-surface px-3.5 py-1 text-center text-xs text-ink-muted dark:text-dark-muted animate-fade-up sm:rounded-full">
        {msg.text}
      </div>
    );
  }

  if (msg.role === "user") {
    return (
      <div className="flex justify-end animate-fade-up">
        <div
          className={`max-w-[88%] sm:max-w-[74%] whitespace-pre-wrap break-words rounded-2xl rounded-br-sm bg-ink dark:bg-dark-ink text-canvas dark:text-dark-canvas font-medium leading-relaxed ${
            compact ? "px-3 py-2 text-xs sm:px-3.5" : "px-3.5 py-2 text-sm sm:px-4 sm:py-2.5"
          }`}
        >
          {msg.text}
        </div>
      </div>
    );
  }

  const avatar = (
    <div className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-lg border border-line dark:border-transparent bg-sidebar dark:bg-dark-elevated p-1 sm:h-8 sm:w-8 sm:p-1.5">
      <img src="/logo.png" alt="QueryMind" className="qm-logo h-full w-full object-contain" />
    </div>
  );

  if (msg.status === "loading") {
    return (
      <div className="flex items-start gap-2 animate-fade-up sm:gap-3">
        {avatar}
        <div className="inline-flex items-center gap-3 rounded-2xl rounded-tl-sm border border-line dark:border-transparent bg-surface dark:bg-dark-surface px-4 py-3">
          <div className="inline-flex gap-1">
            <span className="typing-dot h-1.5 w-1.5 rounded-full bg-ink-muted dark:bg-dark-muted" />
            <span className="typing-dot h-1.5 w-1.5 rounded-full bg-ink-muted dark:bg-dark-muted" />
            <span className="typing-dot h-1.5 w-1.5 rounded-full bg-ink-muted dark:bg-dark-muted" />
          </div>
          <span className="text-xs text-ink-muted dark:text-dark-muted">
            {THINKING_STAGES[stageIdx]}
          </span>
        </div>
      </div>
    );
  }

  if (msg.status === "error") {
    return (
      <div className="flex items-start gap-2 animate-fade-up sm:gap-3">
        {avatar}
        <div className="min-w-0 flex-1 rounded-2xl rounded-tl-sm border border-line-strong dark:border-transparent bg-surface dark:bg-dark-surface px-4 py-3">
          <strong className="block text-sm font-semibold text-ink dark:text-dark-ink">
            Couldn&apos;t answer that
          </strong>
          <p className="mt-1 text-xs leading-relaxed text-ink-muted dark:text-dark-muted">
            {msg.error}
          </p>
        </div>
      </div>
    );
  }

  const result = msg.result;

  async function handleCopySql() {
    try {
      await navigator.clipboard.writeText(result.sql);
      setCopied(true);
      setTimeout(() => setCopied(false), 1400);
    } catch {
      onToast?.("Could not copy SQL.", "error");
    }
  }

  return (
    <div className="flex items-start gap-2 animate-fade-up sm:gap-3">
      {avatar}

      <div
        className={`min-w-0 flex-1 rounded-2xl rounded-tl-sm border border-line dark:border-transparent bg-surface dark:bg-dark-surface ${
          compact ? "p-2.5 sm:p-3" : "p-3 sm:p-4"
        }`}
      >
        {/* Minimal tabs: Answer, Visualize & SQL */}
        <div
          className="mb-3 inline-flex max-w-full gap-1 rounded-lg border border-line dark:border-transparent bg-canvas dark:bg-dark-elevated p-1"
          role="tablist"
        >
          {[
            { id: "table", label: "Answer" },
            { id: "chart", label: "Visualize" },
            { id: "sql", label: "SQL" },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`cursor-pointer rounded-md px-3 py-1 text-xs font-semibold transition ${
                activeTab === tab.id
                  ? "bg-ink dark:bg-dark-accent text-canvas dark:text-dark-accent-ink"
                  : "text-ink-muted dark:text-dark-muted hover:text-ink dark:hover:text-dark-ink"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {activeTab === "table" && <DataTable result={result} compact={compact} />}

        {activeTab === "chart" && (
          <ChartView
            result={result}
            theme={theme}
            defaultChartPref={prefs.defaultChart}
            compact={compact}
          />
        )}

        {activeTab === "sql" && (
          <div className="overflow-hidden rounded-xl border border-line dark:border-transparent bg-canvas dark:bg-dark-elevated/60">
            <div className="flex items-center justify-between gap-2 border-b border-line dark:border-dark-elevated bg-muted-bg dark:bg-dark-elevated px-3.5 py-2">
              <span className="text-xs font-medium text-ink-muted dark:text-dark-muted">SQL Query</span>
              <button
                type="button"
                onClick={handleCopySql}
                className="cursor-pointer rounded-md border border-line-strong dark:border-transparent bg-surface dark:bg-dark-surface px-2.5 py-1 text-[11px] font-medium text-ink dark:text-dark-ink transition hover:opacity-80"
              >
                {copied ? "Copied" : "Copy"}
              </button>
            </div>
            <pre className="m-0 whitespace-pre-wrap break-words p-4 font-mono text-xs leading-relaxed text-ink dark:text-dark-ink">
              <code>{formatSql(result.sql)}</code>
            </pre>
          </div>
        )}
      </div>
    </div>
  );
}
