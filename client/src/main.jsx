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
  Coins,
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

function Art() {
  return (
    <svg
      className="art"
      viewBox="0 0 410 210"
      fill="none"
      stroke="#153d34"
      strokeWidth="3.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <ellipse
        fill="#66cfa9"
        stroke="none"
        cx="220"
        cy="187"
        rx="102"
        ry="10"
      />
      <path
        strokeDasharray="6 9"
        strokeWidth="2"
        d="M0 144Q101 186 93 113T49 109T164 75M319 113Q380 145 420 42"
      />
      <path d="M180 138q-1 33-40 27M223 135l22 24 18-9" strokeWidth="6" />
      <path
        fill="#ff815d"
        d="M151 159l-6 23-37-13q0-25 20-23l9 11zM254 149l16-13q23 0 17 17l-28 16z"
      />
      <path stroke="white" d="M115 168l26 9M266 161l17-10" />
      <path d="M158 97Q119 110 111 76M260 86Q310 98 314 59" strokeWidth="5" />
      <g fill="#fffdf4">
        <path d="M110 82q-20-2-14-12l5-1q-8-15 1-16l8 12q8-8 9 4l-3 10zM307 61q-10-14-2-17l5 3q4-24 11-15l-1 13q13-9 13 2l-13 15z" />
        <g transform="rotate(10 212 97)">
          <path d="M156 39q0-16 15-16h82q15 0 15 15v111l-14-9-14 10-14-10-14 10-14-10-14 10-14-10-14 10z" />
          <path
            d="M177 44h41m14 0h13m-68 74h32m13 0h21"
            stroke="#80daba"
            strokeWidth="6"
          />
          <path d="M187 71v8m48-8v8" strokeWidth="8" />
          <path fill="#ff846b" d="M198 82h26q-12 32-26 0Z" />
          <path stroke="#ff9e81" strokeWidth="7" d="M174 88h10m55 0h10" />
        </g>
      </g>
      {[
        [61, 45, -21],
        [349, 131, 23],
      ].map(([x, y, r]) => (
        <g
          key={x}
          transform={"translate(" + x + " " + y + ") rotate(" + r + ")"}
        >
          <ellipse fill="#ffac49" cx="-5" rx="22" ry="24" />
          <ellipse fill="#ffdb65" rx="21" ry="24" />
          <text
            y="9"
            textAnchor="middle"
            strokeWidth="1"
            fill="#163f35"
            fontSize="26"
            fontWeight="bold"
          >
            $
          </text>
        </g>
      ))}
      <path
        fill="#fff9c0"
        d="M126 19q0 15 14 16-14 1-14 16 0-15-14-16 14-1 14-16ZM363 39q0 20 16 20-16 0-16 20 0-20-16-20 16 0 16-20ZM66 164l5 9 9 4-9 4-5 10-4-10-10-4 10-4z"
      />
    </svg>
  );
}
function App() {
  const [group, choose] = useState(
    groups.find((x) => x.id === (invite || localStorage.current)) ||
      groups.find((x) => x.personal),
  );
  const [g, set] = useState(),
    [page, go] = useState("群組"),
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
  const [inviteCode, setCode] = useState(initialCode || "");
  const [direct, setDirect] = useState(
    Boolean(invite && initialCode && !alreadyJoined),
  );
  const [owners, setOwners] = useState({});
  const [target, setTarget] = useState();
  useEffect(() => {
    if (modal !== "我的群組") return;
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
  }, [modal, g?.id]);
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
    api("g/" + group.id + (path ? "/" + path : ""), body, method, group.secret);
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
      set(await api("g/" + x.id, undefined, "GET", x.secret));
    });
  }, []);
  useEffect(() => {
    if (!g || busy || modal) return;
    let live = true;
    const sync = () =>
      request()
        .then((d) => {
          if (live && d.revision > g.revision) refresh(d);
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
  function switchTo(x) {
    localStorage.current = x.id;
    location.href = "/";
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

        go("群組");
      }
      refresh(await request());
      toast(r.message);
    });
  }
  function open(title, x) {
    pick(x);
    show(title);
    pay(x?.amount || "");
    write("");
    style("可愛");
  }
  function nav(title) {
    if (title === "記帳") open("新增帳目");
    else if (title === "個人") run(async () => switchTo(await personal()));
    else if (title === "群組" && (g.personal || page === title))
      show("我的群組");
    else go(title);
  }
  const menu = [
    ["群組", Users],
    ["記帳", Plus],
    g.personal ? ["收支", Wallet] : ["結算", ArrowRightLeft],
    g.personal ? ["我的", UserRound] : ["個人", Wallet],
  ];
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
        go("群組");
        window.scrollTo(0, 0);
      }}
    />
  );
  const period = g.personal && (
    <section className="period">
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
              go("群組");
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
        全月統整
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
  return (
    <>
      <header>
        <div className="wrap flex items-center">
          <button className="brand" onClick={() => go("群組")}>
            <img src="/icon-192.png" />
            債見<span>!</span>
          </button>
          <nav>
            {menu.map(([t, I]) => (
              <button
                key={t}
                className={page === t ? "active" : ""}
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
          <button className="ml-3" onClick={() => go("我的")}>
            {avatar(me, g.members.indexOf(me))}
          </button>
        </div>
      </header>
      <main className="wrap">
        <div className="top">
          <button className="title" onClick={() => show("我的群組")}>
            <span>{g.personal ? "📒" : "🌱"}</span>
            {g.name}
            <ChevronDown />
          </button>
          <div className="stack ml-auto">{active.slice(0, 5).map(avatar)}</div>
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
              <button className="btn red" onClick={() => leave(group)}>
                退出群組
              </button>
            )}
          </div>
        )}
        <div className="hero">
          <Art />
          <div className="relative">
            <div className="flex gap-2 items-center font-bold">
              <Coins />
              {g.personal ? month + " 收支結餘" : "群組未結清總額"}
            </div>
            <div
              className="amount"
              style={
                Math.abs(amountShown) >= 1000000
                  ? { fontSize: "clamp(18px,4.5vw,34px)" }
                  : {}
              }
            >
              <span>NT$</span> {amountShown.toLocaleString("en-US")}
            </div>
            <div className="flex items-center gap-2 font-semibold text-sm">
              <span className="dot" />
              {g.personal
                ? "收入 " + money(earned) + " · 支出 " + money(spent)
                : g.outstanding
                  ? "距離結清還有 " + g.transfers.length + " 筆"
                  : "全部結清，債見！"}
            </div>
          </div>
          <button className="btn coral" onClick={() => open("新增帳目")}>
            <Plus />
            新增帳目
          </button>
        </div>
        {period}
        <div className="cols">
          <div className="space-y-5 min-w-0">
            {g.personal && page === "收支" ? (
              <Daily
                report={report}
                choose={(d) => {
                  setDay(d);
                  setKind(-1);
                  go("群組");
                }}
              />
            ) : g.personal && page === "我的" ? (
              <section>
                <h2>我的帳本</h2>
                <p>個人帳本僅限自己使用。與朋友分帳時，請建立或加入群組。</p>
                <button className="btn mint" onClick={() => show("我的群組")}>
                  管理群組
                </button>
              </section>
            ) : page === "群組" ? (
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
                    <div className="flex gap-2">
                      {["全部", "收入", "支出"].map((title, k) => (
                        <button
                          key={k}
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
                        當日收入 {money(report.days.get(day)?.[1] || 0)} · 支出{" "}
                        {money(report.days.get(day)?.[0] || 0)}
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
                {!entries.length && <p>目前沒有符合的帳目。</p>}
                {entries.map((e) => (
                  <button
                    key={e.id}
                    className="row w-full text-left"
                    onClick={() => open("帳目明細", e)}
                  >
                    <span className={"icon " + e.categoryId}>
                      {icons[e.categoryId] || (e.income ? "💰" : "🧾")}
                    </span>
                    <div>
                      <strong>{e.name}</strong>
                      <small>
                        {g.personal
                          ? (e.income ? "收入" : "支出") +
                            " · " +
                            cats.find((c) => c.id === e.categoryId)?.name
                          : names[e.payer] +
                            " 付款 · " +
                            e.shares.filter((s) => s.weight).length +
                            " 人分攤"}
                      </small>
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
                      <small>{g.personal ? e.bookedOn : date(e.created)}</small>
                    </div>
                    <ChevronRight />
                  </button>
                ))}
                {g.personal ? (
                  <div className="row">
                    {kind === 1 ? "收入合計" : kind === 0 ? "支出合計" : "結餘"}
                    <b className="ml-auto">
                      NT${" "}
                      {entries
                        .reduce(
                          (a, e) =>
                            a + (kind === -1 && !e.income ? -1 : 1) * e.total,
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
                  <div className="row flex-wrap" key={i}>
                    <strong className="mr-auto">{line(t)}</strong>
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
                  <button className="btn" onClick={() => card(summary, lines)}>
                    <Download />
                    下載結算圖卡
                  </button>
                </div>
              </section>
            ) : (
              <section>
                <h2>
                  <UserRound />
                  我的信用徽章
                </h2>
                <p>
                  {me.name} · {balance(me)} {money(g.net[g.me])}
                </p>
                {["秒還達人", "墊錢天使", "結清王"].map((t, i) => (
                  <div className="row" key={t}>
                    <span className="text-3xl">{["⚡", "😇", "👑"][i]}</span>
                    <div>
                      {t}
                      <small>
                        {
                          [
                            "24 小時內還清",
                            "本組墊付次數最多",
                            "付出最後一筆，讓全組結清",
                          ][i]
                        }
                      </small>
                    </div>
                    <span className="ml-auto">
                      {me.badges.some((b) => b.title === t)
                        ? "已獲得"
                        : "待解鎖"}
                    </span>
                  </div>
                ))}
                <button className="btn mt-3" onClick={() => show("我的群組")}>
                  管理群組
                </button>
              </section>
            )}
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
            {g.personal ? stats : balances}
            {!g.personal && (
              <button
                className="btn w-full mt-4"
                onClick={() => run(async () => switchTo(await personal()))}
              >
                個人帳本
              </button>
            )}
          </aside>
        </div>
      </main>
      {modal && (
        <div
          className="overlay"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && !busy) show("");
          }}
        >
          <section role="dialog" aria-label={modal}>
            <h2>
              {modal}
              <button className="ml-auto round" onClick={() => show("")}>
                <X />
              </button>
            </h2>
            {modal === "我的群組" && (
              <>
                {!saved().some((x) => x.personal) && (
                  <button
                    className="row w-full"
                    onClick={() => run(async () => switchTo(await personal()))}
                  >
                    個人帳本
                  </button>
                )}
                {saved().map((x) => {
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
                        {x.name}
                        {x.id === g.id && <Check />}
                      </button>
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
                <div className="flex flex-wrap gap-2 mt-5">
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
            )}
            {modal === "退出群組" && (
              <>
                <p>
                  確定退出「{target.name}
                  」嗎？退出後將無法查看群組。其他成員仍可查看過往帳目及還款紀錄。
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
                  所有成員的帳目、還款和歷史紀錄都會永久刪除，無法復原。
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
                      {names[s.memberId]}{" "}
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
                  run(async () => write((await request("ai", { tone })).text));
                }}
              >
                <select
                  value={tone}
                  onChange={(e) => {
                    style(e.target.value);
                    write("");
                  }}
                >
                  {["可愛", "幽默", "正經"].map((t) => (
                    <option key={t}>{t}</option>
                  ))}
                </select>
                <button className="btn mint">
                  <Send />
                  生成提醒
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
      {party && (
        <div className="party">
          <PartyPopper size={72} /> 債見！ 🎉
        </div>
      )}
    </>
  );
}
createRoot(document.getElementById("root")).render(<App />);
