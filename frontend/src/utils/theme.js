// Theme helpers: soft monochrome dark/light mode with a circular reveal
// animation starting from whichever button the user clicked.

export function getSavedTheme() {
  try {
    return localStorage.getItem("sqllm-theme") === "dark" ? "dark" : "light";
  } catch {
    return "light";
  }
}

export function getSavedDashboardTheme() {
  try {
    return localStorage.getItem("querymind-dashboard-theme") === "dark" ? "dark" : "light";
  } catch {
    return "light";
  }
}

export function applyDashboardThemeToDom(theme) {
  if (theme === "light") {
    document.documentElement.setAttribute("data-theme", "light");
  } else {
    document.documentElement.removeAttribute("data-theme");
  }
  try {
    localStorage.setItem("querymind-dashboard-theme", theme);
  } catch {
    // ignore storage errors
  }
}

export function applyThemeToDom(theme) {
  if (theme === "light") {
    document.documentElement.setAttribute("data-theme", "light");
  } else {
    document.documentElement.removeAttribute("data-theme");
  }
  try {
    localStorage.setItem("sqllm-theme", theme);
  } catch {
    // ignore storage errors
  }
}

export function switchThemeWithReveal(
  nextTheme,
  originElement,
  onSwitch,
  applyFn = applyThemeToDom
) {
  const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Fallback for older browsers or users who prefer reduced motion
  if (!document.startViewTransition || prefersReduced || !originElement) {
    applyFn(nextTheme);
    onSwitch(nextTheme);
    return;
  }

  // Find the center of the clicked button so the circle expands from there
  const rect = originElement.getBoundingClientRect();
  const x = rect.left + rect.width / 2;
  const y = rect.top + rect.height / 2;
  const endRadius = Math.hypot(
    Math.max(x, window.innerWidth - x),
    Math.max(y, window.innerHeight - y)
  );

  document.documentElement.classList.add("theme-animating");
  const transition = document.startViewTransition(() => {
    applyFn(nextTheme);
    onSwitch(nextTheme);
  });

  transition.ready
    .then(() => {
      document.documentElement.animate(
        {
          clipPath: [
            `circle(0px at ${x}px ${y}px)`,
            `circle(${endRadius}px at ${x}px ${y}px)`,
          ],
        },
        {
          duration: 620,
          easing: "cubic-bezier(0.22, 1, 0.36, 1)",
          pseudoElement: "::view-transition-new(root)",
        }
      );
    })
    .catch(() => {});

  transition.finished.finally(() => {
    document.documentElement.classList.remove("theme-animating");
  });
}

export function formatBytes(bytes) {
  if (!bytes && bytes !== 0) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
