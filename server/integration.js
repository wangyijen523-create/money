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
await call("groups", { code: "invalid", nick: "乙" }, null, 400);
assert.deepEqual(await call("groups", { code, nick: "甲", knownIds: [a.id] }), {
  id: a.id,
  existing: true,
});
const b = await call("groups", {
  code: " " + code.toLowerCase() + " ",
  nick: "乙",
});
assert.equal(b.id, a.id);
const g = await call(path, null, b.secret);
assert.equal((await call(path + "/management", null, a.secret)).owner, true);
assert.equal((await call(path + "/management", null, b.secret)).owner, false);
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
const viewer = await call("groups", {
  name: "分攤測試",
  nick: "我",
  personal: true,
});
const mine = (...memberships) =>
  call("g/" + viewer.id + "/personal-shares", { memberships }, viewer.secret);
assert.deepEqual(
  (await mine(a, a)).map((e) => e.total),
  [61],
);
assert.deepEqual(
  (await mine(b)).map((e) => e.total),
  [60],
);
assert.deepEqual(await mine({ ...a, secret: "wrong" }), []);
await call(path + "/personal-shares", { memberships: [b] }, a.secret, 400);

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
assert.deepEqual(
  (await mine(b)).map((e) => e.total),
  [60],
);

await call(
  path + "/payments",
  { ...j.transfers[0], revision: j.revision },
  b.secret,
);
const k = await call(path, null, b.secret);
assert.equal(k.outstanding, 0);
assert.deepEqual((await call(path + "/badges", null, a.secret)).titles, [
  "墊錢天使",
]);
assert.deepEqual(
  (await call(path + "/badges", null, b.secret)).titles.sort(),
  ["結清王", "秒還達人"].sort(),
);
await call(path + "/badges", null, "invalid", 403);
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
const noAI = await photo.json();
assert.ok(noAI.error);
assert.equal(noAI.total, undefined);
assert.equal(noAI.items, undefined);
assert.ok((await call("catalog")).every((c) => !c.items));
assert.equal(code.length, 6);
await call("g/demo1", null, null, 403);
await call(path, { revision: k.revision }, b.secret, 400, "DELETE");
await call(path + "/leave", { revision: k.revision }, a.secret, 400);
await call(path + "/leave", { revision: 0 }, b.secret, 400);
const expense = {
  payer: me,
  total: 100,
  quantity: 1,
  name: "晚餐",
  mode: "平均",
  categoryId: "food",
  weights: { [me]: 1, [g.me]: 1 },
};
await call(path + "/expenses", { ...expense, revision: k.revision }, a.secret);
const pending = await call(path, null, b.secret);
await call(path + "/leave", { revision: pending.revision }, b.secret);
await call(path, null, b.secret, 410);
await call(path + "/badges", null, b.secret, 410);
const remaining = await call(path, null, a.secret);
assert.equal(remaining.net[g.me], -50);
assert.deepEqual(await mine(b), []);

assert.ok(remaining.members.find((m) => m.id === g.me).leftAt);
await call(
  path + "/expenses",
  { ...expense, revision: remaining.revision },
  a.secret,
  400,
);
await call(
  path + "/payments",
  { ...remaining.transfers[0], revision: remaining.revision },
  a.secret,
);
const rejoined = await call("groups", { id: a.id, code, nick: "乙" });
const fresh = await call(path, null, rejoined.secret);
assert.notEqual(fresh.me, g.me);
assert.equal(fresh.outstanding, 0);
const onlyOther = {
  ...expense,
  weights: { [fresh.me]: 1 },
  revision: fresh.revision,
};
await call(path + "/expenses", onlyOther, a.secret);
const updated = await call(path, null, a.secret);
assert.deepEqual(
  (await mine(a)).map((e) => e.total),
  [50, 61],
);
const [source] = await mine(rejoined);
assert.equal(source.total, 100);
assert.equal(source.source.name, a.name);
assert.equal(source.shares, undefined);
await call(
  path + "/expenses/" + source.id,
  { ...onlyOther, total: 200, revision: updated.revision },
  a.secret,
  200,
  "PUT",
);
assert.deepEqual(
  (await mine(rejoined)).map((e) => e.total),
  [200],
);
await call(
  path + "/expenses/" + source.id,
  { revision: updated.revision + 1 },
  a.secret,
  200,
  "DELETE",
);
assert.deepEqual(await mine(rejoined), []);
await call(path, { revision: updated.revision + 2 }, a.secret, 200, "DELETE");
assert.deepEqual(await mine(a), []);

