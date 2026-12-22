import { useEffect, useState } from "react";
import { useAppContext } from "../controllers/AppContext";

const labels = {
  fa: "حالت شب",
  en: "Dark mode",
  tr: "Karanlık mod",
};

export default function ThemeToggle() {
  const { locale } = useAppContext();
  const [dark, setDark] = useState(() => document.documentElement.dataset.theme === "dark");
  useEffect(() => {
    const root = document.documentElement;
    const sync = () => setDark(root.dataset.theme === "dark");
    const observer = new MutationObserver(sync);
    observer.observe(root, { attributes: true, attributeFilter: ["data-theme"] });
    sync();
    return () => observer.disconnect();
  }, []);
  return <button type="button" className="aptus-theme-toggle"
    aria-label={labels[locale]} title={labels[locale]} aria-pressed={dark}
    onClick={() => document.dispatchEvent(new Event("aptus:theme-toggle"))}>
    {dark ? <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true" focusable="false">
      <circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42"/>
    </svg> : <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d="M20.9 13.35A9 9 0 0 1 10.65 3.1a9 9 0 1 0 10.25 10.25Z"/>
    </svg>}
  </button>;
}
