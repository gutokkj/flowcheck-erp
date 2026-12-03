import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig(({ command }) => {
  const port = Number(process.env.FLOWCHECK_WEB_PORT ?? 5173);
  const apiPort = Number(process.env.FLOWCHECK_API_PORT);
  const token = process.env.FLOWCHECK_TOKEN;
  if (
    command === "serve" &&
    (!token || !Number.isInteger(apiPort) || apiPort < 1 || apiPort > 65535)
  ) {
    throw new Error(
      "Inicie a interface pelo comando de desenvolvimento do FlowCheck.",
    );
  }
  const host = "127.0.0.1";
  const authority = host + ":" + port;
  const target = "http://" + host + ":" + apiPort;
  return {
    plugins: [
      react(),
      tailwindcss(),
      {
        name: "flowcheck-local-proxy",
        configureServer(server) {
          server.middlewares.use((req, res, next) => {
            if (!req.url?.startsWith("/api/")) return next();
            const origin = req.headers.origin;
            if (
              req.headers.host !== authority ||
              (origin && origin !== "http://" + authority) ||
              req.headers["x-flowcheck-access"] !== token ||
              req.headers["sec-fetch-site"] === "cross-site"
            ) {
              res.writeHead(403, { "Cache-Control": "no-store" });
              res.end();
              return;
            }
            delete req.headers["x-flowcheck-access"];
            req.headers.authorization = "Bearer " + token;
            req.headers.origin = target;
            next();
          });
        },
      },
    ],
    server: {
      host,
      port,
      strictPort: true,
      cors: false,
      proxy:
        command === "serve"
          ? { "/api/": { target, changeOrigin: true } }
          : undefined,
    },
    build: { sourcemap: false },
  };
});