await call(path, null, b.secret, 410);
await call(path + "/badges", null, b.secret, 410);
const personal = await call("groups", {
  personal: true,
  name: "個人帳本",
  nick: "我",
});
const ownPath = "g/" + personal.id;
const own = await call(ownPath, null, personal.secret);
await call(
  "groups",
  { id: personal.id, code: own.code, nick: "乙" },
  null,
  400,
);
await call(ownPath, null, b.secret, 403);
await call(
  ownPath + "/expenses",
  {
    payer: own.me,
    quantity: 1,
    categoryId: "salary",
    income: true,
    name: "工讀",
    total: 5000,
    mode: "平均",
    weights: { [own.me]: 1 },
    revision: 0,
  },
  personal.secret,
);
assert.equal(
  (await call(ownPath, null, personal.secret)).expenses[0].income,
  true,
);
for (const mb of [8, 21]) {
  const body = new FormData();
  body.append(
    "receipt",
    new Blob([new Uint8Array(mb * 1024 * 1024)], { type: "image/png" }),
    "test.png",
  );
  const resp = await fetch("http://localhost:3000/api/" + ownPath + "/ai", {
    method: "POST",
    body,
    headers: { Authorization: "Bearer " + personal.secret },
  });
  assert.equal(resp.status, mb === 8 ? 200 : 400);
}
console.log("API OK");
const jpeg = Buffer.from(
  "/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAMCAgICAgMCAgIDAwMDBAYEBAQEBAgGBgUGCQgKCgkICQkKDA8MCgsOCwkJDRENDg8QEBEQCgwSExIQEw8QEBD/wAALCAACAAIBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAACf/EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AVN//2Q==",
  "base64",
);
const entry = (await call(ownPath, null, personal.secret)).expenses[0];
const data = { ...entry, weights: { [own.me]: 1 }, revision: 1 };
const attachment = new FormData();
attachment.append("entry", JSON.stringify(data));
attachment.append(
  "receipt",
  new Blob([jpeg], { type: "image/jpeg" }),
  "upload.jpg",
);
const endpoint =
  "http://localhost:3000/api/" + ownPath + "/expenses/" + entry.id;
const headers = { Authorization: "Bearer " + personal.secret };
assert.ok(
  (await fetch(endpoint, { method: "PUT", headers, body: attachment })).ok,
);
const photoUrl = endpoint + "/receipt";
assert.equal(
  (await fetch(photoUrl, { headers: { Authorization: "Bearer " + b.secret } }))
    .status,
  403,
);
assert.deepEqual(
  Buffer.from(await (await fetch(photoUrl, { headers })).arrayBuffer()),
  jpeg,
);
await call(
  ownPath + "/expenses/" + entry.id,
  { ...data, revision: 2, removePhoto: true },
  personal.secret,
  200,
  "PUT",
);
assert.equal((await fetch(photoUrl, { headers })).status, 404);
console.log("Receipt checks OK");
const categoryPath = ownPath + "/categories";
const custom = await call(
  categoryPath,
  { name: "助教費", income: true, revision: 3 },
  personal.secret,
);
const second = await call("groups", {
  personal: true,
  name: "第二本",
  nick: "測試者",
});
const isolated = await call("g/" + second.id, null, second.secret);
assert.equal(
  isolated.categories.some((c) => c.id === custom.id),
  false,
);
const incomeEntry = {
  ...data,
  bookedOn: "2024-02-29",
  categoryId: custom.id,
  revision: 4,
};
await call(
  "g/" + second.id + "/expenses",
  {
    ...incomeEntry,
    revision: 0,
    payer: isolated.me,
    weights: { [isolated.me]: 1 },
  },
  second.secret,
  400,
);
await call(
  ownPath + "/expenses",
  { ...incomeEntry, bookedOn: "2025-02-29" },
  personal.secret,
  400,
);
await call(
  ownPath + "/expenses",
  { ...incomeEntry, income: false },
  personal.secret,
  400,
);
await call(ownPath + "/expenses", incomeEntry, personal.secret);
await call(
  categoryPath,
  { revision: 5, removeId: custom.id, income: true },
  personal.secret,
);
const previous = await call(ownPath, null, personal.secret);
assert.equal(
  previous.expenses.find((e) => e.categoryId === custom.id).bookedOn,
  "2024-02-29",
);
assert.ok(previous.hiddenCategories.includes(custom.id));
await call(
  ownPath + "/expenses",
  { ...incomeEntry, revision: 6 },
  personal.secret,
  400,
);
assert.equal(
  (
    await call(
      categoryPath,
      { name: "助教費", income: true, revision: 6 },
      personal.secret,
    )
  ).id,
  custom.id,
);
console.log("Budget checks OK");
