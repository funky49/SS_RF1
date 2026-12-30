import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  base: "./",
  plugins: [
    react(),
    {
      name: "shell-dev-root",
      configureServer(server) {
        server.middlewares.use((req, _res, next) => {
          if (req.url === "/" || req.url === "/index.html") req.url = "/shell.html";
          next();
        });
      },
    },
  ],
  build: {
    rollupOptions: {
      input: "shell.html",
    },
  },
});
