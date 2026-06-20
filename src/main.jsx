import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
// Import storage first so `window.storage` exists before App mounts.
import "./storage.js";
import App from "./App.jsx";
import "./index.css";

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <App />
  </StrictMode>
);
