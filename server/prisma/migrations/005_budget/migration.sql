ALTER TABLE "Group" ADD COLUMN "hiddenCategories" TEXT[] NOT NULL DEFAULT '{}';
ALTER TABLE "Category" ADD COLUMN "groupId" TEXT REFERENCES "Group"("id") ON DELETE CASCADE,
 ADD COLUMN "income" BOOLEAN NOT NULL DEFAULT false;
CREATE INDEX "Category_groupId_idx" ON "Category"("groupId");
ALTER TABLE "Expense" ADD COLUMN "bookedOn" TEXT;
UPDATE "Expense" e SET "bookedOn"=to_char(e.created + interval '8 hours','YYYY-MM-DD')
FROM "Group" g WHERE g.id=e."groupId" AND g.personal;
