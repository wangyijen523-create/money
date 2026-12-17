import test from "node:test";
import assert from "node:assert/strict";
import { settle, split } from "./settlement.js";
const ids = ["a", "b", "c"],
  members = ids.map((id) => ({ id }));
function expense(payer, total, weights = { a: 1, b: 1, c: 1 }, mode = "平均") {
  return { payer, total, shares: split({ payer, total, mode, weights }, ids) };
}
const expenses = [
  expense("a", 300),
  expense("b", 120, { a: 1, c: 1 }),
  expense("c", 60, { b: 1 }),
];
test("多人交叉", () =>
  assert.deepEqual(settle({ members, expenses, payments: [] }).net, {
    a: 140,
    b: -40,
    c: -100,
  }));
test("部分參與", () =>
  assert.deepEqual(
    settle({ members, expenses: [expense("a", 80, { b: 1 })], payments: [] })
      .net,
    { a: 80, b: -80, c: 0 },
  ));
test("尾數", () => {
  assert.deepEqual(
    expense("c", 100).shares.map((x) => x.amount),
    [33, 33, 34],
  );
  assert.deepEqual(
    expense("a", 101, { b: 1, c: 2 }, "份數").shares.map((x) => x.amount),
    [33, 67, 1],
  );
});
test("部分還款", () =>
  assert.deepEqual(
    settle({
      members,
      expenses,
      payments: [{ from: "b", to: "a", amount: 25 }],
    }).net,
    { a: 115, b: -15, c: -100 },
  ));
test("金額不符", () => assert.throws(() => expense("a", 10, { b: 5 }, "金額")));
test("最少三筆", () => {
  const values = [8, 7, 5, -12, -8];
  const group = values.map((_, i) => ({ id: String(i) }));
  assert.equal(
    settle({
      members: group,
      expenses: [],
      payments: values
        .slice(0, 4)
        .map((v, i) => ({
          from: v > 0 ? String(i) : "4",
          to: v > 0 ? "4" : String(i),
          amount: Math.abs(v),
        })),
    }).transfers.length,
    3,
  );
});
