import React from "react";
import { ArrowDownLeft, ArrowUpRight, Plus, Sparkles } from "lucide-react";

export function Amount({ value }) {
  const formatted = value.toLocaleString("en-US");
  return (
    <div
      className="amount"
      data-long={formatted.length >= 8}
      style={{ "--digits": Math.max(5, formatted.length) }}
      aria-live="polite"
    >
      <span>NT$</span>
      <b key={value}>{formatted}</b>
    </div>
  );
}
export function Flow({ earned, spent, money }) {
  return (
    <div className="flow">
      <span>
        <ArrowDownLeft />
        收入 <b>{money(earned)}</b>
      </span>
      <span>
        <ArrowUpRight />
        支出 <b>{money(spent)}</b>
      </span>
    </div>
  );
}
export function Empty({ open, filtered }) {
  return (
    <div className="empty">
      <img src="/note.svg" alt="" />
      <strong>
        {filtered ? "這裡還沒有符合的帳目" : "還沒有帳目，來記第一筆吧！"}
      </strong>
      <button onClick={open}>
        <Plus />
        新增一筆
      </button>
    </div>
  );
}
export function Pop({ id }) {
  return id ? (
    <div className="pop" aria-hidden="true" key={id}>
      {[-2, -1, 0, 1, 2].map((i) => (
        <i key={i} style={{ "--i": i }}>
          {i % 2 ? <Sparkles /> : "$"}
        </i>
      ))}
    </div>
  ) : null;
}
