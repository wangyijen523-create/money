import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import { split } from "../settlement.js";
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
  for (const [id, name, rows] of [
    [
      "demo1",
      "墾丁三天兩夜",
      [
        ["stay", "海景民宿", 4800, 0, 4],
        ["ride", "租機車", 1200, 1, 4],
        ["drink", "珍珠奶茶", 195, 2, 3],
        ["food", "海鮮大餐", 1680, 3, 4],
        ["play", "浮潛體驗", 1500, 1, 3],
      ],
    ],
    [
      "demo2",
      "週五慶生會",
      [
        ["food", "生日蛋糕", 900, 1, 3],
        ["play", "KTV 包廂", 1600, 0, 4],
      ],
    ],
  ]) {
    if (await tx.group.findUnique({ where: { id } })) continue;
    const people = ["小宇", "小美", "阿哲", "安安"].map((name, i) => ({
      name,
      id: id + i,
      secret: crypto.randomUUID(),
    }));
    await tx.group.create({
      data: {
        id,
        name,
        code: crypto.randomUUID().slice(0, 8),
        demo: true,
        members: { create: people },
      },
    });
    const ids = people.map((x) => x.id);
    for (const [i, [categoryId, title, total, p, n]] of rows.entries()) {
      const payer = ids[p],
        mode = "平均";
      const shares = split(
        {
          total,
          payer,
          mode,
          weights: Object.fromEntries(ids.slice(0, n).map((x) => [x, 1])),
        },
        ids,
      );
      await tx.expense.create({
        data: {
          name: title,
          categoryId,
          total,
          payer,
          mode,
          quantity: 1,
          groupId: id,
          created: new Date(Date.now() - (rows.length - i) * 3600000),
          shares: { create: shares },
        },
      });
    }
  }
});
await db.$disconnect();
