import "dotenv/config";
import express from "express";
import multer from "multer";
import { rateLimit } from "express-rate-limit";
import { PrismaClient } from "@prisma/client";
import { randomBytes } from "node:crypto";
import { split, settle } from "./settlement.js";
import { generate } from "./ai.js";
const db = new PrismaClient(),
  app = express();
const token = () => randomBytes(24).toString("hex");
const check = (ok, message = "資料有誤") => {
  if (!ok) throw Object.assign(Error(message), { status: 400 });
};
function label(value) {
  check(
    typeof value === "string" && value.trim() && value.length <= 60,
    "名稱需為 1～60 字",
  );
  return value.trim();
}
if (process.env.RENDER) app.set("trust proxy", 1);
app.use(express.json());
app.use("/api", (req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});
app.get("/health", async (req, res) => {
  await db.$queryRaw`SELECT 1`;
  res.send("ok");
});
app.get("/api/catalog", async (req, res) =>
  res.json(await db.category.findMany({ include: { items: true } })),
);
app.post(
  "/api/groups",
  rateLimit({ windowMs: 60000, limit: 30 }),
  async (req, res) => {
    const { id, code, name, nick } = req.body,
      secret = token();
    const member = await db.$transaction(async (tx) => {
      let group;
      if (id) {
        check(typeof id === "string" && typeof code === "string");
        group = await tx.group.findUnique({ where: { id } });
        check(
          group && !group.demo && group.code === code.trim().toUpperCase(),
          "連結或邀請碼錯誤",
        );
        await tx.group.update({
          where: { id },
          data: { revision: { increment: 1 } },
        });
        check(
          (await tx.member.count({ where: { groupId: id } })) < 16,
          "群組已滿",
        );
      } else
        group = await tx.group.create({
          data: {
            name: label(name),
            code: randomBytes(5).toString("hex").toUpperCase(),
          },
        });
      await tx.member.create({
        data: { name: label(nick), secret, groupId: group.id },
      });
      return { id: group.id, name: group.name, secret };
    });
    res.json(member);
  },
);
const include = {
  members: {
    select: { id: true, name: true, badges: true },
    orderBy: { id: "asc" },
  },
  expenses: { include: { shares: true }, orderBy: { created: "desc" } },
  payments: { orderBy: { created: "desc" } },
  history: { orderBy: { created: "desc" } },
};
app.use("/api/g/:id", async (req, res, next) => {
  const id = req.params.id,
    auth = req.get("Authorization")?.slice(7);
  const me = auth
    ? await db.member.findFirst({ where: { groupId: id, secret: auth } })
    : await db.member.findFirst({
        where: { groupId: id, group: { demo: true } },
        orderBy: { id: "asc" },
      });
  if (!me) return res.status(403).json({ error: "請使用邀請連結加入" });
  req.me = me;
  next();
});
app.get("/api/g/:id", async (req, res) => {
  const g = await db.$transaction(
    (tx) => tx.group.findUnique({ where: { id: req.params.id }, include }),
    { isolationLevel: "RepeatableRead" },
  );
  const count = g.members.map(
    (m) => g.expenses.filter((e) => e.payer === m.id).length,
  );
  g.members.forEach((m, i) => {
    if (count[i] && count[i] === Math.max(...count))
      m.badges.push({ title: "墊錢天使" });
  });
  res.json({ ...g, me: req.me.id, ...settle(g) });
});
app.post(
  "/api/g/:id/ai",
  rateLimit({ windowMs: 60000, limit: 12 }),
  multer({ limits: { fileSize: 6 * 1024 * 1024, files: 1 } }).single("receipt"),
  async (req, res) => {
    check(
      req.file
        ? ["image/png", "image/jpeg", "image/webp"].includes(req.file.mimetype)
        : ["幽默", "正經", "可愛"].includes(req.body.tone),
      "請選 JPG、PNG 或 WebP",
    );
    res.json(await generate(req.file, req.body.tone));
  },
);
async function write(req, res) {
  const { id: groupId, eid } = req.params,
    b = req.body;
  check(Number.isInteger(b.revision));
  const message = await db.$transaction(async (tx) => {
    const changed = await tx.group.updateMany({
      where: { id: groupId, revision: b.revision },
      data: { revision: { increment: 1 } },
    });
    check(changed.count, "帳本已更新，請關閉表單後重試");
    const g = await tx.group.findUnique({ where: { id: groupId }, include });
    if (
      req.route.path === "/api/g/:id/payments" ||
      req.path.replace(/\/$/, "").endsWith("/payments")
    ) {
      const { from, to, amount } = b;
      const due = settle(g).transfers.find(
        (t) => t.from === from && t.to === to,
      );
      check(due && Number.isInteger(amount) && amount > 0, "請確認轉帳資料");
      check(amount <= due.amount, "金額超過欠款");
      const pay = await tx.repayment.create({
        data: { groupId, from, to, amount },
      });
      g.payments.push(pay);
      const after = settle(g);
      const titles = [];
      // Replay the current ledger to find the start of the latest debt period.
      const events = [
        ...g.expenses.map((e) => ({
          time: e.created,
          delta:
            (e.payer === from ? e.total : 0) -
            (e.shares.find((s) => s.memberId === from)?.amount || 0),
        })),
        ...g.payments
          .filter((p) => p.id !== pay.id)
          .map((p) => ({
            time: p.created,
            delta: p.from === from ? p.amount : p.to === from ? -p.amount : 0,
          })),
      ].sort((a, b) => a.time - b.time);
      let balance = 0,
        since;
      for (const event of events) {
        if (balance >= 0 && balance + event.delta < 0) since = event.time;
        balance += event.delta;
      }
      if (!after.net[from] && since && pay.created - since <= 86400000)
        titles.push("秒還達人");
      if (!after.outstanding) titles.push("結清王");
      await tx.badge.createMany({
        data: titles.map((title) => ({ title, memberId: from })),
        skipDuplicates: true,
      });
      return amount === due.amount
        ? "此筆已結清"
        : "此筆還差 $" + (due.amount - amount);
    }
    const before = g.expenses.find((e) => e.id === eid);
    check(!eid || before);
    let after;
    if (req.method === "DELETE")
      await tx.expense.delete({ where: { id: eid } });
    else {
      const { payer, quantity, total, mode, categoryId } = b;
      check(
        Number.isInteger(quantity) &&
          quantity > 0 &&
          quantity <= 10000 &&
          typeof categoryId === "string",
      );
      let create;
      try {
        create = split(
          b,
          g.members.map((m) => m.id),
        );
      } catch (e) {
        check(false, e.message);
      }
      const data = {
        payer,
        quantity,
        total,
        mode,
        categoryId,
        name: label(b.name),
        groupId,
      };
      after = eid
        ? await tx.expense.update({
            where: { id: eid },
            data: { ...data, shares: { deleteMany: {}, create } },
            include: { shares: true },
          })
        : await tx.expense.create({
            data: { ...data, shares: { create } },
            include: { shares: true },
          });
    }
    await tx.change.create({
      data: {
        groupId,
        actor: req.me.name,
        action: !after ? "刪除" : before ? "修改" : "新增",
        snapshot: JSON.parse(JSON.stringify({ before, after })),
      },
    });
    return "帳本已更新";
  });
  res.json({ message });
}
app.post(["/api/g/:id/expenses", "/api/g/:id/payments"], write);
app.put("/api/g/:id/expenses/:eid", write);
app.delete("/api/g/:id/expenses/:eid", write);
app.use(express.static("client/dist"));
app.use((err, req, res, next) => {
  if (!err.status) console.error(err.code || err.name);
  res
    .status(err.status || 400)
    .json({
      error:
        err.code === "P2002"
          ? "名稱重複，請換一個"
          : err.code === "LIMIT_FILE_SIZE"
            ? "圖片上限 6 MB"
            : err.status === 400
              ? err.message
              : "操作失敗，請稍後再試",
    });
});
app.listen(process.env.PORT || 3000, "0.0.0.0");
