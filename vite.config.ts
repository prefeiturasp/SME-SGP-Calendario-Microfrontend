import { defineConfig, loadEnv, type ProxyOptions } from "vite";
import react from "@vitejs/plugin-react";
import federation from "@originjs/vite-plugin-federation";
import path from "node:path";

// Sem o prefixo VITE_, a chave e o token não entram no bundle.
const proxyCalendario = (mode: string): Record<string, ProxyOptions> => {
  const ambiente = loadEnv(mode, process.cwd(), "CALENDARIO_");
  const headers: Record<string, string> = {};
  if (ambiente.CALENDARIO_API_KEY) headers["X-API-Key"] = ambiente.CALENDARIO_API_KEY;
  // O token da store de demonstração não tem assinatura válida para o backend.
  if (ambiente.CALENDARIO_API_TOKEN) headers.authorization = `Bearer ${ambiente.CALENDARIO_API_TOKEN}`;
  return {
    "/api-calendario": {
      target: ambiente.CALENDARIO_API_URL || "http://127.0.0.1:8010",
      changeOrigin: true,
      rewrite: (caminho) => `/api/v1${caminho.slice("/api-calendario".length)}`,
      headers,
    },
  };
};

export default defineConfig(({ mode }) => ({
  resolve: {
    alias: {
      "~": path.resolve(__dirname, "./src"),
      "@": path.resolve(__dirname, "./src"),
    },
  },
  server: {
    port: 5175,
    cors: true,
    strictPort: true,
    proxy: proxyCalendario(mode),
  },
  preview: {
    port: 5175,
    cors: true,
    strictPort: true,
    proxy: proxyCalendario(mode),
  },
  plugins: [
    react(),
    federation({
      name: "smeCalendario",
      filename: "remoteEntry.js",
      exposes: {
        "./Calendario": "./src/paginas/calendario/calendario.tsx",
      },
      shared: {
        react: { requiredVersion: "^19.2.8" },
        "react-dom": { requiredVersion: "^19.2.8" },
        "react-dom/client": { requiredVersion: "^19.2.8" },
        "react/jsx-runtime": { requiredVersion: "^19.2.8" },
        "react-redux": { requiredVersion: "^8.1.3" },
        redux: { requiredVersion: "^4.0.4" },
        "@reduxjs/toolkit": { requiredVersion: "^1.9.7" },
        "react-router-dom": { requiredVersion: "^6.10.0" },
        antd: { requiredVersion: "^5.4.0" },
      },
    }),
    {
      name: "module-federation-debug",
      configureServer(server) {
        server.middlewares.use((req, res, next) => {
          if (req.url?.includes("remoteEntry.js")) {
            res.setHeader("Content-Type", "application/javascript");
            res.setHeader("Access-Control-Allow-Origin", "*");
            res.setHeader("Access-Control-Allow-Methods", "*");
            res.setHeader("Access-Control-Allow-Headers", "*");
            res.setHeader("Access-Control-Expose-Headers", "*");
          }
          next();
        });
      },
    },
  ],
  build: {
    modulePreload: false,
    target: "esnext",
    minify: false,
    cssCodeSplit: false,
    rollupOptions: {},
  },
}));
