import React, { useEffect, useState } from "react";
import { Award, Check, Crown, Heart, LockKeyhole, Zap } from "lucide-react";
import { api } from "./cards";

const definitions = [
  [Zap, "秒還達人", "24 小時內還清"],
  [Heart, "墊錢天使", "墊付次數最多，可並列"],
  [Crown, "結清王", "付完最後一筆，讓全組結清"],
];
export function BadgeCard({ name, nick, titles }) {
  const count = definitions.filter(([, title]) =>
    titles.includes(title),
  ).length;
  return (
    <article className="badgeCard">
      <h3>
        {name}
        <small>
          {count} / {definitions.length} 已獲得
        </small>
      </h3>
      <small>我的暱稱 · {nick}</small>
      <div className="badgeGrid">
        {definitions.map(([Icon, title, rule]) => {
          const earned = titles.includes(title);
          return (
            <div className={earned ? "won" : ""} key={title}>
              <span>
                <Icon />
              </span>
              <strong>{title}</strong>
              <small>
                {earned ? (
                  <>
                    <Check />
                    已獲得
                  </>
                ) : (
                  <>
                    <LockKeyhole />
                    待解鎖
                  </>
                )}
              </small>
            </div>
          );
        })}
      </div>
    </article>
  );
}
export function Rules() {
  return (
    <div className="badgeRules">
      {definitions.map(([, title, rule]) => (
        <small key={title}>
          <strong>{title}</strong> · {rule}
        </small>
      ))}
    </div>
  );
}
export function OtherGroup({ book, standalone = false }) {
  const [info, set] = useState(null);
  const [attempt, retry] = useState(0);
  useEffect(() => {
    let live = true;
    async function load() {
      try {
        const data = await api(
          "g/" + book.id + "/badges",
          undefined,
          "GET",
          book.secret,
        );
        if (live) set(data);
      } catch (e) {
        if (live) set({ gone: [403, 410].includes(e.status), error: true });
      }
    }
    load();
    window.addEventListener("focus", load);
    const timer = setInterval(() => {
      if (!document.hidden) load();
    }, 30000);
    return () => {
      live = false;
      clearInterval(timer);
      window.removeEventListener("focus", load);
    };
  }, [book.id, book.secret, attempt]);
  if (info?.gone) return standalone ? <p>這個群組已無法存取。</p> : null;
  if (!info || info.error)
    return (
      <p>
        {book.name} ·{" "}
        {info ? (
          <button className="chip" onClick={() => retry((n) => n + 1)}>
            重新載入
          </button>
        ) : (
          "載入中…"
        )}
      </p>
    );
  return <BadgeCard {...info} />;
}
export function Collection({ books, current, me, manage }) {
  const groups = books.filter((x) => !x.personal);
  return (
    <section className="collection">
      <h2>
        <Award />
        我的群組徽章
      </h2>
      {!groups.length && (
        <p>還沒有群組。建立或加入群組後，就能在這裡查看你的徽章。</p>
      )}
      {groups.map((x) =>
        x.id === current.id ? (
          <BadgeCard
            key={x.id}
            name={current.name}
            nick={me.name}
            titles={me.badges.map((b) => b.title)}
          />
        ) : (
          <OtherGroup key={x.id} book={x} />
        ),
      )}
      <Rules />
      <button className="btn mint" onClick={manage}>
        管理群組
      </button>
    </section>
  );
}
