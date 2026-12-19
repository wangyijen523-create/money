import { test } from "node:test";
import assert from "node:assert/strict";
import { summarize } from "../client/src/budget.js";
test("跨月、閏日、同類別加總、收支分流", () => {
  const rows = [
    ["2024-02-29", false, 50],
    ["2024-02-01", false, 20],
    ["2024-02-29", true, 150],
    ["2024-03-01", false, 500],
  ].map(([bookedOn, income, total]) => ({
    bookedOn,
    income,
    total,
    categoryId: income ? "salary" : "food",
  }));
  const report = summarize(rows, "2024-02");
  assert.deepEqual(report.totals, [70, 150]);
  assert.deepEqual(report.days.get("2024-02-29"), [50, 150]);
  assert.equal(report.categories[0].get("food"), 70);
  assert.equal(report.categories[1].get("salary"), 150);
  assert.deepEqual(summarize(rows, "2024-04").totals, [0, 0]);
});
