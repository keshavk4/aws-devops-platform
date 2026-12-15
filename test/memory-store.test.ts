import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ConflictError } from "../src/errors.ts";
import { LinkService } from "../src/links.ts";
import { MemoryStore } from "../src/store/memory.ts";

describe("MemoryStore", () => {
  it("creates, reads, counts clicks, and deletes", async () => {
    const store = new MemoryStore();
    const created = await store.create({
      code: "abc1234",
      targetUrl: "https://example.com/",
      expiresAt: null,
    });
    assert.equal(created.clicks, 0);

    const fetched = await store.get("abc1234");
    assert.equal(fetched?.targetUrl, "https://example.com/");

    const clicked = await store.incrementClicks("abc1234");
    assert.equal(typeof clicked, "object");
    assert.equal(clicked !== "missing" && clicked !== "expired" && clicked.clicks, 1);
    assert.equal(await store.delete("abc1234"), true);
    assert.equal(await store.get("abc1234"), null);
    assert.equal(await store.incrementClicks("abc1234"), "missing");
    await store.close();
  });

  it("does not count clicks on an expired link", async () => {
    const store = new MemoryStore();
    await store.create({
      code: "expired1",
      targetUrl: "https://example.com/",
      expiresAt: new Date(Date.now() - 1000),
    });
    assert.equal(await store.incrementClicks("expired1"), "expired");
    assert.equal((await store.get("expired1"))?.clicks, 0);
  });

  it("rejects duplicate codes", async () => {
    const store = new MemoryStore();
    const link = { code: "same111", targetUrl: "https://example.com/", expiresAt: null };
    await store.create(link);
    await assert.rejects(() => store.create(link), ConflictError);
  });
});

describe("LinkService", () => {
  it("retries when the generated code collides", async () => {
    const store = new MemoryStore();
    const codes = ["dupcode", "dupcode", "freecode"];
    const service = new LinkService(store, {
      slugLength: 7,
      slug: () => {
        const next = codes.shift();
        if (!next) throw new Error("slug sequence exhausted");
        return next;
      },
    });
    const first = await service.create("https://example.com/one");
    const second = await service.create("https://example.com/two");
    assert.equal(first.code, "dupcode");
    assert.equal(second.code, "freecode");
    assert.equal(second.targetUrl, "https://example.com/two");
  });

  it("refuses a link-local target before touching the store", async () => {
    const store = new MemoryStore();
    const service = new LinkService(store, { slugLength: 7 });
    await assert.rejects(() => service.create("http://169.254.169.254/latest/meta-data"));
    assert.equal(await store.get("unused"), null);
  });
});
