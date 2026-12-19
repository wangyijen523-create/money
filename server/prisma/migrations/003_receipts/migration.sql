CREATE TABLE "Receipt" (
  "expenseId" TEXT PRIMARY KEY REFERENCES "Expense"("id") ON DELETE CASCADE,
  "image" BYTEA NOT NULL
);
