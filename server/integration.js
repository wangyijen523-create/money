// Run only against a disposable test database. Creates a private group.
import assert from "node:assert/strict";
async function call(
  path,
  body,
  key,
  expected = 200,
  method = body ? "POST" : "GET",
) {
  const r = await fetch("http://localhost:3000/api/" + path, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(key ? { Authorization: "Bearer " + key } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const d = await r.json();
  assert.equal(r.status, expected, JSON.stringify(d).slice(0, 160));
  return d;
}
const a = await call("groups", { name: "測試", nick: "甲" }),
  path = "g/" + a.id;
const { code, me } = await call(path, null, a.secret);
await call(path, null, null, 403);
await call("groups", { id: a.id, code: "wrong", nick: "乙" }, null, 400);
const b = await call("groups", { id: a.id, code, nick: "乙" });
const g = await call(path, null, b.secret);
await call(
  path + "/expenses",
  {
    payer: me,
    total: 121,
    quantity: 1,
    categoryId: "food",
    name: "雞腿便當",
    weights: { [me]: 1, [g.me]: 1 },
    mode: "平均",
    revision: g.revision,
  },
  a.secret,
);
const h = await call(path, null, b.secret);
assert.equal(h.outstanding, 60);
const payment = { ...h.transfers[0], revision: h.revision };
await call(path + "/payments", { ...payment, amount: 61 }, a.secret, 400);
const results = await Promise.allSettled(
  [a, b].map((m) =>
    call(path + "/payments", { ...payment, amount: 30 }, m.secret),
  ),
);
assert.equal(results.filter((r) => r.status === "fulfilled").length, 1);
const j = await call(path, null, a.secret);
assert.equal(j.outstanding, 30);
await call(
  path + "/payments",
  { ...j.transfers[0], revision: j.revision },
  b.secret,
);
const k = await call(path, null, b.secret);
assert.equal(k.outstanding, 0);
assert.equal(k.members.find((m) => m.id === g.me).badges.length, 2);
const form = new FormData();
form.append(
  "receipt",
  new Blob(
    [
      await (
        await import("node:fs/promises")
      ).readFile("client/public/icon-192.png"),
    ],
    { type: "image/png" },
  ),
  "mock.png",
);
const photo = await fetch("http://localhost:3000/api/" + path + "/ai", {
  method: "POST",
  body: form,
  headers: { Authorization: "Bearer " + a.secret },
});
assert.equal((await photo.json()).total, 165);
console.log("API OK");
