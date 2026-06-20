import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// base: "./" → relative asset URLs so the build works both standalone
// and when hosted under a subpath (e.g. /apps/habit-tracker/).
export default defineConfig({
  plugins: [react()],
  base: "./",
});
