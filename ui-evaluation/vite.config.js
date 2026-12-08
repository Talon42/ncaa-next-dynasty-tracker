import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
import { fileURLToPath } from "node:url";

export default defineConfig({
  root: import.meta.dirname,
  base: "/",
  plugins: [react(), tailwind()],
  server: {
    host: "127.0.0.1", port: 5174, strictPort: true,
    fs: { allow: [fileURLToPath(new URL("..", import.meta.url))], deny: ["**/tests/fixtures/**", "**/.regression/**"] },
  },
  appType: "mpa",
});
