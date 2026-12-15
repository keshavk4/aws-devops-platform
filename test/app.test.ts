import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildApp } from "../src/app.ts";
import { loadConfig } from "../src/config.ts";
import { createMetrics } from "../src/metrics.ts";
import { MemoryStore } from "../src/store/memory.ts";

const config = loadConfig({
  STORE: "memory",
  LOG_LEVEL: "silent",
  BASE_URL: "http://localhost:8080",
});

async function testApp(store: MemoryStore = new MemoryStore()) {
  const app = await buildApp({
    config,
    store,
    metrics: createMetrics(),
    logger: false,
  });
  return app;
}

describe("HTTP API", () => {
  it("serves liveness, readiness, and metrics", async () => {
    const app = await testApp();
    const health = await app.inject({ method: "GET", url: "/healthz" });
    assert.equal(health.statusCode, 200);
    assert.deepEqual(health.json(), { status: "ok" });
    assert.match(String(health.headers["x-request-id"]), /.+/);

    const ready = await app.inject({ method: "GET", url: "/readyz" });
    assert.equal(ready.statusCode, 200);

    const metrics = await app.inject({ method: "GET", url: "/metrics" });
    assert.equal(metrics.statusCode, 200);
    assert.match(metrics.body, /relay_http_requests_total/);
    await app.close();
  });

  it("reports not ready when the store ping fails", async () => {
    const store = new MemoryStore();
    store.ping = async () => {
      throw new Error("down");
    };
    const app = await testApp(store);
    const ready = await app.inject({ method: "GET", url: "/readyz" });
    assert.equal(ready.statusCode, 503);
    assert.deepEqual(ready.json(), { status: "not_ready" });
    await app.close();
  });

  it("creates a link, redirects, counts the click, and deletes it", async () => {
    const app = await testApp();
    const created = await app.inject({
      method: "POST",
      url: "/v1/links",
      payload: { url: "https://github.com/keshavk4", expiresInSeconds: 3600 },
    });
    assert.equal(created.statusCode, 201);
    const body = created.json<{
      code: string;
      shortUrl: string;
      targetUrl: string;
      clicks: number;
      expiresAt: string;
    }>();
    assert.match(body.code, /^[0-9A-Za-z]{7}$/);
    assert.equal(body.shortUrl, `http://localhost:8080/r/${body.code}`);
    assert.equal(body.targetUrl, "https://github.com/keshavk4");
    assert.equal(body.clicks, 0);
    assert.ok(body.expiresAt);

    const redirect = await app.inject({ method: "GET", url: `/r/${body.code}` });
    assert.equal(redirect.statusCode, 302);
    assert.equal(redirect.headers.location, "https://github.com/keshavk4");
    assert.equal(redirect.headers["referrer-policy"], "no-referrer");

    const fetched = await app.inject({ method: "GET", url: `/v1/links/${body.code}` });
    assert.equal(fetched.statusCode, 200);
    assert.equal(fetched.json<{ clicks: number }>().clicks, 1);

    const removed = await app.inject({ method: "DELETE", url: `/v1/links/${body.code}` });
    assert.equal(removed.statusCode, 204);
    const missing = await app.inject({ method: "GET", url: `/r/${body.code}` });
    assert.equal(missing.statusCode, 404);
    await app.close();
  });

  it("returns 410 for an expired link and does not increment clicks", async () => {
    const store = new MemoryStore();
    await store.create({
      code: "gone123",
      targetUrl: "https://example.com/",
      expiresAt: new Date(Date.now() - 5_000),
    });
    const app = await testApp(store);
    const redirect = await app.inject({ method: "GET", url: "/r/gone123" });
    assert.equal(redirect.statusCode, 410);
    const metadata = await app.inject({ method: "GET", url: "/v1/links/gone123" });
    assert.equal(metadata.statusCode, 410);
    assert.equal((await store.get("gone123"))?.clicks, 0);
    await app.close();
  });

  it("rejects invalid bodies and non-public targets", async () => {
    const app = await testApp();
    const missingUrl = await app.inject({
      method: "POST",
      url: "/v1/links",
      payload: {},
    });
    assert.equal(missingUrl.statusCode, 400);
    assert.equal(missingUrl.json<{ error: { code: string } }>().error.code, "invalid_request");

    const metadata = await app.inject({
      method: "POST",
      url: "/v1/links",
      payload: { url: "http://169.254.169.254/latest/meta-data" },
    });
    assert.equal(metadata.statusCode, 400);
    assert.equal(metadata.json<{ error: { code: string } }>().error.code, "non_public_ip");

    const unknown = await app.inject({ method: "GET", url: "/nope" });
    assert.equal(unknown.statusCode, 404);
    await app.close();
  });

  it("keeps the caller request id when it is safe", async () => {
    const app = await testApp();
    const response = await app.inject({
      method: "GET",
      url: "/healthz",
      headers: { "x-request-id": "trace-123" },
    });
    assert.equal(response.headers["x-request-id"], "trace-123");
    await app.close();
  });
});
