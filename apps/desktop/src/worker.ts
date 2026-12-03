import { createRequire } from "node:module";
import type { start } from "../../api/src/server";

const channel = process.parentPort;
if (!channel) throw new Error("Canal do processo principal ausente.");
const server = createRequire(__filename)("./server.cjs") as {
  start: typeof start;
};
let running: Awaited<ReturnType<typeof start>> | undefined;
let starting = false;

async function stop() {
  await running?.close();
  process.exit(0);
}

channel.on("message", async ({ data }) => {
  try {
    if (data.type === "stop") return await stop();
    if (starting || data.type !== "start") return;
    starting = true;
    running = await server.start(data.options);
    channel.postMessage({ type: "ready", port: running.port });
  } catch (error) {
    channel.postMessage({ type: "failed", reason: error instanceof Error && error.message.startsWith("Instalação bloqueada") ? error.message : "Falha ao iniciar banco ou API local." });
    process.exitCode = 1;
  }
});

