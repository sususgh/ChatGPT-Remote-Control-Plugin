import test from "node:test";
import assert from "node:assert/strict";
import { parsePairingPayload } from "../src/pairing-ui.js";

const allowed = ["https://pair.example.com"];
const good = JSON.stringify({
  v: 1, type: "susu-remote-pairing",
  handoff: "https://pair.example.com/pair",
  code: "123456", nonce: "nonce-value-123"
});

test("accepts a valid allowlisted HTTPS pairing payload", () => {
  assert.equal(parsePairingPayload(good, allowed).code, "123456");
});

test("rejects malformed JSON and unsupported payload versions", () => {
  assert.throws(() => parsePairingPayload("{", allowed));
  assert.throws(() => parsePairingPayload(JSON.stringify({ v: 2 }), allowed));
});

test("rejects non-six-digit codes", () => {
  const value = JSON.parse(good);
  value.code = "12345";
  assert.throws(() => parsePairingPayload(JSON.stringify(value), allowed));
});

test("rejects non-HTTPS and untrusted origins", () => {
  const value = JSON.parse(good);
  value.handoff = "http://pair.example.com/pair";
  assert.throws(() => parsePairingPayload(JSON.stringify(value), allowed));
  value.handoff = "https://evil.example/pair";
  assert.throws(() => parsePairingPayload(JSON.stringify(value), allowed));
});
