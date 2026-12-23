import test from "node:test";
import assert from "node:assert/strict";
import { forwardingAddress, recipientToken } from "../workers/inbox/address.js";

const domain = "inbox.example.test";
const first = "a".repeat(32);
test("one jobs rule preserves distinct account tokens", () => {
  for (const id of ["aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa","bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb"]) {
    const address = forwardingAddress(id,domain);
    assert.equal(address,"jobs+"+id.replaceAll("-","")+"@"+domain);
    assert.equal(recipientToken(address.toUpperCase(),domain),id.replaceAll("-",""));
  }
});
test("legacy literal route still resolves", () => {
  assert.equal(recipientToken(first+"@"+domain,domain),first);
});
test("invalid recipients never map to a user", () => {
  for (const local of ["jobs","jobs+","jobs++"+first,"jobs+"+first+"+extra","other+"+first,first+"0",first.slice(1),"g".repeat(32)]) {
    assert.equal(recipientToken(local+"@"+domain,domain),null);
  }
  for (const host of ["example.test",domain+"@elsewhere.test",domain+".invalid"]) {
    assert.equal(recipientToken("jobs+"+first+"@"+host,domain),null);
  }
});
