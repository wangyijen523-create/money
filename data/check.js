import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { split, settle } from "../server/settlement.js";

const demo = JSON.parse(readFileSync(new URL("./example.json", import.meta.url), "utf8"));
const ids = demo.members.map(member => member.id);
const expenses = demo.expenses.map(item => ({
  ...item, shares: split(item, ids)
}));
const calculate = payments => settle({ members: demo.members, expenses, payments });
const before = calculate([]);
const after = calculate(demo.payments);
console.log("還款前", before);
console.log("還款後", after);
assert.equal(before.outstanding, demo.expected.before);
assert.equal(after.outstanding, demo.expected.after);
assert.deepEqual(after.net, demo.expected.net);
console.log("驗算通過");
