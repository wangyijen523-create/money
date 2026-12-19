import "dotenv/config";
import { PrismaClient } from "@prisma/client";
const db = new PrismaClient();
const catalog = [
  ["salary", "薪資", true],
  ["partTime", "打工", true],
  ["allowance", "生活費", true],
  ["award", "獎學金", true],
  ["invest", "投資收益", true],
  ["bonus", "獎金", true],
  ["otherIncome", "其他收入", true],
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
  for (const [id, name, income = false] of catalog) {
    await tx.category.upsert({
      where: { id },
      update: {},
      create: { id, name, income },
    });
  }
});
await db.$disconnect();
