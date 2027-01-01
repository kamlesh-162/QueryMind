import React, { useEffect, useState } from "react";
import LandingPage from "./pages/LandingPage.jsx";
import DashboardPage from "./pages/DashboardPage.jsx";
import AuthPage from "./pages/AuthPage.jsx";
import { supabase, supabaseConfigured } from "./lib/supabase.js";
import {
  applyThemeToDom,
  applyDashboardThemeToDom,
  getSavedTheme,
  getSavedDashboardTheme,
  switchThemeWithReveal,
} from "./utils/theme.js";

function pageFromHash() {
  const hash = window.location.hash;
  if (hash === "#dashboard") return "dashboard";
  if (hash === "#login") return "login";
  return "landing";
}

// Top-level component managing pages (#landing, #login, #dashboard), auth session, and themes.
export default function App() {
  const [page, setPage] = useState(pageFromHash);
  const [landingTheme, setLandingTheme] = useState(getSavedTheme);
  const [dashboardTheme, setDashboardTheme] = useState(getSavedDashboardTheme);
  const [user, setUser] = useState(null);
  const [authReady, setAuthReady] = useState(!supabaseConfigured);

  // Sync Supabase auth session when configured
  useEffect(() => {
    if (!supabase) return;
    let active = true;
    supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      setUser(data?.session?.user || null);
      setAuthReady(true);
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user || null);
      setAuthReady(true);
    });
    return () => {
      active = false;
      listener?.subscription?.unsubscribe();
    };
  }, []);

  // Apply the active page's theme whenever switching pages
  useEffect(() => {
    if (page === "dashboard") {
      applyDashboardThemeToDom(dashboardTheme);
    } else {
      applyThemeToDom(landingTheme);
    }
  }, [page, landingTheme, dashboardTheme]);

  // Sync page state with browser Back / Forward
  useEffect(() => {
    function handleHashChange() {
      setPage(pageFromHash());
    }
    window.addEventListener("hashchange", handleHashChange);
    return () => window.removeEventListener("hashchange", handleHashChange);
  }, []);

  function goToDashboard() {
    if (supabaseConfigured && !user) {
      window.location.hash = "login";
      setPage("login");
    } else {
      window.location.hash = "dashboard";
      setPage("dashboard");
    }
    window.scrollTo({ top: 0, behavior: "instant" });
  }

  function goToLanding() {
    if (window.location.hash) {
      history.pushState("", document.title, window.location.pathname);
    }
    setPage("landing");
    window.scrollTo({ top: 0, behavior: "instant" });
  }

  async function handleSignOut() {
    if (supabase) {
      await supabase.auth.signOut();
    }
    setUser(null);
    goToLanding();
  }

  function handleChangeLandingTheme(nextTheme, originElement) {
    if (nextTheme === landingTheme) return;
    switchThemeWithReveal(nextTheme, originElement, (applied) => {
      setLandingTheme(applied);
    });
  }

  function handleChangeDashboardTheme(nextTheme, originElement) {
    if (nextTheme === dashboardTheme) return;
    switchThemeWithReveal(
      nextTheme,
      originElement,
      (applied) => setDashboardTheme(applied),
      applyDashboardThemeToDom
    );
  }

  // Wait briefly for initial session check before deciding login vs dashboard
  if (!authReady && (page === "dashboard" || page === "login")) {
    return (
      <div className="grid min-h-dvh place-items-center bg-canvas dark:bg-dark-canvas text-sm text-ink-muted dark:text-dark-muted">
        Loading…
      </div>
    );
  }

  if (page === "login" || (page === "dashboard" && supabaseConfigured && !user)) {
    return (
      <AuthPage
        onGoHome={goToLanding}
        onSuccess={() => {
          window.location.hash = "dashboard";
          setPage("dashboard");
        }}
      />
    );
  }

  if (page === "dashboard") {
    return (
      <DashboardPage
        theme={dashboardTheme}
        user={user}
        onSignOut={handleSignOut}
        onChangeTheme={handleChangeDashboardTheme}
        onGoHome={goToLanding}
      />
    );
  }

  return (
    <LandingPage
      theme={landingTheme}
      onChangeTheme={handleChangeLandingTheme}
      onStart={goToDashboard}
    />
  );
}
