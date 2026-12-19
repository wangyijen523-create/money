import test from "node:test";
import assert from "node:assert/strict";
import { makeInvite, parseInvite } from "../client/src/invite.js";
test("邀請碼在移除片段後仍可讀取，並相容舊連結", () => {
  const origin = "https://example.org";
  const link = makeInvite(origin, "abc123", "00ACFC");
  const result = { id: "abc123", code: "00ACFC" };
  assert.deepEqual(parseInvite(link.split("#")[0]), result);
  assert.deepEqual(parseInvite(origin + "/?join=abc123#code=00ACFC"), result);
  assert.deepEqual(parseInvite(origin + "/?join=abc123"), {
    id: "abc123",
    code: "",
  });
  assert.deepEqual(parseInvite("bad"), {});
});
