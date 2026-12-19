import React, { useState } from "react";
import {
  ChartPie,
  CalendarDays,
  ArrowDownLeft,
  ArrowUpRight,
  ChevronRight,
} from "lucide-react";
const cash = (n) => "$" + n.toLocaleString("en-US");
const colors = [
  "#55CC73",
  "#82B8F5",
  "#FFE000",
  "#19A638",
  "#FF7254",
  "#A3A0F5",
  "#FFAE74",
  "#F58BC7",
];
export function Breakdown({ report, cats, select }) {
  return (
    <section className="summary">
      <h2>
        <ChartPie />
        每月收支
      </h2>
      {[1, 0].map((i) => {
        const sum = report.totals[i],
          title = i ? "收入" : "支出";
        const rows = [...report.categories[i]].sort((a, b) => b[1] - a[1]);
        let start = 0;
        const slices = rows.map(([id, n], k) => {
          const name = cats.find((c) => c.id === id)?.name || "其他";
          const end = start + (100 * n) / sum;
          const color =
            (i ? colors[k] : colors[colors.length - 1 - k]) ||
            "hsl(" + k * 137.51 + " 60% 55%)";
          const segment = color + " " + start + "% " + end + "%";
          start = end;
          return { segment, color, name, n, id };
        });
        return (
          <article className={"breakdown " + (i ? "in" : "out")} key={i}>
            <button
              className="flex justify-between w-full items-center"
              onClick={() => select(i)}
            >
              <span className="trend">
                {i ? <ArrowDownLeft /> : <ArrowUpRight />}
              </span>
              {title}明細<b className="ml-auto">{cash(sum)}</b>
              <ChevronRight />
            </button>
            {sum ? (
              <>
                <div
                  className="pie"
                  role="img"
                  aria-label={title + "類別圓餅圖"}
                  style={{
                    background:
                      "conic-gradient(" +
                      slices.map((s) => s.segment).join(",") +
                      ")",
                  }}
                />
                {slices.map(({ id, n, name, color }) => (
                  <div className="legend" key={id}>
                    <span style={{ background: color }} />
                    {name}
                    <small>{+((100 * n) / sum).toFixed(1)}%</small>
                    <strong>{cash(n)}</strong>
                  </div>
                ))}
              </>
            ) : (
              <small>本月尚無{title}</small>
            )}
          </article>
        );
      })}
    </section>
  );
}
export function Daily({ report, choose }) {
  return (
    <section>
      <h2>
        <CalendarDays />
        每日收支
      </h2>
      <div className="dayRow">
        <small>日期</small>
        <small>收入</small>
        <small>支出</small>
        <small>結餘</small>
      </div>
      {[...report.days].map(([day, [spent, earned]]) => (
        <button key={day} className="dayRow" onClick={() => choose(day)}>
          <span>{day.slice(5).replace("-", "/")}</span>
          <span className="green">{cash(earned)}</span>
          <span className="red">{cash(spent)}</span>
          <span>{cash(earned - spent)}</span>
        </button>
      ))}
      {!report.days.size && <p>這個月還沒有收支紀錄。</p>}
      <div className="dayRow">
        <strong>全月</strong>
        <span>{cash(report.totals[1])}</span>
        <span>{cash(report.totals[0])}</span>
        <span>{cash(report.totals[1] - report.totals[0])}</span>
      </div>
      <small>點選日期查看當日明細。</small>
    </section>
  );
}
export function Manage({ cats, income, update }) {
  const [name, setName] = useState("");
  const title = income ? "收入" : "支出";
  return (
    <div className="note">
      <div className="flex items-center gap-2">
        <input
          aria-label="新類別名稱"
          placeholder={"新增" + title + "類別"}
          maxLength={20}
          value={name}
          onKeyDown={(e) => {
            if (e.key === "Enter") e.preventDefault();
          }}
          onChange={(e) => setName(e.target.value)}
        />
        <button
          className="btn"
          disabled={!name.trim()}
          type="button"
          onClick={() =>
            update({ income, name: name.trim() }, () => setName(""))
          }
        >
          新增類別
        </button>
      </div>
      <small>刪除選項會保留舊帳。再次新增同名類別即可恢復。</small>
      <div className="flex gap-2 flex-wrap mt-2">
        {cats.map((c) => (
          <button
            className="btn"
            type="button"
            key={c.id}
            aria-label={"刪除" + c.name}
            onClick={() => {
              if (
                confirm(
                  "從" + title + "選項刪除「" + c.name + "」？歷史帳目會保留。",
                )
              )
                update({ income, removeId: c.id });
            }}
          >
            {c.name} ×
          </button>
        ))}
      </div>
    </div>
  );
}
