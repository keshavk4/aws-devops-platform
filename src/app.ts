import { randomUUID } from "node:crypto";
import Fastify, {
  LogController,
  type FastifyError,
  type FastifyInstance,
  type FastifyServerOptions,
} from "fastify";
import type { Config } from "./config.js";
import { UrlPolicyError } from "./errors.js";
import { LinkService, isExpired } from "./links.js";
import { createMetrics, type Metrics } from "./metrics.js";
import type { LinkRecord, LinkStore } from "./store/types.js";

const CODE_PATTERN = "^[0-9A-Za-z]{6,12}$";

const createBodySchema = {
  type: "object",
  additionalProperties: false,
  required: ["url"],
  properties: {
    url: { type: "string", minLength: 1, maxLength: 2048 },
    expiresInSeconds: { type: "integer", minimum: 60, maximum: 31_536_000 },
  },
} as const;

export interface BuildAppOptions {
  config: Config;
  store: LinkStore;
  metrics?: Metrics;
  logger?: FastifyServerOptions["logger"];
}

export async function buildApp(options: BuildAppOptions): Promise<FastifyInstance> {
  const metrics = options.metrics ?? createMetrics();
  const links = new LinkService(options.store, { slugLength: options.config.slugLength });
  const started = new WeakMap<object, bigint>();

  const app = Fastify({
    logger: options.logger ?? {
      level: options.config.logLevel,
      redact: ["req.headers.authorization", "req.headers.cookie"],
    },
    bodyLimit: 8 * 1024,
    trustProxy: options.config.trustProxy,
    logController: new LogController({ disableRequestLogging: true }),
    genReqId: (request) => {
      const incoming = request.headers["x-request-id"];
      if (typeof incoming === "string" && /^[\w.-]{1,128}$/.test(incoming)) return incoming;
      return randomUUID();
    },
  });

  app.addHook("onRequest", async (request, reply) => {
    started.set(request, process.hrtime.bigint());
    reply.header("x-request-id", request.id);
    reply.header("x-content-type-options", "nosniff");
    reply.header("x-frame-options", "DENY");
    reply.header("referrer-policy", "no-referrer");
    reply.header("cache-control", "no-store");
  });

  app.addHook("onResponse", async (request, reply) => {
    const route = request.routeOptions.url ?? "unmatched";
    const status = String(reply.statusCode);
    const method = request.method;
    const labels = { method, route, status };
    metrics.httpRequests.inc(labels);
    const start = started.get(request);
    if (start !== undefined) {
      const seconds = Number(process.hrtime.bigint() - start) / 1e9;
      metrics.httpDuration.observe(labels, seconds);
    }
    if (route !== "/healthz" && route !== "/readyz" && route !== "/metrics") {
      request.log.info({ method, route, statusCode: reply.statusCode }, "request");
    }
  });

  app.addHook("onClose", async () => {
    await options.store.close();
  });

  app.get("/healthz", async () => ({ status: "ok" }));

  app.get("/readyz", async (_request, reply) => {
    try {
      await options.store.ping();
      return { status: "ready" };
    } catch (error) {
      app.log.warn({ err: error }, "readiness check failed");
      return reply.code(503).send({ status: "not_ready" });
    }
  });

  app.get("/metrics", async (_request, reply) => {
    reply.header("content-type", metrics.contentType);
    return metrics.render();
  });

  app.post<{ Body: { url: string; expiresInSeconds?: number } }>(
    "/v1/links",
    { schema: { body: createBodySchema } },
    async (request, reply) => {
      const record = await links.create(request.body.url, request.body.expiresInSeconds);
      metrics.linksCreated.inc();
      return reply.code(201).send(present(record, options.config.baseUrl));
    },
  );

  app.get<{ Params: { code: string } }>(
    "/v1/links/:code",
    { schema: { params: codeParams } },
    async (request, reply) => {
      const record = await options.store.get(request.params.code);
      if (!record) return reply.code(404).send(errorBody("not_found", "Link not found."));
      if (isExpired(record)) return reply.code(410).send(errorBody("expired", "Link has expired."));
      return present(record, options.config.baseUrl);
    },
  );

  app.delete<{ Params: { code: string } }>(
    "/v1/links/:code",
    { schema: { params: codeParams } },
    async (request, reply) => {
      const deleted = await options.store.delete(request.params.code);
      if (!deleted) return reply.code(404).send(errorBody("not_found", "Link not found."));
      return reply.code(204).send();
    },
  );

  app.get<{ Params: { code: string } }>(
    "/r/:code",
    { schema: { params: codeParams } },
    async (request, reply) => {
      const result = await options.store.incrementClicks(request.params.code);
      if (result === "missing") {
        metrics.redirects.inc({ result: "missing" });
        return reply.code(404).send(errorBody("not_found", "Link not found."));
      }
      if (result === "expired") {
        metrics.redirects.inc({ result: "expired" });
        return reply.code(410).send(errorBody("expired", "Link has expired."));
      }
      metrics.redirects.inc({ result: "ok" });
      return reply.code(302).header("location", result.targetUrl).send();
    },
  );

  app.setNotFoundHandler(async (_request, reply) => {
    return reply.code(404).send(errorBody("not_found", "Route not found."));
  });

  app.setErrorHandler(async (error: FastifyError, request, reply) => {
    if (error instanceof UrlPolicyError) {
      request.log.warn({ reason: error.reason }, "rejected url");
      return reply.code(400).send(errorBody(error.reason, error.message));
    }
    if (error.validation) {
      return reply.code(400).send(errorBody("invalid_request", "Request failed validation."));
    }
    request.log.error({ err: error }, "unhandled error");
    return reply.code(500).send(errorBody("internal_error", "Internal error."));
  });

  return app;
}

const codeParams = {
  type: "object",
  required: ["code"],
  properties: {
    code: { type: "string", pattern: CODE_PATTERN },
  },
} as const;

function present(record: LinkRecord, baseUrl: string) {
  return {
    code: record.code,
    targetUrl: record.targetUrl,
    shortUrl: `${baseUrl}/r/${record.code}`,
    createdAt: record.createdAt.toISOString(),
    expiresAt: record.expiresAt ? record.expiresAt.toISOString() : null,
    clicks: record.clicks,
  };
}

function errorBody(code: string, message: string) {
  return { error: { code, message } };
}
