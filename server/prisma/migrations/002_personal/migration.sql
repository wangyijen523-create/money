ALTER TABLE "Group" ADD COLUMN "personal" BOOLEAN NOT NULL DEFAULT false,
 ADD COLUMN "ownerId" TEXT, ADD COLUMN "legacyCode" TEXT;
ALTER TABLE "Expense" ADD COLUMN "income" BOOLEAN NOT NULL DEFAULT false;
-- Original member IDs were time-ordered CUIDs.
UPDATE "Group" g SET "ownerId" = (SELECT m.id FROM "Member" m WHERE m."groupId"=g.id ORDER BY m.id COLLATE "C" LIMIT 1)
WHERE NOT g.demo;
-- Keep old invites usable with their original group id.
DO $$
DECLARE rec RECORD; candidate TEXT;
BEGIN
 FOR rec IN SELECT id,code FROM "Group" WHERE NOT demo LOOP
  LOOP
   candidate := upper(substr(replace(gen_random_uuid()::text,'-',''),1,6));
   EXIT WHEN NOT EXISTS (SELECT 1 FROM "Group" WHERE code=candidate);
  END LOOP;
  UPDATE "Group" SET "legacyCode"=rec.code,code=candidate WHERE id=rec.id;
 END LOOP;
END $$;
