import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { FiSearch } from "react-icons/fi";

export default function WorkspaceTools({items, closeMenu}) {
  const dialog = useRef(null);
  const [query, setQuery] = useState("");
  const [theme, setTheme] = useState(() => localStorage.getItem("offerly.theme") || "system");
  useEffect(() => {
    document.documentElement.dataset.workspace = theme;
    localStorage.setItem("offerly.theme", theme);
  }, [theme]);
  useEffect(() => {
    function handle(event) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        dialog.current.showModal();
      }
    }
    window.addEventListener("keydown", handle);
    return () => window.removeEventListener("keydown", handle);
  }, []);
  const matches = items.filter(item => item.label.toLowerCase().includes(query.trim().toLowerCase()));
  return <>
    <button className="tool" onClick={() => dialog.current.showModal()}><FiSearch/> Search pages</button>
    <dialog ref={dialog} aria-label="Go to page" className="panel palette" onClose={() => setQuery("")}>
      <input autoFocus aria-label="Search pages" placeholder="Go to…" value={query} onChange={e => setQuery(e.target.value)}/>
      {matches.map(item => <Link key={item.to} to={item.to} onClick={() => {dialog.current.close(); closeMenu();}}>{item.label}</Link>)}
      {!matches.length && <p>No matching pages</p>}
      <button className="tool" onClick={() => dialog.current.close()}>Close</button>
    </dialog>
    <select className="tool" aria-label="Appearance" value={theme} onChange={e => setTheme(e.target.value)}>
      <option value="system">System theme</option><option value="light">Light</option><option value="dark">Dark</option>
    </select>
  </>;
}
