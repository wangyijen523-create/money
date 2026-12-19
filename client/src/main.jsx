import { OtherGroup, BadgeCard, Rules, Collection } from "./Badges";
import { tones, chooseNudge } from "./nudges";
import { Award, RefreshCw } from "lucide-react";
import { loadLedger } from "./ledger";
import { Amount, Flow, Empty, Pop } from "./Pop";
import { Breakdown, Daily } from "./Budget";
import { today, summarize } from "./budget";
import { parseInvite, makeInvite } from "./invite";
import { Preview } from "./Receipt";
import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  Users,
  Plus,
  ArrowRightLeft,
  ChartPie,
  UserRound,
  Moon,
  Sun,
  ChevronDown,
  ChevronRight,
  UserPlus,
  ReceiptText,
  History,
  Wallet,
  ArrowRight,
  Copy,
  Download,
  X,
  Check,
  PartyPopper,
  Send,
  CalendarDays,
  ArrowUpRight,
  BookOpen,
} from "lucide-react";
import Entry from "./Entry";
import { api, card } from "./cards";
import "./style.css";
if (import.meta.env.PROD && "serviceWorker" in navigator)
  navigator.serviceWorker.register("/sw.js");
const money = (n) => "$" + Math.abs(n).toLocaleString("en-US");
const date = (x) =>
  new Date(x).toLocaleString("zh-TW", {
    month: "numeric",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "Asia/Taipei",
  });
const icons = {
  food: "🍕",
  drink: "🧋",
  stay: "🏡",
  ride: "🛵",
  paper: "✏️",
  other: "📦",
  play: "🤿",
  shop: "🛍️",
};
const saved = () => JSON.parse(localStorage.groups || "[]");
const groups = saved();
function forget(id) {
  localStorage.groups = JSON.stringify(saved().filter((x) => x.id !== id));
  localStorage.removeItem("current");
  location.replace("/");
}
function Line({ value }) {
  return (
    <a
      className="btn lineShare"
      target="_blank"
      rel="noopener noreferrer"
      href={"https://line.me/R/share?text=" + encodeURIComponent(value)}
    >
      分享到 LINE
    </a>
  );
}
const originalLink = location.href;
const { id: invite, code: initialCode } = parseInvite(originalLink);
const alreadyJoined = groups.some((x) => x.id === invite);
if (invite) history.replaceState(null, "", "/");

