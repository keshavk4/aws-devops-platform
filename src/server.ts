import { buildApp } from "./app.js";
import { loadConfig } from "./config.js";
import { createMetrics } from "./metrics.js";
import { createStore } from "./store/index.js";

const config = loadConfig();
const store = createStore(config);
const app = await buildApp({ config, store, metrics: createMetrics() });

let shuttingDown = false;
const shutdown = async (signal: string): Promise<void> => {
  if (shuttingDown) return;
  shuttingDown = true;
  app.log.info({ signal }, "shutting down");
  try {
    await app.close();
    process.exit(0);
  } catch (error) {
    app.log.error({ err: error }, "shutdown failed");
    process.exit(1);
  }
};

process.on("SIGTERM", () => {
  void shutdown("SIGTERM");
});
process.on("SIGINT", () => {
  void shutdown("SIGINT");
});

await app.listen({ host: config.host, port: config.port });
