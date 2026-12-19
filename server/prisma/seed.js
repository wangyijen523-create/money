import "dotenv/config";
import { PrismaClient } from "@prisma/client";
const db = new PrismaClient();
const catalog = [
  ["food", "餐飲", "雞腿便當", 110, "披薩", 399, "火鍋", 350],
  ["drink", "飲料", "珍珠奶茶", 65, "拿鐵", 85],
  ["paper", "文具用品", "海報紙", 25, "麥克筆", 35],
  ["ride", "交通", "計程車", 220, "租機車", 500],
  ["stay", "住宿", "雙人房", 1800, "背包床位", 650],
  ["play", "娛樂", "電影票", 280, "KTV", 400],
  ["shop", "日用品", "衛生紙", 99, "洗衣精", 159],
  ["other", "其他", "雜支", 100, "運費", 60],
];
await db.$transaction(async (tx) => {
  for (const [id, name, ...items] of catalog) {
    const create = [];
    while (items.length)
      create.push({ name: items.shift(), price: items.shift() });
    await tx.category.upsert({
      where: { id },
      update: {},
      create: { id, name, items: { create } },
    });
  }
});
await db.$disconnect();