function App() {
  const [burst, celebrateSave] = useState(0);
  const [group, choose] = useState(
    groups.find((x) => x.id === (invite || localStorage.current)) ||
      groups.find((x) => x.personal),
  );
  const [g, set] = useState(),
    [page, go] = useState(
      !invite && group?.personal && location.hash === "#budget"
        ? "收支"
        : "明細",
    ),
    [modal, show] = useState(
      invite && !groups.some((x) => x.id === invite) ? "加入群組" : "",
    ),
    [item, pick] = useState(),
    [busy, lock] = useState(false),
    [msg, say] = useState(""),
    [dark, theme] = useState(localStorage.theme === "dark"),
    [party, celebrate] = useState(false),
    [tone, style] = useState("可愛"),
    [text, write] = useState(""),
    [amount, pay] = useState("");
  useEffect(() => {
    if (!g || location.hash.startsWith("#entry-")) return;
    history.replaceState(null, "", page === "收支" ? "/#budget" : "/");
  }, [page, g?.id]);
  const [inviteCode, setCode] = useState(initialCode || "");
  const [direct, setDirect] = useState(
    Boolean(invite && initialCode && !alreadyJoined),
  );
  const [owners, setOwners] = useState({});
  const [target, setTarget] = useState();
  useEffect(() => {
    if (modal !== "我的群組" && page !== "清單") return;
    let live = true;
    for (const x of saved().filter((x) => !x.personal && x.id !== g?.id)) {
      api("g/" + x.id + "/management", undefined, "GET", x.secret)
        .then((info) => {
          if (live) setOwners((prev) => ({ ...prev, [x.id]: info }));
        })
        .catch((e) => {
          if (live && e.status === 410)
            setOwners((prev) => ({ ...prev, [x.id]: { deleted: true } }));
        });
    }
    return () => {
      live = false;
    };
  }, [modal, g?.id, page]);
  function leave(x) {
    run(async () => {
      const info = await api("g/" + x.id, undefined, "GET", x.secret);
      setTarget({ ...x, revision: info.revision, balance: info.net[info.me] });
      show("退出群組");
    });
  }
  function confirmRemoval(x, info) {
    setTarget({ ...info, id: x.id, name: x.name, secret: x.secret });
    show("刪除群組");
  }

  useEffect(() => {
    if (!modal) return;
    const dialog = document.querySelector("[role=dialog]");
    if (!dialog) return;
    function trap(event) {
      if (event.key !== "Tab") return;
      const items = [
        ...dialog.querySelectorAll(
          "button:not(:disabled), input:not(:disabled), select, a[href]",
        ),
      ].filter((e) => e.getClientRects().length);
      if (!items.length) return;
      const boundary = event.shiftKey ? items[0] : items.at(-1);
      if (document.activeElement === boundary) {
        event.preventDefault();
        (event.shiftKey ? items.at(-1) : items[0]).focus();
      }
    }
    dialog.addEventListener("keydown", trap);
    return () => dialog.removeEventListener("keydown", trap);
  }, [modal, !!g]);
  const [month, changeMonth] = useState(today().slice(0, 7));
  const [day, setDay] = useState("");
  const [kind, setKind] = useState(-1);
  async function personal() {
    const existing = saved().find((x) => x.personal);
    if (existing) return existing;
    const x = await api("groups", {
      name: "個人帳本",
      nick: "我",
      personal: true,
    });
    localStorage.groups = JSON.stringify([x, ...saved()]);
    return x;
  }
  const request = (path = "", body, method) =>
    path
      ? api("g/" + group.id + "/" + path, body, method, group.secret)
      : loadLedger(group, saved());
  function toast(t) {
    say(t);
    clearTimeout(window.timer);
    window.timer = setTimeout(() => say(""), 3000);
  }
  async function run(fn) {
    if (busy) return;
    lock(true);
    try {
      await fn();
    } catch (e) {
      if (e.status === 410 && e.groupId) return forget(e.groupId);
      toast(e.message);
    } finally {
      lock(false);
    }
  }
  function refresh(data) {
    if (g?.outstanding && !data.outstanding) {
      celebrate(true);
      setTimeout(() => celebrate(false), 3000);
    }
    set(data);
  }
  useEffect(() => {
    run(async () => {
      const x = group || (await personal());
      choose(x);
      if (alreadyJoined) {
        localStorage.current = x.id;
        toast("你已加入這個群組，已直接開啟。");
      }
      const ledger = await loadLedger(x, saved());
      set(ledger);
      const origin = ledger.expenses.find(
        (e) => "#entry-" + e.id === location.hash,
      );
      if (origin && !ledger.personal) {
        open("帳目明細", origin);
        history.replaceState(null, "", "/");
      }
    });
  }, []);
  useEffect(() => {
    if (!g || busy || modal) return;
    let live = true;
    const sync = () =>
      request()
        .then((d) => {
          if (
            live &&
            (d.revision > g.revision ||
              (d.revision === g.revision && d.shareVersion !== g.shareVersion))
          )
            refresh(d);
        })
        .catch((e) => {
          if (live && e.status === 410) forget(group.id);
        });
    sync();
    const timer = setInterval(sync, 7000);
    return () => {
      live = false;
      clearInterval(timer);
    };
  }, [g, modal, busy]);
  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    localStorage.theme = dark ? "dark" : "light";
  }, [dark]);
  useEffect(() => {
    const key = (e) => {
      if (e.key === "Escape") show("");
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [busy]);
  if (!g)
    return (
      <center className="p-16">
        {busy ? "正在翻開帳本…" : "無法連線，請確認網路"}
        <br />
        <button
          onClick={() => {
            localStorage.removeItem("current");
            location.href = "/";
          }}
        >
          重新載入
        </button>
      </center>
    );
  function switchTo(x, hash = "") {
    localStorage.current = x.id;
    if (hash) {
      history.replaceState(null, "", "/" + hash);
      location.reload();
    } else location.href = "/";
  }
  const active = g.members.filter((m) => !m.leftAt);
  const names = Object.fromEntries(
    g.members.map((m) => [m.id, m.name + (m.leftAt ? "（已退出）" : "")]),
  );
  const line = (t) =>
    names[t.from] + " → " + names[t.to] + " " + money(t.amount);
  const lines = g.outstanding ? g.transfers.map(line) : ["全部結清，債見！"];
  const copy = (s) =>
    run(async () => {
      await navigator.clipboard.writeText(s);
      toast("已複製，可以貼到 LINE 囉！");
    });
  function save(path, body, method) {
    run(async () => {
      const { photo, ...fields } = body;
      let payload = { ...fields, revision: g.revision };
      if (photo) {
        const form = new FormData();
        form.append("entry", JSON.stringify(payload));
        form.append("receipt", photo, "receipt.jpg");
        payload = form;
      }
      const r = await request(path, payload, method);
      show("");
      if (g.personal && body.bookedOn && method !== "DELETE") {
        changeMonth(body.bookedOn.slice(0, 7));
        if (day) setDay(body.bookedOn);
        if (kind !== -1) setKind(Number(!!body.income));

        go("明細");
      }
      refresh(await request());
      if (method !== "DELETE") celebrateSave((v) => v + 1);
      toast(r.message);
    });
  }
  async function nextNudge() {
    const key = "nudgeHistory:" + tone;
    const recent = JSON.parse(localStorage.getItem(key) || "[]");
    let suggestion = "";
    if (g.receiptAI) {
      try {
        suggestion = (await request("ai", { tone })).text || "";
      } catch (e) {
        if ([403, 410].includes(e.status)) throw e;
      }
    }
    const next = chooseNudge(tone, recent, suggestion);
    localStorage.setItem(key, JSON.stringify([...recent, next].slice(-5)));
    write(next);
  }
  function open(title, x) {
    say("");
    pick(x);
    show(title);
    pay(x?.amount || "");
    write("");
    style("可愛");
  }
  function nav(title) {
    window.scrollTo(0, 0);
    if (title === "群組") return go("清單");
    if (title === "我的") return go("我的");
    if (!g.personal)
      return run(async () =>
        switchTo(await personal(), title === "收支" ? "#budget" : ""),
      );
    if (title === "個人") {
      setDay("");
      setKind(-1);
      go("明細");
    } else go("收支");
  }
  const menu = [
    ["群組", Users],
    ["個人", BookOpen],
    ["收支", ChartPie],
    ["我的", UserRound],
  ];
  const tab =
    page === "清單"
      ? "群組"
      : page === "我的"
        ? "我的"
        : !g.personal
          ? "群組"
          : page === "收支"
            ? "收支"
            : "個人";
  const avatar = (m, i) => (
    <span key={m.id} className={"avatar a" + (i % 4)} title={m.name}>
      {Array.from(m.name).at(-1)}
    </span>
  );
  const balance = (m) =>
    g.net[m.id] > 0 ? "應收回" : g.net[m.id] < 0 ? "應付出" : "已平衡";
  const inviteLink = makeInvite(location.origin, g.id, g.code);
  const summary = g.name + " 結算";
  const settle = page === "結算";
  const me = g.members.find((m) => m.id === g.me);
  const cats = g.categories;
  const report = summarize(g.expenses, month);
  const entries = g.personal
    ? report.monthly.filter(
        (e) =>
          (!day || e.bookedOn === day) &&
          (kind === -1 || Number(e.income) === kind),
      )
    : g.expenses;
  const spent = g.personal
    ? report.totals[0]
    : entries.reduce((sum, e) => sum + e.total, 0);
  const earned = report.totals[1];
  const amountShown = g.personal ? earned - spent : g.outstanding;
  const stats = (
    <Breakdown
      report={report}
      cats={cats}
      select={(i) => {
        setDay("");
        setKind(i);
        go("明細");
        window.scrollTo(0, 0);
      }}
    />
  );
  const period = g.personal && (
    <section className="period">
      <h2>
        <CalendarDays />
        日期篩選
        <svg
          className="scribble"
          viewBox="0 0 84 32"
          fill="none"
          stroke="currentColor"
          strokeWidth="3.4"
          strokeLinecap="round"
        >
          <path d="M3 17Q24-2 13 16T33 14T49 16T65 14T81 13" />
        </svg>
      </h2>
      <label>
        統計月份
        <input
          type="month"
          value={month}
          onChange={(e) => {
            if (e.target.value) {
              changeMonth(e.target.value);
              setDay("");
            }
          }}
        />
      </label>
      <label>
        單日明細
        <input
          type="date"
          value={day}
          onChange={(e) => {
            const d = e.target.value;
            setDay(d);
            if (d) {
              changeMonth(d.slice(0, 7));
              go("明細");
            }
          }}
        />
      </label>
      <button
        className="btn mint"
        onClick={() => {
          setDay("");
          setKind(-1);
          go("收支");
        }}
      >
        全月統整 <ArrowUpRight />
      </button>
    </section>
  );
  const balances = (
    <section>
      <h2>
        <Wallet />
        成員淨額<small className="ml-auto">{active.length} 人</small>
      </h2>
      {g.members
        .filter((m) => !m.leftAt || g.net[m.id])
        .map((m, i) => (
          <div key={m.id} className="row">
            {avatar(m, i)}
            <strong>
              {names[m.id]}
              {m.id === g.me && <small>（我）</small>}
            </strong>
            <div
              className={
                "ml-auto text-right " + (g.net[m.id] < 0 ? "red" : "green")
              }
            >
              <b>
                {g.net[m.id] > 0 ? "+" : g.net[m.id] < 0 ? "−" : ""}
                {money(g.net[m.id])}
              </b>
              <small>{balance(m)}</small>
            </div>
          </div>
        ))}
      {!settle && (
        <button className="btn mint mt-4 w-full" onClick={() => go("結算")}>
          查看結算 <ArrowRight />
        </button>
      )}
    </section>
  );
  const groupList = (full) => (
    <>
      {!full && !saved().some((x) => x.personal) && (
        <button
          className="row w-full"
          onClick={() => run(async () => switchTo(await personal()))}
        >
          個人帳本
        </button>
      )}
      {saved()
        .filter((x) => !full || !x.personal)
        .map((x) => {
          const info = x.id === g.id ? g : owners[x.id];
          const owns =
            !x.personal &&
            info &&
            (x.id === g.id ? g.ownerId === g.me : info.owner === true);
          return (
            <div className="row" key={x.id}>
              <button
                className="flex items-center text-left gap-2 flex-1"
                disabled={info?.deleted}
                onClick={() => switchTo(x)}
              >
                <span>
                  {x.name}
                  <small>
                    {x.personal
                      ? "個人收支"
                      : owns
                        ? "建立者 · 查看帳目與結算"
                        : "查看帳目與結算"}
                  </small>
                </span>
                {x.id === g.id && <Check />}
              </button>
              {full && !info?.deleted && (
                <button
                  className="chip badgeLink"
                  onClick={() => open("我的徽章", x)}
                >
                  <Award />
                  我的徽章
                </button>
              )}
              {info?.deleted ? (
                <button className="chip" onClick={() => forget(x.id)}>
                  已失效 · 移除紀錄
                </button>
              ) : owns ? (
                <button
                  className="btn red"
                  onClick={() => confirmRemoval(x, info)}
                >
                  刪除群組
                </button>
              ) : !x.personal && info ? (
                <button className="btn red" onClick={() => leave(x)}>
                  退出群組
                </button>
              ) : null}
            </div>
          );
        })}
      <div className="groupActions flex flex-wrap gap-2 mt-5">
        <button className="btn mint" onClick={() => show("建立群組")}>
          建立群組
        </button>
        <button
          className="btn"
          onClick={() => {
            setDirect(false);
            setCode("");
            show("加入群組");
          }}
        >
          加入群組
        </button>
      </div>
    </>
  );
  const shortcuts = (
    <section className="shortcuts">
      <h2>常用功能</h2>
      <button className="row" onClick={() => nav("個人")}>
        <BookOpen />
        個人記帳
        <ChevronRight />
      </button>
      <button className="row" onClick={() => nav("收支")}>
        <ChartPie />
        每日收支與每月統計
        <ChevronRight />
      </button>
      <button className="row" onClick={() => nav("群組")}>
        <Users />
        群組分帳與還款
        <ChevronRight />
      </button>
      <button className="row" onClick={() => theme(!dark)}>
        {dark ? <Sun /> : <Moon />}切換為{dark ? "淺" : "深"}色模式
        <ChevronRight />
      </button>
      <small>
        這個瀏覽器保存你的帳本身分。清除網站資料或更換裝置後，將無法取回原本的帳本。
      </small>
    </section>
  );
  return (
    <>
      <header>
        <div className="wrap flex items-center">
          <button className="brand" onClick={() => go("明細")}>
            <img src="/mark.svg" alt="" />
            債見<span>!</span>
          </button>
          <nav>
            {menu.map(([t, I]) => (
              <button
                key={t}
                aria-current={tab === t ? "page" : undefined}
                className={tab === t ? "active" : ""}
                onClick={() => nav(t)}
              >
                <I />
                {t}
              </button>
            ))}
          </nav>
          <button
            className="round ml-auto"
            aria-label="切換深淺色"
            onClick={() => theme(!dark)}
          >
            {dark ? <Sun /> : <Moon />}
          </button>
          <button
            aria-label="我的帳本與徽章"
            className="ml-3"
            onClick={() => go("我的")}
          >
            {avatar(me, g.members.indexOf(me))}
          </button>
        </div>
      </header>
      <main className="wrap">
        {page === "清單" ? (
          <div className="cols">
            <section className="directory">
              <h2>
                <Users />
                我的群組
              </h2>
              <p>
                和朋友分帳，先建立群組或用邀請連結加入。點選群組名稱就能記帳、結算和追蹤還款。
              </p>
              {groupList(true)}
            </section>
            <aside>
              <section className="guide">
                <h2>分帳怎麼算？</h2>
                <p>
                  例如兩人一起吃飯，總共 400
                  元。平均分攤後，個人帳本只會記下你的 200 元。
                </p>
                <button className="btn w-full" onClick={() => nav("個人")}>
                  查看個人帳本 <ArrowRight />
                </button>
              </section>
            </aside>
          </div>
        ) : (
          <>
            {page !== "我的" && (
              <>
                <div className="headTools">
                  <div className="top">
                    <button className="title" onClick={() => show("我的群組")}>
                      <span className="bookmark">
                        {g.personal ? <BookOpen /> : <Users />}
                      </span>
                      {g.personal && page === "收支" ? "收支統計" : g.name}
                      <ChevronDown />
                    </button>
                    <div className="stack ml-auto">
                      {!g.personal && active.slice(0, 5).map(avatar)}
                    </div>
                    {g.personal ? (
                      <button className="btn" onClick={() => show("我的群組")}>
                        <Users />
                        群組管理
                      </button>
                    ) : (
                      <button className="btn" onClick={() => show("邀請成員")}>
                        <UserPlus />
                        邀請
                      </button>
                    )}
                  </div>
                  {!g.personal && (
                    <div className="groupTools">
                      <button className="btn" onClick={() => show("我的群組")}>
                        <Users />
                        群組管理
                      </button>
                      {g.ownerId === g.me ? (
                        <button
                          className="btn red"
                          onClick={() => confirmRemoval(group, g)}
                        >
                          刪除群組
                        </button>
                      ) : (
                        <button
                          className="btn red"
                          onClick={() => leave(group)}
                        >
                          退出群組
                        </button>
                      )}
                    </div>
                  )}
                </div>
                {!g.personal && (
                  <div className="switcher">
                    <button
                      className={"btn " + (!settle ? "mint" : "")}
                      onClick={() => go("明細")}
                    >
                      <ReceiptText />
                      群組帳目
                    </button>
                    <button
                      className={"btn " + (settle ? "mint" : "")}
                      onClick={() => go("結算")}
                    >
                      <ArrowRightLeft />
                      結算與還款
                    </button>
                    <button
                      className="btn badgeLink"
                      onClick={() => open("我的徽章", group)}
                    >
                      <Award />
                      我的徽章
                    </button>
                  </div>
                )}
                <div className={"overview " + (g.personal ? "" : "team")}>
                  <div className="hero">
                    <img className="art" src="/wallet.svg" alt="" />
                    <div className="balanceCopy">
                      <div className="balanceTitle">
                        {g.personal ? (
                          <>
                            <span>{month.replace("-", " / ")}</span>收支結餘
                          </>
                        ) : (
                          "群組未結清總額"
                        )}
                      </div>
                      <Amount value={amountShown} />
                      {g.personal ? (
                        <Flow {...{ earned, spent, money }} />
                      ) : (
                        <div className="due">
                          {g.outstanding
                            ? "距離結清還有 " + g.transfers.length + " 筆"
                            : "全部結清，債見！"}
                        </div>
                      )}
                    </div>
                    <button
                      className="btn coral"
                      onClick={() => open("新增帳目")}
                    >
                      <Plus />
                      新增帳目
                    </button>
                  </div>
                  {period}
                </div>
              </>
            )}
            <div className="cols">
              <div className="space-y-5 min-w-0">
                {g.personal && page === "收支" ? (
                  <Daily
                    report={report}
                    choose={(d) => {
                      setDay(d);
                      setKind(-1);
                      go("明細");
                    }}
                  />
                ) : page === "我的" ? (
                  <Collection
                    books={saved()}
                    current={g}
                    me={me}
                    manage={() => show("我的群組")}
                  />
                ) : page === "明細" ? (
                  <section>
                    <h2>
                      <ReceiptText />
                      {g.personal
                        ? day
                          ? day.slice(5) + " 明細"
                          : "本月明細"
                        : "群組帳目"}
                      <small>{entries.length} 筆</small>
                      <button
                        className="sub ml-auto"
                        onClick={() => show("修改紀錄")}
                      >
                        <History />
                        修改紀錄
                      </button>
                    </h2>
                    {g.personal && (
                      <>
                        <div className="tabs">
                          {["全部", "收入", "支出"].map((title, k) => (
                            <button
                              key={k}
                              aria-pressed={kind === [-1, 1, 0][k]}
                              className={
                                "btn flex-1 " +
                                (kind === [-1, 1, 0][k] ? "mint" : "")
                              }
                              onClick={() => setKind([-1, 1, 0][k])}
                            >
                              {title}
                            </button>
                          ))}
                        </div>
                        {day && (
                          <div className="row">
                            當日收入 {money(report.days.get(day)?.[1] || 0)} ·
                            支出 {money(report.days.get(day)?.[0] || 0)}
                            <button
                              className="chip ml-auto"
                              onClick={() => setDay("")}
                            >
                              整月
                            </button>
                          </div>
                        )}
                      </>
                    )}
                    {g.personal && (
                      <small className="shareHint">
                        目前加入的群組只計入你分攤的金額。點選群組支出可查看原帳目。
                      </small>
                    )}
                    {!entries.length && (
                      <Empty
                        filtered={g.expenses.length > 0}
                        open={() => open("新增帳目")}
                      />
                    )}
                    {entries.map((e) => (
                      <button
                        key={e.id}
                        className="row w-full text-left"
                        onClick={() =>
                          open(e.source ? "我的分攤" : "帳目明細", e)
                        }
                      >
                        <span className={"icon " + e.categoryId}>
                          {icons[e.categoryId] || (e.income ? "💰" : "🧾")}
                        </span>
                        <div>
                          <strong>{e.name}</strong>
                          <small className="tag">
                            {g.personal
                              ? (e.source
                                  ? "群組 · " + e.source.name
                                  : e.income
                                    ? "收入"
                                    : "支出") +
                                " · " +
                                cats.find((c) => c.id === e.categoryId)?.name
                              : names[e.payer] +
                                " 付款 · " +
                                e.shares.filter((s) => s.weight).length +
                                " 人分攤"}
                          </small>
                          {!g.personal && (
                            <small className="ownShare">
                              我分攤{" "}
                              {money(
                                e.shares.find((s) => s.memberId === g.me)
                                  ?.amount || 0,
                              )}
                            </small>
                          )}
                        </div>
                        <div className="ml-auto text-right">
                          <b
                            className={
                              g.personal ? (e.income ? "green" : "red") : ""
                            }
                          >
                            {g.personal ? (e.income ? "+" : "−") : ""}
                            {money(e.total)}
                          </b>
                          <small>
                            {g.personal ? e.bookedOn : date(e.created)}
                          </small>
                        </div>
                        <ChevronRight />
                      </button>
                    ))}
                    {g.personal ? (
                      <div className="row">
                        {kind === 1
                          ? "收入合計"
                          : kind === 0
                            ? "支出合計"
                            : "結餘"}
                        <b className="ml-auto">
                          NT${" "}
                          {entries
                            .reduce(
                              (a, e) =>
                                a +
                                (kind === -1 && !e.income ? -1 : 1) * e.total,
                              0,
                            )
                            .toLocaleString("en-US")}
                        </b>
                      </div>
                    ) : (
                      <div className="row">
                        支出合計<b className="ml-auto">NT{money(spent)}</b>
                      </div>
                    )}
                  </section>
                ) : settle ? (
                  <section>
                    <h2>
                      <ArrowRightLeft />
                      轉帳清單
                    </h2>
                    {!g.outstanding && <p>沒有待還款項 🎉</p>}
                    {g.transfers.map((t, i) => (
                      <div className="row flex-wrap transfer" key={i}>
                        <strong className="mr-auto">
                          {names[t.from]} → {names[t.to]}{" "}
                          <b>{money(t.amount)}</b>
                        </strong>
                        <button
                          className="chip"
                          onClick={() => open("溫柔催款", t)}
                        >
                          提醒
                        </button>
                        <button
                          className="btn mint"
                          onClick={() => open("記錄還款", t)}
                        >
                          已還款
                        </button>
                      </div>
                    ))}
                    <div className="flex flex-wrap gap-2 mt-4">
                      <button
                        className="btn"
                        onClick={() => copy([summary, ...lines].join("\n"))}
                      >
                        <Copy />
                        複製結算文字
                      </button>
                      <Line value={[summary, ...lines].join("\n")} />
                      <button
                        className="btn"
                        onClick={() => card(summary, lines)}
                      >
                        <Download />
                        下載結算圖卡
                      </button>
                    </div>
                  </section>
                ) : null}
                {settle && (
                  <section>
                    <h2>
                      <History />
                      還款紀錄
                    </h2>
                    {!g.payments.length && <p>尚無還款紀錄</p>}
                    {g.payments.map((t) => (
                      <div className="row flex-wrap" key={t.id}>
                        {line(t)}
                        <small className="ml-auto">{date(t.created)}</small>
                      </div>
                    ))}
                  </section>
                )}
              </div>
              <aside>
                {page === "我的" ? shortcuts : g.personal ? stats : balances}
                {!g.personal && page !== "我的" && (
                  <button
                    className="btn w-full mt-4"
                    onClick={() => run(async () => switchTo(await personal()))}
                  >
                    個人帳本
                  </button>
                )}
              </aside>
            </div>
          </>
        )}
      </main>
      {modal && (
        <div
          className="overlay"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && !busy) show("");
          }}
        >
          <section
            key={modal}
            role="dialog"
            aria-modal="true"
            aria-label={modal}
            data-modal={modal}
          >
            <h2>
              {modal}
              <button
                autoFocus
                aria-label="關閉"
                className="ml-auto round"
                onClick={() => show("")}
              >
                <X />
              </button>
            </h2>
            {modal === "我的徽章" && item.id !== g.id && (
              <>
                <OtherGroup book={item} standalone />
                <Rules />
              </>
            )}
            {modal === "我的徽章" && item.id === g.id && (
              <>
                <BadgeCard
                  name={g.name}
                  nick={me.name}
                  titles={me.badges.map((b) => b.title)}
                />
                <p>
                  {balance(me)} {money(g.net[g.me])}
                </p>
                <Rules />
              </>
            )}
            {modal === "我的群組" && groupList(false)}
            {modal === "退出群組" && (
              <>
                <p>
                  確定退出「{target.name}
                  」嗎？退出後將無法查看群組，個人收支也會移除這個群組的分攤。其他成員仍可查看過往帳目及還款紀錄。
                </p>
                {target.balance !== 0 && (
                  <p className="note">
                    你還有{target.balance > 0 ? "應收" : "應付"}{" "}
                    {money(target.balance)}
                    。退出不會取消欠款，建議先結清。重新加入會建立新身分。
                  </p>
                )}
                <div className="flex gap-3">
                  <button className="btn" onClick={() => show("")}>
                    取消
                  </button>
                  <button
                    className="btn red"
                    onClick={() =>
                      run(async () => {
                        await api(
                          "g/" + target.id + "/leave",
                          { revision: target.revision },
                          "POST",
                          target.secret,
                        );
                        localStorage.groups = JSON.stringify(
                          saved().filter((x) => x.id !== target.id),
                        );
                        localStorage.current = target.id === g.id ? "" : g.id;
                        location.replace("/");
                      })
                    }
                  >
                    確認退出
                  </button>
                </div>
              </>
            )}
            {modal === "刪除群組" && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (e.target.confirmName.value.trim() !== target.name)
                    return toast("群組名稱不符");
                  run(async () => {
                    await api(
                      "g/" + target.id,
                      { revision: target.revision },
                      "DELETE",
                      target.secret,
                    );
                    localStorage.groups = JSON.stringify(
                      saved().filter((x) => x.id !== target.id),
                    );
                    localStorage.current = target.id === g.id ? "" : g.id;
                    location.replace("/");
                  });
                }}
              >
                <p>
                  所有成員的群組帳目、還款和歷史紀錄都會永久刪除，個人收支也會移除本組分攤。
                  {target.outstanding != null &&
                    "未結清 " + money(target.outstanding)}
                </p>
                <label>
                  輸入「{target.name}」確認
                  <input name="confirmName" required />
                </label>
                <button className="btn red">確認永久刪除</button>
              </form>
            )}
            {modal === "邀請成員" && (
              <>
                <p>{inviteLink}</p>
                <small>
                  朋友開啟完整連結後，只需輸入暱稱。已加入的瀏覽器會直接開啟群組。
                </small>
                <p>
                  邀請碼　<b>{g.code}</b>
                </p>
                <button className="btn mint" onClick={() => copy(inviteLink)}>
                  複製邀請連結
                </button>
              </>
            )}
            {["建立群組", "加入群組"].includes(modal) && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const data = Object.fromEntries(new FormData(e.target));
                  run(async () => {
                    if (data.link) {
                      data.id = parseInvite(data.link).id;
                      delete data.link;
                      if (!data.id) throw Error("請輸入完整連結");
                      const old = saved().find((x) => x.id === data.id);
                      if (old) return switchTo(old);
                    }
                    const x = await api("groups", data);
                    localStorage.groups = JSON.stringify([...saved(), x]);
                    switchTo(x);
                  });
                }}
              >
                {modal === "建立群組" ? (
                  <label>
                    活動名稱
                    <input name="name" required maxLength="40" />
                  </label>
                ) : (
                  <>
                    {direct && (
                      <p className="note">
                        已帶入邀請碼 <b>{inviteCode}</b>，輸入暱稱即可加入。
                      </p>
                    )}
                    <label hidden={direct}>
                      邀請連結
                      <input
                        name="link"
                        type={direct ? "hidden" : "url"}
                        required
                        defaultValue={direct ? originalLink : ""}
                        onChange={(e) =>
                          setCode(parseInvite(e.target.value).code || "")
                        }
                      />
                    </label>
                    <label hidden={direct}>
                      邀請碼
                      <input
                        name="code"
                        type={direct ? "hidden" : "text"}
                        value={inviteCode}
                        onChange={(e) => setCode(e.target.value)}
                        required
                      />
                    </label>
                  </>
                )}
                <label>
                  你的暱稱
                  <input name="nick" required maxLength="12" />
                </label>
                <small>
                  免註冊，身分保存在這個瀏覽器。清除資料後無法恢復。
                </small>
                <button className="btn mint">{modal}</button>
              </form>
            )}
            {["新增帳目", "編輯帳目"].includes(modal) && (
              <Entry
                {...{ cats, request, run }}
                refresh={refresh}
                initialIncome={kind === 1}
                initialDate={
                  day ||
                  (month === today().slice(0, 7) ? today() : month + "-01")
                }
                g={{
                  ...g,
                  members: g.members
                    .filter(
                      (m) =>
                        !m.leftAt ||
                        item?.payer === m.id ||
                        item?.shares.some((s) => s.memberId === m.id),
                    )
                    .map((m) => ({ ...m, name: names[m.id] })),
                }}
                edit={item}
                save={(d) =>
                  save(
                    "expenses" + (item ? "/" + item.id : ""),
                    d,
                    item ? "PUT" : "POST",
                  )
                }
              />
            )}
            {modal === "我的分攤" && (
              <>
                <p>
                  {item.source.name} · {item.bookedOn}
                </p>
                <h2>{item.name}</h2>
                <div className="row">
                  我的支出<b className="ml-auto red">{money(item.total)}</b>
                </div>
                <p>
                  這筆支出由群組帳目自動帶入。若要更改金額或分攤者，請到原群組編輯。
                </p>
                <button
                  className="btn mint w-full"
                  onClick={() => {
                    const source = saved().find((x) => x.id === item.source.id);
                    if (source) switchTo(source, "#entry-" + item.id);
                    else toast("已無法存取這個群組");
                  }}
                >
                  查看原群組帳目 <ArrowRight />
                </button>
              </>
            )}
            {modal === "帳目明細" && (
              <>
                <p>
                  {g.personal && (
                    <small>
                      {item.bookedOn} ·{" "}
                      {cats.find((c) => c.id === item.categoryId)?.name}
                    </small>
                  )}
                  {icons[item.categoryId] || (item.income ? "💰" : "🧾")}{" "}
                  {item.name} × {item.quantity} ·{" "}
                  {g.personal
                    ? item.income
                      ? "收入"
                      : "支出"
                    : names[item.payer] + " 付"}{" "}
                  {money(item.total)}
                </p>
                {item.receipt && <Preview request={request} id={item.id} />}
                {!g.personal && <small>{item.mode}分攤</small>}
                {!g.personal &&
                  item.shares.map((s) => (
                    <div className="row" key={s.memberId}>
                      {names[s.memberId]}
                      {s.memberId === g.me && <small>我的分攤</small>}{" "}
                      {!s.weight
                        ? "（尾數）"
                        : item.mode === "份數"
                          ? s.weight + " 份"
                          : ""}
                      <b className="ml-auto">{money(s.amount)}</b>
                    </div>
                  ))}
                <div className="flex gap-3 mt-4">
                  <button className="btn mint" onClick={() => show("編輯帳目")}>
                    編輯
                  </button>
                  <button
                    className="btn red"
                    onClick={() =>
                      confirm("確定刪除這筆帳目？") &&
                      save("expenses/" + item.id, {}, "DELETE")
                    }
                  >
                    刪除
                  </button>
                </div>
              </>
            )}
            {modal === "修改紀錄" &&
              (!g.history.length ? (
                <p>尚無修改紀錄</p>
              ) : (
                g.history.map((h) => (
                  <article key={h.id}>
                    <small>
                      {date(h.created)} · {h.actor} {h.action}
                    </small>
                    {[h.snapshot.before, h.snapshot.after].map(
                      (e, i) =>
                        e && (
                          <p key={i}>
                            {i ? "後" : "前"} ·{" "}
                            {icons[e.categoryId] || (e.income ? "💰" : "🧾")}{" "}
                            {e.name} × {e.quantity} · {names[e.payer]} 付{" "}
                            {money(e.total)}
                            <small>
                              {e.mode} ·{" "}
                              {e.shares
                                .map(
                                  (s) =>
                                    names[s.memberId] +
                                    money(s.amount) +
                                    (e.mode === "份數"
                                      ? "(" + s.weight + "份)"
                                      : ""),
                                )
                                .join("、")}
                            </small>
                          </p>
                        ),
                    )}
                  </article>
                ))
              ))}
            {modal === "記錄還款" && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  save("payments", { ...item, amount: +amount });
                }}
              >
                {line(item)}
                <label>
                  實際還款金額
                  <input
                    required
                    min="1"
                    max={item.amount}
                    type="number"
                    value={amount}
                    onChange={(e) => pay(e.target.value)}
                  />
                </label>
                <p>
                  {amount > item.amount
                    ? "金額超過欠款"
                    : +amount === item.amount
                      ? "此筆將結清"
                      : "還差 " + money(item.amount - amount)}
                </p>
                <button className="btn mint">確認已還款</button>
              </form>
            )}
            {modal === "溫柔催款" && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  run(nextNudge);
                }}
              >
                <select
                  aria-label="催款語氣"
                  disabled={busy}
                  value={tone}
                  onChange={(e) => {
                    style(e.target.value);
                    write("");
                  }}
                >
                  {tones.map((t) => (
                    <option key={t}>{t}</option>
                  ))}
                </select>
                <button className="btn mint">
                  {text ? (
                    <>
                      <RefreshCw />
                      換一句
                    </>
                  ) : (
                    <>
                      <Send />
                      生成提醒
                    </>
                  )}
                </button>
                {text && (
                  <>
                    <p className="note">
                      {text}
                      <br />
                      {line(item)}
                    </p>
                    <button
                      className="btn"
                      type="button"
                      onClick={() => copy(text + "\n" + line(item))}
                    >
                      複製文字
                    </button>
                    <Line value={[g.name, text, line(item)].join("\n")} />
                    <button
                      className="btn"
                      type="button"
                      onClick={() => card("💌 " + g.name, [text, line(item)])}
                    >
                      下載提醒圖卡
                    </button>
                  </>
                )}
              </form>
            )}
          </section>
        </div>
      )}
      {(msg || busy) && <div role="status">{busy ? "處理中…" : msg}</div>}
      <Pop id={burst} />
      {party && (
        <div className="party">
          <div>
            <PartyPopper size={56} /> 債見！
          </div>
        </div>
      )}
    </>
  );
}
createRoot(document.getElementById("root")).render(<App />);
