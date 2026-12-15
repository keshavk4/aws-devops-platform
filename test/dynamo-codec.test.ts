import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { itemFromNew, recordFromItem } from "../src/store/dynamo-codec.ts";

describe("dynamo codec", () => {
  it("round-trips a link without an expiry", () => {
    const now = new Date("2026-12-15T00:00:00.000Z");
    const item = itemFromNew(
      { code: "abc1234", targetUrl: "https://example.com/", expiresAt: null },
      now,
    );
    assert.equal(item.ttl, undefined);
    const record = recordFromItem(item);
    assert.equal(record.code, "abc1234");
    assert.equal(record.clicks, 0);
    assert.equal(record.expiresAt, null);
    assert.equal(record.createdAt.toISOString(), now.toISOString());
  });

  it("stores expiry as an ISO string and a TTL epoch", () => {
    const now = new Date("2026-12-15T00:00:00.000Z");
    const expiresAt = new Date("2026-12-16T00:00:00.000Z");
    const item = itemFromNew(
      { code: "abc1234", targetUrl: "https://example.com/a", expiresAt },
      now,
    );
    assert.equal(item.ttl?.N, String(Math.floor(expiresAt.getTime() / 1000)));
    const record = recordFromItem(item);
    assert.equal(record.expiresAt?.toISOString(), expiresAt.toISOString());
  });
});
