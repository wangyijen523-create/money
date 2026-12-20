import { tones } from "../client/src/nudges.js";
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
  res.json(
    await db.category.findMany({ where: { groupId: null, income: false } }),
  ),
);
app.post(
  "/api/groups",
  rateLimit({ windowMs: 60000, limit: 30 }),
  async (req, res) => {
    const { id, code, name, nick } = req.body,
      joining = id !== undefined || code !== undefined,
      secret = token();
    const member = await db.$transaction(async (tx) => {
      let group;
      if (joining) {
        check(typeof code === "string" && code.trim(), "請輸入邀請碼");
        const normalized = code.trim().toUpperCase();
        check(id === undefined || (typeof id === "string" && id));
        group = await tx.group.findUnique({
          where: id ? { id } : { code: normalized },
        });
        check(
          group &&
            !group.demo &&
            !group.personal &&
            (group.code === normalized ||
              (id && group.legacyCode === normalized)),
          "邀請碼無效，請向群組成員確認",
        );
        if (
          Array.isArray(req.body.knownIds) &&
          req.body.knownIds.includes(group.id)
        )
          return { id: group.id, existing: true };
        await tx.group.update({
          where: { id: group.id },
          data: { revision: { increment: 1 } },
        });
        check(
          occupied(
            await tx.group.findUnique({ where: { id: group.id }, include }),
          ) < 16,
          "群組已滿",
        );
      } else
        group = await tx.group.create({
          data: {
            name: label(name),
            personal: req.body.personal === true,
            code: randomBytes(3).toString("hex").toUpperCase(),
          },
        });
      const member = await tx.member.create({
        data: { name: label(nick), secret, groupId: group.id },
      });
      if (!joining)
        await tx.group.update({
          where: { id: group.id },
          data: { ownerId: member.id },
        });
      return {
        id: group.id,
        name: group.name,
        secret,
        personal: group.personal,
      };
    });
    res.json(member);
  },
);
const include = {
  categories: true,
  members: {
    select: { id: true, name: true, badges: true, leftAt: true },
    orderBy: { id: "asc" },
  },
  expenses: {
    include: { receipt: { select: { expenseId: true } }, shares: true },
    orderBy: { created: "desc" },
  },
  payments: { orderBy: { created: "desc" } },
  history: { orderBy: { created: "desc" } },
};
// Unsettled former members still participate in the exact settlement calculation.
function occupied(g) {
  const { net } = settle(g);
  return g.members.filter((m) => !m.leftAt || net[m.id] !== 0).length;
}
app.use("/api/g/:id", async (req, res, next) => {
  const id = req.params.id,
    auth = req.get("Authorization")?.slice(7);
  const me = auth
    ? await db.member.findFirst({ where: { groupId: id, secret: auth } })
    : null;
  if (me?.leftAt) return res.status(410).json({ error: "你已退出群組" });
  if (!me && auth && !(await db.group.findUnique({ where: { id } })))
    return res.status(410).json({ error: "群組已刪除" });
  if (!me) return res.status(403).json({ error: "請使用邀請碼或邀請連結加入" });
  req.me = me;
  next();
});
// Resolve only the shares belonging to the supplied browser memberships.
// No personal ledger or other participants' amounts are exposed to a group.
app.post("/api/g/:id/personal-shares", async (req, res) => {
  const book = await db.group.findUnique({
    where: { id: req.params.id },
    select: { personal: true },
  });
  check(book?.personal, "請切換到個人帳本");
  const { memberships } = req.body;
  check(
    Array.isArray(memberships) &&
      memberships.length <= 100 &&
      memberships.every(
        (m) => typeof m?.id === "string" && typeof m.secret === "string",
      ),
  );
  const pairs = new Map(memberships.map((m) => [m.id, m.secret]));
  if (!pairs.size) return res.json([]);
  const shares = await db.expenseShare.findMany({
    where: {
      amount: { gt: 0 },
      member: {
        leftAt: null,
        group: { personal: false, demo: false },
        OR: Array.from(pairs, ([groupId, secret]) => ({ groupId, secret })),
      },
    },
    select: {
      amount: true,
      expense: {
        select: {
          id: true,
          name: true,
          categoryId: true,
          created: true,
          group: { select: { id: true, name: true } },
        },
      },
    },
    orderBy: [{ expense: { created: "desc" } }, { expenseId: "asc" }],
  });
  res.json(
    shares.map(({ amount, expense: e }) => ({
      id: e.id,
      source: e.group,
      name: e.name,
      categoryId: e.categoryId,
      total: amount,
      income: false,
      bookedOn: new Date(e.created.getTime() + 28800000)
        .toISOString()
        .slice(0, 10),
      created: e.created,
    })),
  );
});
app.get("/api/g/:id/badges", async (req, res) => {
  const groupId = req.params.id;
  const [member, counts] = await db.$transaction(
    [
      db.member.findFirst({
        where: {
          id: req.me.id,
          leftAt: null,
          group: { personal: false, demo: false },
        },
        select: {
          name: true,
          group: { select: { name: true } },
          badges: { select: { title: true } },
        },
      }),
      db.expense.groupBy({
        by: ["payer"],
        where: { groupId },
        _count: { _all: true },
      }),
    ],
    { isolationLevel: "RepeatableRead" },
  );
  if (!member) return res.status(410).json({ error: "群組無法使用" });
  const titles = member.badges.map((b) => b.title);
  const max = Math.max(0, ...counts.map((row) => row._count._all));
  if (counts.some((row) => row.payer === req.me.id && row._count._all === max))
    titles.push("墊錢天使");
  res.json({ name: member.group.name, nick: member.name, titles });
});
app.get("/api/g/:id/management", async (req, res) => {
  const g = await db.group.findUnique({
    where: { id: req.params.id },
    select: { ownerId: true, revision: true, personal: true },
  });
  if (!g) return res.status(410).json({ error: "群組已刪除" });
  res.json({
    owner: !g.personal && g.ownerId === req.me.id,
    revision: g.revision,
  });
});
app.post("/api/g/:id/leave", async (req, res) => {
  const id = req.params.id;
  check(Number.isInteger(req.body.revision));
  await db.$transaction(async (tx) => {
    const changed = await tx.group.updateMany({
      where: {
        id,
        revision: req.body.revision,
        personal: false,
        demo: false,
        ownerId: { not: req.me.id },
      },
      data: { revision: { increment: 1 } },
    });
    check(changed.count, "僅加入者能退出，請確認帳本為最新版本");
    const result = await tx.member.updateMany({
      where: { id: req.me.id, groupId: id, leftAt: null },
      data: { leftAt: new Date() },
    });
    check(result.count, "你已退出群組");
  });
  res.json({ message: "已退出群組" });
});
app.delete("/api/g/:id", async (req, res) => {
  const id = req.params.id,
    groupId = id;
  check(Number.isInteger(req.body.revision));
  await db.$transaction(async (tx) => {
    const result = await tx.group.updateMany({
      where: {
        id,
        ownerId: req.me.id,
        personal: false,
        demo: false,
        revision: req.body.revision,
      },
      data: { revision: { increment: 1 } },
    });
    check(result.count, "僅建立者能刪除，請確認帳本為最新版本");
    await tx.change.deleteMany({ where: { groupId } });
    await tx.repayment.deleteMany({ where: { groupId } });
    await tx.expense.deleteMany({ where: { groupId } });
    await tx.badge.deleteMany({ where: { member: { groupId } } });
    await tx.member.deleteMany({ where: { groupId } });
    await tx.group.delete({ where: { id } });
  });
  res.json({ message: "群組已刪除" });
});
app.post("/api/g/:id/categories", async (req, res) => {
  const id = req.params.id;
  const { revision, income, removeId } = req.body;
  check(Number.isInteger(revision) && typeof income === "boolean");
  const result = await db.$transaction(async (tx) => {
    const row = await tx.group.updateMany({
      where: { id, personal: true, revision },
      data: { revision: { increment: 1 } },
    });
    check(row.count, "請重新整理個人帳本後再試");
    const { hiddenCategories } = await tx.group.findUnique({ where: { id } });
    const cats = await tx.category.findMany({
      where: { income, OR: [{ groupId: id }, { groupId: null }] },
    });
    if (removeId) {
      check(
        cats.some((c) => c.id === removeId),
        "找不到類別",
      );
      await tx.group.update({
        where: { id },
        data: {
          hiddenCategories: [...new Set([...hiddenCategories, removeId])],
        },
      });
      return {};
    }
    const name = label(req.body.name);
    check(name.length <= 20, "類別最多 20 字");
    const existing = cats.find((c) => c.name === name);
    if (existing) {
      check(hiddenCategories.includes(existing.id), "這個類別已存在");
      await tx.group.update({
        where: { id },
        data: {
          hiddenCategories: hiddenCategories.filter((x) => x !== existing.id),
        },
      });
      return existing;
    }
    return tx.category.create({
      data: { id: randomBytes(16).toString("hex"), groupId: id, income, name },
    });
  });
  res.json(result);
});
app.get("/api/g/:id", async (req, res) => {
  const g = await db.$transaction(
    (tx) => tx.group.findUnique({ where: { id: req.params.id }, include }),
    { isolationLevel: "RepeatableRead" },
  );
  if (!g) return res.status(410).json({ error: "群組已刪除" });
  delete g.legacyCode;
  g.categories = [
    ...(await db.category.findMany({
      where: { groupId: null, ...(g.personal ? {} : { income: false }) },
      orderBy: { id: "asc" },
    })),
    ...g.categories,
  ];
  const count = g.members.map(
    (m) => g.expenses.filter((e) => e.payer === m.id).length,
  );
  g.members.forEach((m, i) => {
    if (count[i] && count[i] === Math.max(...count))
      m.badges.push({ title: "墊錢天使" });
  });
  res.json({
    ...g,
    receiptAI: Boolean(process.env.AI_API_KEY),
    me: req.me.id,
    ...settle(g),
  });
});
app.post(
  "/api/g/:id/ai",
  rateLimit({ windowMs: 60000, limit: 12 }),
  multer({ limits: { fileSize: 20 * 1024 * 1024, files: 1 } }).single(
    "receipt",
  ),
  async (req, res) => {
    check(
      req.file
        ? ["image/png", "image/jpeg", "image/webp"].includes(req.file.mimetype)
        : tones.includes(req.body.tone),
      "請選 JPG、PNG 或 WebP",
    );
    res.json(await generate(req.file, req.body.tone));
  },
);
app.get("/api/g/:id/expenses/:eid/receipt", async (req, res) => {
  const photo = await db.receipt.findFirst({
    where: { expenseId: req.params.eid, expense: { groupId: req.params.id } },
  });
  if (!photo) return res.status(404).json({ error: "找不到收據" });
  res
    .set("X-Content-Type-Options", "nosniff")
    .type("image/jpeg")
    .send(Buffer.from(photo.image));
});
const upload = multer({
  limits: { files: 1, fileSize: 20 * 1024 * 1024, fields: 1 },
}).single("receipt");
async function write(req, res) {
  if (req.is("multipart/form-data")) {
    const image = req.file?.buffer;
    check(
      image && image[0] === 255 && image[1] === 216 && image[2] === 255,
      "請重新選取照片",
    );
    try {
      req.body = JSON.parse(req.body.entry);
    } catch {
      check(false);
    }
  }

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
      const income = g.personal && b.income === true;
      const cat = await tx.category.findUnique({ where: { id: categoryId } });
      const unchanged =
        before?.categoryId === categoryId && before.income === income;
      check(
        cat &&
          (!cat.groupId || cat.groupId === groupId) &&
          (unchanged ||
            (cat.income === income &&
              !g.hiddenCategories.includes(categoryId))),
        "請選擇有效的收支類別",
      );
      const bookedOn = g.personal
        ? (b.bookedOn ??
          before?.bookedOn ??
          new Date(Date.now() + 28800000).toISOString().slice(0, 10))
        : null;
      if (g.personal)
        check(
          typeof bookedOn === "string" &&
            /^\d{4}-\d{2}-\d{2}$/.test(bookedOn) &&
            Number.isFinite(Date.parse(bookedOn)) &&
            new Date(bookedOn).toISOString().startsWith(bookedOn),
          "日期不正確",
        );
      let create;
      try {
        create = split(
          b,
          g.members
            .filter(
              (m) =>
                !m.leftAt ||
                before?.payer === m.id ||
                before?.shares.some((s) => s.memberId === m.id),
            )
            .map((m) => m.id),
        );
      } catch (e) {
        check(false, e.message);
      }
      const data = {
        income,
        bookedOn,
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
    if (before && g.members.some((m) => m.leftAt)) {
      g.expenses = g.expenses.filter((e) => e.id !== eid);
      if (after) g.expenses.push(after);
      check(occupied(g) <= 16, "異動將超出結算人數上限");
    }
    if (after && req.file) {
      const image = req.file.buffer;
      await tx.receipt.upsert({
        where: { expenseId: after.id },
        create: { expenseId: after.id, image },
        update: { image },
      });
    } else if (after && b.removePhoto === true)
      await tx.receipt.deleteMany({ where: { expenseId: after.id } });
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
app.post("/api/g/:id/expenses", upload, write);
app.post("/api/g/:id/payments", write);
app.put("/api/g/:id/expenses/:eid", upload, write);
app.delete("/api/g/:id/expenses/:eid", write);
app.use(express.static("client/dist"));
app.use((err, req, res, next) => {
  if (!err.status) console.error(err.code || err.name);
  res.status(err.status || 400).json({
    error:
      err.code === "P2002"
        ? "名稱重複，請換一個"
        : err.code === "LIMIT_FILE_SIZE"
          ? "圖片上限 20 MB"
          : err.status === 400
            ? err.message
            : "操作失敗，請稍後再試",
  });
});
app.listen(process.env.PORT || 3000, "0.0.0.0");
