import { useState } from "react";
import { NavLink } from "react-router-dom";
import { supabase } from "../lib/supabaseClient";
import "../styles/layout.css";
import WorkspaceTools from "../components/WorkspaceTools";
import { FiCompass, FiBarChart, FiHome, FiBriefcase, FiMail, FiCalendar, FiUsers, FiUser, FiSettings } from "react-icons/fi";

const navigationItems = [
  { icon: FiHome, to: "/dashboard", label: "Dashboard" },
  {icon:FiCompass,to:"/discover",label:"Discover"},
  { icon: FiBriefcase, to: "/applications", label: "Applications" },
  { icon: FiMail, to: "/inbox", label: "Inbox" },
  { icon: FiCalendar, to: "/calendar", label: "Calendar" },
  { icon: FiUsers, to: "/networking", label: "Networking" },
  ...(import.meta.env.VITE_OUTREACH==="true" ? [{icon:FiBarChart,to:"/insights",label:"Insights"}] : []),
  { icon: FiUser, to: "/autofill-profile", label: "Autofill Profile" },
  { icon: FiSettings, to: "/settings", label: "Settings" },
];

export default function Sidebar() {
  const [menuOpen, setMenuOpen] = useState(false);

  async function handleLogout() {
    const { error } = await supabase.auth.signOut();

    if (error) {
      console.error(error);
    }
  }

  function closeMenu() {
    setMenuOpen(false);
  }

  return (
    <header className={"sidebar" + (menuOpen ? " is-open" : "")}>
      <div className="sidebar-brand">
        <img
          src="/offerly.svg"
          alt=""
          className="sidebar-logo"
          aria-hidden="true"
        />
        <h1 className="logo">Offerly</h1>
        <button
          className="sidebar-menu-toggle"
          type="button"
          aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"}
          aria-expanded={menuOpen}
          aria-controls="primary-navigation"
          onClick={() => setMenuOpen((open) => !open)}
        >
          <span aria-hidden="true">{menuOpen ? "×" : "☰"}</span>
        </button>
      </div>

      <nav
        id="primary-navigation"
        className={"sidebar-nav" + (menuOpen ? " is-open" : "")}
        aria-label="Primary navigation"
      >
        {navigationItems.map(({ to, label, icon: Icon }) => (
          <NavLink title={label} aria-label={label} key={to} to={to} onClick={closeMenu}>
            <Icon aria-hidden="true"/><span>{label}</span>
          </NavLink>
        ))}
      <WorkspaceTools items={navigationItems} closeMenu={closeMenu}/>
      </nav>

      <button className="logout-btn" onClick={handleLogout} type="button">
        Log Out
      </button>
    </header>
  );
}
