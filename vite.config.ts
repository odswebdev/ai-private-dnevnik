/// <reference types="vitest/config" />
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
  test: {
    // Пул потоков, а не форков: в CI и в контейнерах с малым объёмом памяти
    // форк-воркер иногда не успевает стартовать за отведённый таймаут,
    // и прогон падает с «Failed to start forks worker». Здесь же 41 тест
    // проходит за ~9 секунд вместо ~85.
    pool: "threads",
    environmentOptions: {
      jsdom: {
        url: "http://localhost/",
      },
    },
    setupFiles: ["./src/test-setup.ts"],
    testTimeout: 20000,
    hookTimeout: 20000,
  },
});
