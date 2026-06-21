import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { HashRouter, Routes, Route, NavLink } from "react-router-dom";
import { CalendarCheck, Target } from "lucide-react";
// Import storage first so `window.storage` exists before App mounts.
import "./storage.js";
import App from "./App.jsx";
import OKRDashboard from "./components/OKRDashboard.jsx";
import "./index.css";

function GlobalNav() {
  const base = {
    display: "inline-flex",
    alignItems: "center",
    gap: 6,
    padding: "0 14px",
    height: "100%",
    fontSize: 13,
    fontWeight: 600,
    textDecoration: "none",
    borderBottom: "2px solid transparent",
    color: "#78716c",
    transition: "color 0.15s",
  };
  const active = { color: "#1c1917", borderBottomColor: "#1c1917" };

  return (
    <nav style={{
      position: "sticky",
      top: 0,
      zIndex: 20,
      height: 48,
      background: "#fff",
      borderBottom: "1px solid #e7e5e4",
      display: "flex",
      alignItems: "stretch",
      paddingLeft: 16,
      gap: 4,
    }}>
      <NavLink to="/" end style={({ isActive }) => ({ ...base, ...(isActive ? active : {}) })}>
        <CalendarCheck size={15} /> Habits & Planner
      </NavLink>
      <NavLink to="/okr" style={({ isActive }) => ({ ...base, ...(isActive ? active : {}) })}>
        <Target size={15} /> OKR Dashboard
      </NavLink>
    </nav>
  );
}

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <HashRouter>
      <GlobalNav />
      <Routes>
        <Route path="/" element={<App />} />
        <Route path="/okr" element={<OKRDashboard />} />
      </Routes>
    </HashRouter>
  </StrictMode>
);
