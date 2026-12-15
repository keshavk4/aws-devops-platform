import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { newSlug } from "../src/domain/slug.ts";

describe("newSlug", () => {
  it("returns the requested length from the base62 alphabet", () => {
    for (let length = 6; length <= 12; length += 1) {
      const slug = newSlug(length);
      assert.equal(slug.length, length);
      assert.match(slug, /^[0-9A-Za-z]+$/);
    }
  });

  it("does not return the same value every call", () => {
    const values = new Set(Array.from({ length: 20 }, () => newSlug(7)));
    assert.ok(values.size > 1);
  });
});
