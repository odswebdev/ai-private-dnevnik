import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// host/allowedHosts нужны для предпросмотра сборки в облачной песочнице.
// При локальной разработке их можно убрать.
export default defineConfig({
  plugins: [react()],
  server: {
    host: "0.0.0.0",
    strictPort: true,
    allowedHosts: [".e2b.app"],
  },
  preview: {
    host: "0.0.0.0",
    strictPort: true,
    allowedHosts: [".e2b.app"],
  },
  build: {
    target: "es2020",
  },
});
