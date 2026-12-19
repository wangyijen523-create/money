ALTER TABLE "Member" ADD COLUMN "leftAt" TIMESTAMP(3);
CREATE UNIQUE INDEX "Member_active_name" ON "Member"("groupId","name") WHERE "leftAt" IS NULL;
DROP INDEX "Member_groupId_name_key";
