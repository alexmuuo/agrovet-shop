// Seasonal theme switch.
//
// The Christmas look is on from 1 December to 6 January (the visitor's local
// date) and switches itself off afterwards. To force it either way, set
// VITE_SEASON_THEME to "on" or "off" in the Vercel project's environment
// variables and redeploy.

export function isChristmasSeason(now = new Date()) {
  const override = String(import.meta.env.VITE_SEASON_THEME || "")
    .trim()
    .toLowerCase();

  if (override === "off") return false;
  if (override === "on") return true;

  const month = now.getMonth(); // 0 = January, 11 = December
  const day = now.getDate();

  return month === 11 || (month === 0 && day <= 6);
}

// Adds the class that every Christmas style in christmas.css hangs off.
// Call once, before the app renders.
export function applySeasonTheme() {
  document.documentElement.classList.toggle(
    "theme-christmas",
    isChristmasSeason()
  );
}
