import { registerAuth } from "./auth";
import Fastify, { LogController } from "fastify";
import fastifyStatic from "@fastify/static";
import { timingSafeEqual } from "node:crypto";
import { type, release } from "node:os";
import { join } from "node:path";
import {
  allowsTechnicalWrite,
  type Environment,
} from "../../../packages/domain/src/index";
import type { Diagnostics } from "../../../packages/contracts/src/index";
import { openDatabase } from "../../../packages/persistence-sqlite/src/index";
import {
  checkFile,
  openStorage,
} from "../../../packages/storage-local/src/index";
import { version } from "../../../package.json";
export { createTestRoot } from "../../../packages/storage-local/src/index";

interface StartOptions {
  token: string;
  webRoot?: string;
  environment: Environment;
  port?: number;
  testRoot?: string;
}

export async function start(options: StartOptions) {
  if (typeof options.token !== "string" || options.token.length < 32)
    throw new Error("Credencial técnica inválida.");
  const expected = Buffer.from("Bearer " + options.token);
  if (options.environment === "HML")
    throw new Error("Versão de desenvolvimento. Use DEV ou TEST.");
  const storage = openStorage(options.environment, options.testRoot);
  const logFile = join(storage.logs, "api.log");
  checkFile(logFile);
  const db = await openDatabase(storage.databasePath, storage.backups, true);
  const startedAt = new Date().toISOString();
  const app = Fastify({
    logger: { file: logFile },
    logController: new LogController({ disableRequestLogging: true }),
    bodyLimit: 1024,
  });
  app.addHook("onClose", async () => {
    db.close();
  });
  try {
    const boundPort = () => {
      const address = app.server.address();
      if (!address || typeof address === "string")
        throw new Error("Endereço indisponível.");
      return address.port;
    };
    app.addHook("onRequest", async (request, reply) => {
      const host = "127.0.0.1:" + boundPort();
      reply.header(
        "Content-Security-Policy",
        "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; connect-src 'self'; frame-ancestors 'none'; object-src 'none'; base-uri 'none'; form-action 'none'",
      );
      reply.header("X-Content-Type-Options", "nosniff");
      reply.header("Referrer-Policy", "no-referrer");
      if (
        request.headers.host !== host ||
        (request.headers.origin !== undefined &&
          request.headers.origin !== "http://" + host)
      ) {
        return reply.code(403).send({ error: "Origem não autorizada." });
      }
      if (request.url.startsWith("/api/"))
        reply.header("Cache-Control", "no-store");
    });
    const secure = async (
      request: import("fastify").FastifyRequest,
      reply: import("fastify").FastifyReply,
    ) => {
      const header = Buffer.from(request.headers.authorization ?? "");
      if (
        header.length !== expected.length ||
        !timingSafeEqual(header, expected)
      ) {
        return reply
          .code(401)
          .send({ error: "Acesso técnico não autorizado." });
      }
    };
    const authenticated = registerAuth(
      app,
      db.connection,
      join(storage.root, "config", "access.json"),
      options.environment,
      secure,
    );
    const noQuery = { querystring: { type: "object", maxProperties: 0 } };
    app.get("/api/v1/health", { schema: noQuery }, async () => ({
      status: "online",
    }));
    app.get(
      "/api/v1/diagnostics",
      { preHandler: authenticated, schema: noQuery },
      async (): Promise<Diagnostics> => {
        db.checkIntegrity();
        return {
          version,
          environment: options.environment,
          os: type() + " " + release(),
          architecture: process.arch,
          electronVersion: process.versions.electron ?? null,
          nodeVersion: process.versions.node,
          sqliteVersion: db.sqliteVersion,
          apiStatus: "online",
          databaseStatus: "íntegro",
          port: boundPort(),
          dataRoot: storage.root,
          databasePath: storage.databasePath,
          lastMigration: db.lastMigration,
          startedAt,
          lastProbe: db.lastProbe(),
        };
      },
    );
    app.post(
      "/api/v1/persistence",
      { preHandler: authenticated, schema: noQuery },
      async (request, reply) => {
        if (!allowsTechnicalWrite(options.environment))
          return reply
            .code(403)
            .send({ error: "Gravação técnica indisponível neste ambiente." });
        if (request.body !== undefined)
          return reply.code(400).send({ error: "Corpo inesperado." });
        return db.writeProbe();
      },
    );
    app.setNotFoundHandler(async (_request, reply) =>
      reply.code(404).send({ error: "Recurso indisponível." }),
    );
    app.setErrorHandler((err, request, reply) => {
      const status =
        err instanceof Error &&
        "statusCode" in err &&
        typeof err.statusCode === "number"
          ? err.statusCode
          : 500;
      app.log.warn(
        { reqId: request.id, status },
        "Falha ao processar requisição",
      );
      reply.code(status).send({
        error: status >= 500 ? "Falha interna." : "Requisição inválida.",
      });
    });
    if (options.webRoot)
      await app.register(fastifyStatic, {
        root: options.webRoot,
        dotfiles: "deny",
      });
    await app.listen({ host: "127.0.0.1", port: options.port ?? 0 });
    return { port: boundPort(), close: () => app.close() };
  } catch (err) {
    await app.close();
    throw err;
  }
}

export {
  restoreInstallation,
  infrastructureChecksum,
} from "../../../packages/persistence-sqlite/src/index";
export { openStorage } from "../../../packages/storage-local/src/index";
