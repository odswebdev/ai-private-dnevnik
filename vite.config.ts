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
  // Относительные пути к ассетам: сборку можно открыть и с GitHub Pages
  // по адресу /<репозиторий>/, и просто из папки dist.
  base: "./",
  build: {
    target: "es2020",
  },
});
