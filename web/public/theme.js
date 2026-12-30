// Sets the theme before the first paint: the visitor's choice, or else their system's.
(() => {
  const root = document.documentElement;
  const system = window.matchMedia("(prefers-color-scheme: dark)");
  let saved = null;
  try {
    saved = localStorage.getItem("quits-theme");
  } catch {
    // Storage can be switched off. The system setting still works.
  }
  const apply = () => {
    root.dataset.theme = saved || (system.matches ? "dark" : "light");
    window.dispatchEvent(new CustomEvent("quits:theme"));
  };
  system.addEventListener("change", apply);
  window.addEventListener("quits:pick-theme", (event) => {
    saved = event.detail === "dark" ? "dark" : "light";
    try {
      localStorage.setItem("quits-theme", saved);
    } catch {
      // The choice then lasts for this visit only.
    }
    apply();
  });
  apply();
})();
