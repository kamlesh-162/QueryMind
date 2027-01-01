import React, { useState } from "react";
import { supabase, supabaseConfigured } from "../lib/supabase.js";

// Clean Sign in / Create account / Google Auth page matching QueryMind's minimal palette.
export default function AuthPage({ onSuccess, onGoHome }) {
  const [mode, setMode] = useState("login"); // "login" | "signup"
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function handleEmailSubmit(e) {
    e.preventDefault();
    if (!supabase) return;
    setError("");
    setNotice("");
    setLoading(true);
    try {
      if (mode === "signup") {
        const { data, error: err } = await supabase.auth.signUp({
          email: email.trim(),
          password,
        });
        if (err) throw err;
        if (data?.session) {
          onSuccess?.();
        } else {
          setNotice("Account created! Check your email to confirm, then sign in.");
          setMode("login");
        }
      } else {
        const { error: err } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (err) throw err;
        onSuccess?.();
      }
    } catch (err) {
      setError(err.message || "Authentication failed.");
    } finally {
      setLoading(false);
    }
  }

  async function handleGoogleSignIn() {
    if (!supabase) return;
    setError("");
    setLoading(true);
    try {
      const { error: err } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${window.location.origin}/#dashboard`,
        },
      });
      if (err) throw err;
    } catch (err) {
      setError(err.message || "Google sign-in failed.");
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-canvas dark:bg-dark-canvas px-4 py-10 text-ink dark:text-dark-ink">
      <div className="w-full max-w-sm animate-fade-up">
        {/* Brand */}
        <button
          type="button"
          onClick={onGoHome}
          className="mx-auto mb-6 flex cursor-pointer items-center gap-2.5 text-ink dark:text-dark-ink transition hover:opacity-80"
        >
          <img src="/logo.png" alt="QueryMind" className="qm-logo h-8 w-8 object-contain" />
          <span className="text-lg font-bold tracking-tight">QueryMind</span>
        </button>

        <div className="rounded-2xl border border-line dark:border-transparent bg-surface dark:bg-dark-surface p-6 shadow-sm dark:shadow-none">
          <h1 className="text-center text-xl font-semibold tracking-tight text-ink dark:text-dark-ink">
            {mode === "login" ? "Welcome back" : "Create your account"}
          </h1>

          {!supabaseConfigured ? (
            <div className="mt-4 rounded-xl bg-canvas dark:bg-dark-elevated p-4 text-xs leading-relaxed text-ink-muted dark:text-dark-muted">
              Add <code className="font-mono text-ink dark:text-dark-ink">VITE_SUPABASE_URL</code> and{" "}
              <code className="font-mono text-ink dark:text-dark-ink">VITE_SUPABASE_ANON_KEY</code> in{" "}
              <code className="font-mono text-ink dark:text-dark-ink">frontend/.env</code> to enable login.
            </div>
          ) : (
            <>
              <button
                type="button"
                disabled={loading}
                onClick={handleGoogleSignIn}
                className="mt-5 flex h-10 w-full cursor-pointer items-center justify-center gap-2.5 rounded-xl border border-line-strong dark:border-transparent bg-canvas dark:bg-dark-elevated text-sm font-medium text-ink dark:text-dark-ink transition hover:bg-muted-bg dark:hover:bg-dark-line-strong disabled:cursor-not-allowed disabled:opacity-50"
              >
                <svg viewBox="0 0 24 24" width="16" height="16">
                  <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                  <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                  <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
                  <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
                </svg>
                <span>Continue with Google</span>
              </button>

              <div className="my-4 flex items-center gap-3 text-[11px] text-ink-dim dark:text-dark-dim">
                <span className="h-px flex-1 bg-line dark:bg-dark-elevated" />
                <span>or</span>
                <span className="h-px flex-1 bg-line dark:bg-dark-elevated" />
              </div>

              <form onSubmit={handleEmailSubmit} className="flex flex-col gap-3">
                <input
                  type="email"
                  required
                  autoComplete="email"
                  placeholder="Email address"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="h-10 w-full rounded-xl border border-line-strong dark:border-transparent bg-canvas dark:bg-dark-elevated px-3.5 text-sm text-ink dark:text-dark-ink placeholder:text-ink-dim dark:placeholder:text-dark-dim outline-none focus:border-ink dark:focus:border-dark-accent"
                />
                <input
                  type="password"
                  required
                  minLength={6}
                  autoComplete={mode === "login" ? "current-password" : "new-password"}
                  placeholder="Password (min 6 characters)"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="h-10 w-full rounded-xl border border-line-strong dark:border-transparent bg-canvas dark:bg-dark-elevated px-3.5 text-sm text-ink dark:text-dark-ink placeholder:text-ink-dim dark:placeholder:text-dark-dim outline-none focus:border-ink dark:focus:border-dark-accent"
                />

                {error && (
                  <p className="rounded-lg bg-red-500/10 px-3 py-2 text-xs text-red-600 dark:text-red-400">
                    {error}
                  </p>
                )}
                {notice && (
                  <p className="rounded-lg bg-emerald-500/10 px-3 py-2 text-xs text-emerald-700 dark:text-emerald-400">
                    {notice}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="mt-1 h-10 w-full cursor-pointer rounded-xl bg-ink dark:bg-dark-accent text-sm font-semibold text-canvas dark:text-dark-accent-ink transition hover:opacity-85 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {loading
                    ? "Please wait…"
                    : mode === "login"
                    ? "Sign in"
                    : "Create account"}
                </button>
              </form>

              <p className="mt-5 text-center text-xs text-ink-muted dark:text-dark-muted">
                {mode === "login" ? "Don't have an account? " : "Already have an account? "}
                <button
                  type="button"
                  onClick={() => {
                    setError("");
                    setNotice("");
                    setMode(mode === "login" ? "signup" : "login");
                  }}
                  className="cursor-pointer font-semibold text-ink dark:text-dark-ink underline underline-offset-2"
                >
                  {mode === "login" ? "Sign up" : "Sign in"}
                </button>
              </p>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={onGoHome}
          className="mx-auto mt-4 block cursor-pointer text-xs text-ink-dim dark:text-dark-dim transition hover:text-ink dark:hover:text-dark-ink"
        >
          ← Back to home
        </button>
      </div>
    </div>
  );
}
