import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";

const root = import.meta.dirname;

export default defineConfig({
  root,
  base: "/",
  plugins: [react(), tailwind()],
  css: { preprocessorOptions: { less: { javascriptEnabled: true }, sass: { quietDeps: true } } },
  resolve: { dedupe: ["react", "react-dom", "react-router-dom"] },
  build: {
    rollupOptions: {
      input: Object.fromEntries(["index", "original", "tabler", "shadcn-admin", "mantine", "tailadmin", "lightence", "patternfly", "carbon", "tremor"]
        .map((name) => [name, resolve(root, name === "index" ? "index.html" : `previews/${name}/index.html`)])),
    },
  },
  server: {
    host: "127.0.0.1", port: 5174, strictPort: true,
    fs: { allow: [fileURLToPath(new URL("..", import.meta.url))], deny: ["**/tests/fixtures/**", "**/.regression/**"] },
  },
  appType: "mpa",
});
