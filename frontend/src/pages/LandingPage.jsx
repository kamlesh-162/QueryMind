import React, { useState } from "react";

const SHOWCASE_SLIDES = [
  { id: "bar", label: "Bar", src: "/preview-bar.png", alt: "QueryMind dashboard showing a colorful department salary bar chart" },
  { id: "area", label: "Area", src: "/preview-area.png", alt: "QueryMind dashboard showing an average salary area chart" },
  { id: "donut", label: "Donut", src: "/dashboard-preview.png", alt: "QueryMind dashboard showing an interactive employee donut chart" },
];

// Clean editorial Landing Page built with pure Tailwind utilities.
export default function LandingPage({ theme, onChangeTheme, onStart }) {
  const [heroPrompt, setHeroPrompt] = useState("");
  const [activeSlide, setActiveSlide] = useState(0);
  const [paused, setPaused] = useState(false);

  function scrollToTop() {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function handleToggleTheme(e) {
    const next = theme === "light" ? "dark" : "light";
    onChangeTheme(next, e.currentTarget);
  }

  function handleHeroSubmit(e) {
    e.preventDefault();
    onStart();
  }

  return (
    <div className="min-h-screen bg-canvas dark:bg-dark-canvas text-ink dark:text-dark-ink">
      {/* Minimal Sticky Navbar */}
      <header className="sticky top-0 z-40 border-b border-line dark:border-transparent bg-canvas/90 dark:bg-dark-canvas/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-4 py-3 sm:px-6 sm:py-3.5">
          <button
            type="button"
            onClick={scrollToTop}
            className="flex shrink-0 cursor-pointer items-center gap-2 text-ink dark:text-dark-ink sm:gap-2.5"
          >
            <img src="/logo.png" alt="QueryMind" className="qm-logo h-7 w-7 object-contain sm:h-8 sm:w-8" />
            <span className="text-sm font-bold tracking-tight sm:text-base">QueryMind</span>
          </button>

          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            <nav className="mr-3 hidden items-center gap-7 md:flex" aria-label="Landing navigation">
              <a href="#features" className="text-sm font-medium text-ink-muted dark:text-dark-muted no-underline transition hover:text-ink dark:hover:text-dark-ink">
                Features
              </a>
              <a href="#useCases" className="text-sm font-medium text-ink-muted dark:text-dark-muted no-underline transition hover:text-ink dark:hover:text-dark-ink">
                Use cases
              </a>
              <a href="#security" className="text-sm font-medium text-ink-muted dark:text-dark-muted no-underline transition hover:text-ink dark:hover:text-dark-ink">
                Security
              </a>
            </nav>

            <button
              type="button"
              onClick={onStart}
              className="inline-flex h-9 cursor-pointer items-center justify-center rounded-lg bg-ink dark:bg-dark-accent px-4 text-sm font-semibold text-canvas dark:text-dark-accent-ink transition hover:opacity-85"
            >
              <span>Start</span>
            </button>

            <button
              type="button"
              onClick={handleToggleTheme}
              aria-label="Toggle light and dark theme"
              title="Toggle theme"
              className="grid h-9 w-9 cursor-pointer place-items-center rounded-lg border border-line-strong dark:border-transparent dark:bg-dark-surface text-ink dark:text-dark-ink transition hover:bg-surface dark:hover:bg-dark-elevated"
            >
              {theme === "light" ? (
                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
                </svg>
              ) : (
                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="4" />
                  <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
                </svg>
              )}
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 pb-16 sm:px-6 sm:pb-20">
        {/* 1. RNGS-inspired Full-Height Centered Editorial Hero */}
        <section className="flex min-h-[calc(100dvh-4.25rem)] flex-col items-center justify-center pt-14 pb-8 text-center animate-fade-up sm:pt-20 sm:pb-12 lg:pt-10 lg:pb-10">
          <div className="w-full px-1 sm:px-0">
            <h1 className="mx-auto max-w-5xl text-[clamp(2.75rem,8.4vw,5.25rem)] font-extrabold uppercase leading-[0.96] tracking-[-0.04em] text-ink dark:text-dark-ink lg:text-[4.2rem]">
              <span className="block">Your data.</span>
              <span className="block">
                Your{" "}
                <span className="relative inline-block whitespace-nowrap px-2.5 py-0.5 align-baseline -rotate-2">
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 360 110"
                    preserveAspectRatio="none"
                    className="pointer-events-none absolute -inset-x-2 inset-y-0.5 h-[calc(100%-0.15rem)] w-[calc(100%+1rem)] text-ink dark:text-dark-ink"
                  >
                    <path
                      d="M12,24 C65,12 145,18 228,12 C285,8 325,14 348,24 C356,34 352,66 346,84 C315,96 245,92 170,96 C95,100 38,94 14,84 C4,70 6,36 12,24 Z"
                      fill="currentColor"
                    />
                  </svg>
                  <span className="relative z-10 inline-block font-['Permanent_Marker',cursive] text-[0.96em] font-normal tracking-[-0.01em] text-canvas dark:text-dark-canvas">
                    questions
                  </span>
                </span>
              </span>
              <span className="block mt-1">Instant answers.</span>
            </h1>

            
          </div>

          <form
            onSubmit={handleHeroSubmit}
            className="mx-auto mt-8 flex w-full max-w-2xl flex-col gap-2 rounded-3xl border border-line-strong/80 dark:border-dark-line-strong bg-transparent p-3 text-left transition-colors duration-200 focus-within:border-ink/60 dark:focus-within:border-dark-accent/70 sm:mt-10 sm:p-4 lg:mt-7"
          >
            <textarea
              rows={2}
              placeholder="Ask a question about your database or spreadsheet…"
              value={heroPrompt}
              onChange={(e) => setHeroPrompt(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  onStart();
                }
              }}
              className="w-full resize-none border-none bg-transparent px-1.5 pt-0.5 text-base leading-relaxed text-ink dark:text-dark-ink placeholder:text-ink-dim dark:placeholder:text-dark-dim outline-none lg:text-lg"
            />

            <div className="flex items-center justify-between pt-1">
              <button
                type="button"
                onClick={onStart}
                title="Add dataset"
                aria-label="Add dataset"
                className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full border border-line dark:border-transparent dark:bg-dark-elevated text-ink-muted dark:text-dark-muted transition hover:border-line-strong dark:hover:border-transparent hover:bg-muted-bg/60 dark:hover:bg-dark-line-strong hover:text-ink dark:hover:text-dark-ink sm:h-10 sm:w-10"
              >
                <svg
                  viewBox="0 0 24 24"
                  width="18"
                  height="18"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.1"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <line x1="12" y1="5" x2="12" y2="19" />
                  <line x1="5" y1="12" x2="19" y2="12" />
                </svg>
              </button>

              <button
                type="submit"
                aria-label="Send question"
                title="Send"
                className="group inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full bg-ink dark:bg-dark-accent text-canvas dark:text-dark-accent-ink transition hover:opacity-85 active:scale-95 sm:h-10 sm:w-10"
              >
                <svg
                  viewBox="0 0 24 24"
                  width="15"
                  height="15"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="-rotate-90 transition-transform duration-200 ease-out group-hover:-translate-y-0.5 group-active:-translate-y-2"
                >
                  <line x1="5" y1="12" x2="19" y2="12" />
                  <polyline points="12 5 19 12 12 19" />
                </svg>
              </button>
            </div>
          </form>

          {/* Mobile & Tablet (< lg): animated showcase switcher with synced bottom timer line */}
          <div
            className="mx-auto mt-10 w-full max-w-4xl sm:mt-14 lg:hidden"
            onMouseEnter={() => setPaused(true)}
            onMouseLeave={() => setPaused(false)}
          >
            <div className="mb-3 flex justify-center">
              <div className="inline-flex gap-1 rounded-full border border-line dark:border-transparent bg-surface dark:bg-dark-surface p-1">
                {SHOWCASE_SLIDES.map((slide, idx) => (
                  <button
                    key={slide.id}
                    type="button"
                    onClick={() => setActiveSlide(idx)}
                    className={`cursor-pointer rounded-full px-4 py-1 text-xs font-semibold transition ${
                      activeSlide === idx
                        ? "bg-ink dark:bg-dark-accent text-canvas dark:text-dark-accent-ink"
                        : "text-ink-muted dark:text-dark-muted hover:text-ink dark:hover:text-dark-ink"
                    }`}
                  >
                    {slide.label}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={onStart}
              aria-label="Open QueryMind Dashboard"
              className="group relative block w-full cursor-pointer overflow-hidden rounded-2xl border border-line dark:border-transparent bg-[#09090b] p-2 shadow-[0_24px_60px_rgba(29,29,31,0.14)] dark:shadow-none transition duration-300 hover:-translate-y-0.5 hover:shadow-[0_28px_70px_rgba(29,29,31,0.18)] sm:rounded-3xl sm:p-4"
            >
              <div className="relative aspect-[900/430] w-full overflow-hidden rounded-xl">
                {SHOWCASE_SLIDES.map((slide, idx) => (
                  <img
                    key={slide.id}
                    src={slide.src}
                    alt={slide.alt}
                    className={`absolute inset-0 h-full w-full object-contain transition-opacity duration-500 ${
                      activeSlide === idx ? "opacity-100" : "opacity-0 pointer-events-none"
                    }`}
                  />
                ))}
              </div>

              {/* Synced bottom timer line that fills and advances to the next slide */}
              <div className="h-[3px] w-full overflow-hidden bg-dark-elevated/70">
                <div
                  key={activeSlide}
                  onAnimationEnd={() =>
                    setActiveSlide((prev) => (prev + 1) % SHOWCASE_SLIDES.length)
                  }
                  style={{ animationPlayState: paused ? "paused" : "running" }}
                  className="animate-showcase-progress h-full w-full bg-dark-accent"
                />
              </div>
            </button>
          </div>

          {/* Laptop & Desktop (lg+): fanned folder-like deck of all three screenshots */}
          <div className="mx-auto mt-12 hidden w-full max-w-6xl items-end justify-center pb-4 lg:flex">
            {SHOWCASE_SLIDES.map((slide, idx) => {
              const fanClass =
                idx === 0
                  ? "-mr-8 -rotate-3 translate-y-2 z-0"
                  : idx === 1
                  ? "z-10 -translate-y-2 scale-[1.05]"
                  : "-ml-8 rotate-3 translate-y-2 z-0";
              return (
                <button
                  key={slide.id}
                  type="button"
                  onClick={onStart}
                  aria-label={`Open Dashboard (${slide.label} chart preview)`}
                  className={`group relative w-[36%] max-w-[400px] shrink-0 cursor-pointer text-left transition-all duration-300 ease-out hover:z-30 hover:rotate-0 hover:-translate-y-4 hover:scale-[1.08] ${fanClass}`}
                >
                  {/* Folder tab */}
                  <div className="inline-flex items-center gap-1.5 rounded-t-xl border border-b-0 border-line dark:border-transparent bg-[#18181b] px-3.5 py-1 text-[11px] font-semibold tracking-wide text-[#d4d4d8]">
                    <span className="h-1.5 w-1.5 rounded-full bg-dark-accent" />
                    <span>{slide.label}</span>
                  </div>
                  {/* Folder body */}
                  <div className="overflow-hidden rounded-b-2xl rounded-tr-2xl border border-line dark:border-transparent bg-[#09090b] p-2 shadow-[0_22px_50px_rgba(29,29,31,0.18)] dark:shadow-[0_20px_50px_rgba(0,0,0,0.45)] transition-shadow duration-300 group-hover:shadow-[0_30px_70px_rgba(29,29,31,0.28)] dark:group-hover:shadow-[0_28px_64px_rgba(0,0,0,0.65)]">
                    <div className="relative aspect-[900/430] w-full overflow-hidden rounded-xl">
                      <img
                        src={slide.src}
                        alt={slide.alt}
                        className="h-full w-full object-contain transition duration-500 group-hover:scale-[1.02]"
                      />
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        

        {/* 3. Features (2x2 Grid) */}
        <section id="features" className="mt-16 scroll-mt-20 sm:mt-24">
          <div className="mx-auto mb-8 max-w-xl text-center sm:mb-10">
            <h2 className="text-3xl font-bold tracking-tight text-ink dark:text-dark-ink sm:text-4xl">
              Everything you need to analyze any file
            </h2>
            
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {[
              {
                title: "Upload CSV, Excel & SQLite",
                desc: "Stream large CSVs in chunks, turn every Excel sheet into its own table, or drop in existing .db files—multi-file joins work automatically.",
                icon: (
                  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12" />
                ),
              },
              {
                title: "Natural Language to Safe SQL",
                desc: "Auto-inspects table schemas and writes strict read-only SQLite queries with model fallback and automatic SQL-error repair.",
                icon: <path d="M16 18l6-6-6-6M8 6l-6 6 6 6" />,
              },
              {
                title: "Interactive Charts & Exports",
                desc: "Switch between Bar, Line, Area, Scatter, and Donut charts inside every answer. Export charts as PNG or full query results as CSV.",
                icon: <path d="M18 20V10M12 20V4M6 20v-6" />,
              },
              {
                title: "Persistent Saved Chats",
                desc: "Every question, table, chart, and SQL query is saved locally in chat_history.db so you can rename, revisit, or continue anytime.",
                icon: <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />,
              },
            ].map((item) => (
              <article
                key={item.title}
                className="rounded-2xl border border-line dark:border-transparent bg-surface dark:bg-dark-surface p-5 transition hover:border-line-strong dark:hover:border-transparent dark:hover:bg-dark-elevated/70 sm:p-6"
              >
               
                <h3 className="text-lg font-semibold text-ink dark:text-dark-ink sm:text-base">
                  {item.title}
                </h3>
                <p className="mt-2 text-[15px] leading-relaxed text-ink-muted dark:text-dark-muted sm:text-sm">
                  {item.desc}
                </p>
              </article>
            ))}
          </div>
        </section>

     
       

        {/* 6. Final CTA */}
        <section className="mt-16 rounded-2xl border border-line dark:border-transparent bg-surface dark:bg-dark-surface px-5 py-10 text-center sm:mt-24 sm:px-6 sm:py-14">
          <h2 className="text-3xl font-bold tracking-tight text-ink dark:text-dark-ink sm:text-4xl">
            Start exploring your data today.
          </h2>
          <p className="mx-auto mt-3 mb-7 max-w-md text-base leading-relaxed text-ink-muted dark:text-dark-muted">
            Open the clean workspace and drop in your first CSV, Excel, or SQLite file.
          </p>
          <button
            type="button"
            onClick={onStart}
            className="inline-flex h-12 cursor-pointer items-center gap-2 rounded-xl bg-ink dark:bg-dark-accent px-7 text-base font-semibold text-canvas dark:text-dark-accent-ink transition hover:opacity-85 sm:text-sm"
          >
            <span>Open Dashboard</span>
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
              <line x1="5" y1="12" x2="19" y2="12" />
              <polyline points="12 5 19 12 12 19" />
            </svg>
          </button>
        </section>
      </main>

      {/* Clean Site-Matching Footer */}
      <footer className="border-t border-line dark:border-transparent bg-sidebar dark:bg-dark-sidebar">
        <div className="mx-auto max-w-6xl px-4 pt-10 pb-8 sm:px-6 sm:pt-12">
          <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-[1.8fr_1fr_1fr_1fr]">
            <div>
              <div className="flex items-center gap-2.5 text-ink dark:text-dark-ink">
                <img src="/logo.png" alt="QueryMind" className="qm-logo h-7 w-7 object-contain" />
                <span className="text-base font-bold tracking-tight">QueryMind</span>
              </div>
              <p className="mt-3 max-w-xs text-sm leading-relaxed text-ink-muted dark:text-dark-muted sm:text-xs">
                Ask questions in plain English across SQLite, CSV, and Excel files.
                Get verified read-only SQL, tables, and charts locally.
              </p>
            </div>

            <div className="flex flex-col items-start gap-2.5">
              <h4 className="mb-1 text-sm font-semibold uppercase tracking-wider text-ink dark:text-dark-ink sm:text-xs">
                Product
              </h4>
              <a href="#features" className="text-sm text-ink-muted dark:text-dark-muted no-underline hover:text-ink dark:hover:text-dark-ink sm:text-xs">Features</a>
              <a href="#useCases" className="text-sm text-ink-muted dark:text-dark-muted no-underline hover:text-ink dark:hover:text-dark-ink sm:text-xs">Use cases</a>
              <a href="#security" className="text-sm text-ink-muted dark:text-dark-muted no-underline hover:text-ink dark:hover:text-dark-ink sm:text-xs">Security</a>
              <button type="button" onClick={onStart} className="cursor-pointer text-sm text-ink-muted dark:text-dark-muted hover:text-ink dark:hover:text-dark-ink sm:text-xs">Dashboard</button>
            </div>

            <div className="flex flex-col items-start gap-2.5">
              <h4 className="mb-1 text-sm font-semibold uppercase tracking-wider text-ink dark:text-dark-ink sm:text-xs">
                Supported
              </h4>
              <span className="text-sm text-ink-muted dark:text-dark-muted sm:text-xs">SQLite (.db, .sqlite)</span>
              <span className="text-sm text-ink-muted dark:text-dark-muted sm:text-xs">Large CSV (streaming)</span>
              <span className="text-sm text-ink-muted dark:text-dark-muted sm:text-xs">Excel (.xlsx sheets)</span>
              <span className="text-sm text-ink-muted dark:text-dark-muted sm:text-xs">Chart PNG &amp; CSV export</span>
            </div>

            <div className="flex flex-col items-start gap-2.5">
              <h4 className="mb-1 text-sm font-semibold uppercase tracking-wider text-ink dark:text-dark-ink sm:text-xs">
                Quick actions
              </h4>
              <button type="button" onClick={onStart} className="cursor-pointer text-sm text-ink-muted dark:text-dark-muted hover:text-ink dark:hover:text-dark-ink sm:text-xs">Open Dashboard →</button>
              <button type="button" onClick={scrollToTop} className="cursor-pointer text-sm text-ink-muted dark:text-dark-muted hover:text-ink dark:hover:text-dark-ink sm:text-xs">Back to top ↑</button>
            </div>
          </div>

          <div className="mt-10 flex flex-col items-start justify-between gap-2 border-t border-line dark:border-dark-elevated pt-5 text-sm text-ink-dim dark:text-dark-dim sm:flex-row sm:items-center sm:text-xs">
            <span>© 2026 QueryMind</span>
            <span>Read-only SQL · Local chat history</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
