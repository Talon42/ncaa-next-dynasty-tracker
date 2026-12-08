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
  optimizeDeps: {
    entries: ["index.html", "previews/*/index.html"],
    include: [
      "@ant-design/icons", "@base-ui/react", "@carbon/icons-react", "@carbon/layout", "@carbon/react",
      "@coreui/icons", "@coreui/icons-react", "@coreui/react", "@mantine/core", "@mantine/hooks",
      "@mui/icons-material", "@mui/material", "@patternfly/react-core", "@patternfly/react-icons",
      "@patternfly/react-table", "@radix-ui/react-separator", "@radix-ui/react-tabs",
      "@radix-ui/react-tooltip", "@tabler/icons-react", "antd", "class-variance-authority",
      "lucide-react", "minimal-shared", "react-router-dom",
    ],
  },
  resolve: { dedupe: ["react", "react-dom", "react-router-dom"] },
  build: {
    rollupOptions: {
      input: Object.fromEntries(["index", "original", "tabler", "shadcn-admin", "mantine", "tailadmin", "lightence", "patternfly", "carbon", "tremor", "minimal", "devias", "coreui", "vital"]
        .map((name) => [name, resolve(root, name === "index" ? "index.html" : `previews/${name}/index.html`)])),
    },
  },
  server: {
    host: "127.0.0.1", port: 5174, strictPort: true,
    fs: { allow: [fileURLToPath(new URL("..", import.meta.url))], deny: ["**/tests/fixtures/**", "**/.regression/**"] },
  },
  appType: "mpa",
});
