import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { loadConfig } from "../src/config.ts";

describe("loadConfig", () => {
  it("defaults to a local memory store", () => {
    const config = loadConfig({});
    assert.equal(config.store, "memory");
    assert.equal(config.port, 8080);
    assert.equal(config.awsRegion, "ap-south-1");
    assert.equal(config.baseUrl, "http://127.0.0.1:8080");
  });

  it("requires a table name for DynamoDB", () => {
    assert.throws(() => loadConfig({ STORE: "dynamodb" }), /DYNAMODB_TABLE/);
    const config = loadConfig({
      STORE: "dynamodb",
      DYNAMODB_TABLE: "relay-dev-links",
      BASE_URL: "https://links.example.com/",
      TRUST_PROXY: "true",
    });
    assert.equal(config.dynamodbTable, "relay-dev-links");
    assert.equal(config.baseUrl, "https://links.example.com");
    assert.equal(config.trustProxy, true);
  });

  it("rejects invalid ports and drivers", () => {
    assert.throws(() => loadConfig({ PORT: "0" }), /PORT/);
    assert.throws(() => loadConfig({ PORT: "abc" }), /PORT/);
    assert.throws(() => loadConfig({ STORE: "postgres" }), /STORE/);
    assert.throws(() => loadConfig({ SLUG_LENGTH: "3" }), /SLUG_LENGTH/);
  });
});
