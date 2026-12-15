import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { UrlPolicyError } from "../src/errors.ts";
import { assertPublicHttpUrl } from "../src/domain/url-policy.ts";

describe("assertPublicHttpUrl", () => {
  it("accepts public http(s) URLs and normalizes them", () => {
    assert.equal(assertPublicHttpUrl("https://example.com"), "https://example.com/");
    assert.equal(
      assertPublicHttpUrl("https://example.com/a?b=1"),
      "https://example.com/a?b=1",
    );
    assert.equal(assertPublicHttpUrl("http://8.8.8.8/path"), "http://8.8.8.8/path");
    assert.equal(
      assertPublicHttpUrl("https://[2606:4700:4700::1111]/"),
      "https://[2606:4700:4700::1111]/",
    );
    assert.equal(assertPublicHttpUrl("http://[::ffff:8.8.8.8]/"), "http://[::ffff:808:808]/");
  });

  it("rejects non-public addresses, including encodings Node canonicalizes", () => {
    const blocked = [
      "http://127.0.0.1/",
      "http://127.1/",
      "http://2130706433/",
      "http://0x7f000001/",
      "http://0177.0.0.1/",
      "http://10.1.2.3/",
      "http://192.168.0.5/",
      "http://172.16.5.5/",
      "http://100.64.0.1/",
      "http://169.254.169.254/latest/meta-data/",
      "http://169.254.170.2/",
      "http://0.0.0.0/",
      "http://[::1]/",
      "http://[::ffff:127.0.0.1]/",
      "http://[fc00::1]/",
      "http://[fe80::1]/",
    ];
    for (const input of blocked) {
      assert.throws(() => assertPublicHttpUrl(input), UrlPolicyError, input);
    }
  });

  it("rejects metadata names, single-label hosts, and wildcard DNS tricks", () => {
    const blocked = [
      "http://localhost/",
      "http://localhost.localdomain/",
      "http://metadata.google.internal/computeMetadata/v1/",
      "http://printer.local/",
      "http://app.internal/",
      "http://intranet/",
      "http://127.0.0.1.nip.io/",
      "http://10.0.0.1.sslip.io/",
    ];
    for (const input of blocked) {
      assert.throws(() => assertPublicHttpUrl(input), (error: unknown) => {
        assert.ok(error instanceof UrlPolicyError);
        assert.equal(error.reason, "blocked_host");
        return true;
      });
    }
  });

  it("rejects unexpected schemes and embedded credentials", () => {
    assert.throws(
      () => assertPublicHttpUrl("javascript:alert(1)"),
      (error: unknown) => error instanceof UrlPolicyError && error.reason === "unsupported_scheme",
    );
    assert.throws(
      () => assertPublicHttpUrl("file:///etc/passwd"),
      (error: unknown) => error instanceof UrlPolicyError && error.reason === "unsupported_scheme",
    );
    assert.throws(
      () => assertPublicHttpUrl("http://user:secret@example.com/"),
      (error: unknown) => error instanceof UrlPolicyError && error.reason === "embedded_credentials",
    );
    assert.throws(
      () => assertPublicHttpUrl("not a url"),
      (error: unknown) => error instanceof UrlPolicyError && error.reason === "invalid_url",
    );
  });
});
