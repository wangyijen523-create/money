import "dotenv/config";
import { PrismaClient } from "@prisma/client";
const db = new PrismaClient();
const catalog = [
  ["food", "餐飲"],
  ["drink", "飲料"],
  ["paper", "文具用品"],
  ["ride", "交通"],
  ["stay", "住宿"],
  ["play", "娛樂"],
  ["shop", "日用品"],
  ["other", "其他"],
];
await db.$transaction(async (tx) => {
  for (const [id, name] of catalog) {
    await tx.category.upsert({
      where: { id },
      update: {},
      create: { id, name },
    });
  }
});
await db.$disconnect();
