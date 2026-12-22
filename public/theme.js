/* Run before styles/rendering; storage may be unavailable in private contexts. */
(() => {
  const key = "aptus.theme";
  const media = window.matchMedia("(prefers-color-scheme: dark)");
  let choice;
  try { choice = localStorage.getItem(key); } catch { /* use system preference */ }
  const valid = value => value === "light" || value === "dark";
  const apply = () => {
    document.documentElement.dataset.theme = valid(choice) ? choice : media.matches ? "dark" : "light";
  };
  apply();
  media.addEventListener("change", apply);
  window.addEventListener("storage", event => {
    if (event.key === key || event.key === null) {
      choice = event.newValue;
      apply();
    }
  });
  document.addEventListener("aptus:theme-toggle", () => {
    choice = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    try { localStorage.setItem(key, choice); } catch { /* keep this tab's choice */ }
    apply();
  });
})();
