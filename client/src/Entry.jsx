import React, { useState } from "react";
import { ScanLine } from "lucide-react";
export default function Entry({ g, cats, edit, request, save, run }) {
  const [data, set] = useState(
    edit
      ? {
          ...edit,
          weights: Object.fromEntries(
            edit.shares
              .filter((s) => s.weight)
              .map((s) => [s.memberId, s.weight]),
          ),
        }
      : {
          name: "",
          categoryId: "food",
          quantity: 1,
          payer: g.me,
          total: "",
          mode: "平均",
          weights: Object.fromEntries(g.members.map((m) => [m.id, 1])),
        },
  );
  const [receipt, scan] = useState();
  const patch = (v) => set((d) => ({ ...d, ...v }));
  const { categoryId, name, quantity, payer, total, weights, mode, price } =
    data;
  function toggle(id, value) {
    const w = { ...weights };
    if (value === null) delete w[id];
    else w[id] = value;
    patch({ weights: w });
  }
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        save(data);
      }}
    >
      <label className="btn mint">
        <ScanLine />
        拍照或上傳收據
        <input
          hidden
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={(e) => {
            const f = e.target.files[0];
            if (!f) return;
            const form = new FormData();
            form.append("receipt", f);
            run(async () => {
              if (f.size > 20 * 1024 * 1024) throw Error("圖片上限 20 MB");
              const r = await request("ai", form);
              scan(r);
              patch({
                name: (
                  r.store +
                  " · " +
                  r.items.map((i) => i.name).join("、")
                ).slice(0, 60),
                total: r.total,
                quantity: 1,
                price: null,
              });
            });
          }}
        />
      </label>
      <small>上限 20 MB。啟用 AI 時照片會傳至 OpenAI。</small>
      {receipt && (
        <div className="note">
          {receipt.mock ? "模擬範例，非照片內容" : "AI 辨識，請核對"} ·{" "}
          {receipt.store} ${receipt.total}
          <div>
            {receipt.items.map((i, k) => (
              <button
                type="button"
                key={k}
                onClick={() =>
                  patch({
                    name: i.name,
                    total: i.amount,
                    quantity: 1,
                    price: null,
                  })
                }
              >
                {i.name} ${i.amount}　
              </button>
            ))}
          </div>
        </div>
      )}
      <label>
        類別
        <select
          value={categoryId}
          onChange={(e) => patch({ categoryId: e.target.value })}
        >
          {cats.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </label>
      <div className="flex gap-2 flex-wrap">
        {cats
          .find((c) => c.id === categoryId)
          ?.items.map((i) => (
            <button
              type="button"
              key={i.id}
              className="chip"
              onClick={() =>
                patch({
                  name: i.name,
                  price: i.price,
                  total: i.price * quantity,
                })
              }
            >
              {i.name} ${i.price}
            </button>
          ))}
      </div>
      <label>
        物品名稱
        <input
          required
          maxLength={60}
          value={name}
          onChange={(e) => patch({ name: e.target.value })}
        />
      </label>
      <div className="grid grid-cols-2 gap-3">
        <label>
          數量
          <input
            required
            type="number"
            min="1"
            max="10000"
            value={quantity || ""}
            onChange={(e) =>
              patch({
                quantity: +e.target.value,
                total: price ? price * e.target.value : total,
              })
            }
          />
        </label>
        <label>
          總金額 NT$
          <input
            required
            type="number"
            min="1"
            max="100000000"
            value={total || ""}
            onChange={(e) => patch({ total: +e.target.value, price: null })}
          />
        </label>
      </div>
      {g.personal ? (
        <label>
          收支類型
          <select
            value={data.income ? "收入" : "支出"}
            onChange={(e) => patch({ income: e.target.value === "收入" })}
          >
            <option>支出</option>
            <option>收入</option>
          </select>
        </label>
      ) : (
        <>
          <label>
            付款人
            <select
              value={payer}
              onChange={(e) => patch({ payer: e.target.value })}
            >
              {g.members.map((m) => (
                <option value={m.id} key={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          </label>
          <div className="flex gap-2">
            {["平均", "金額", "份數"].map((v) => (
              <button
                type="button"
                className={"btn flex-1 " + (mode === v ? "mint" : "")}
                key={v}
                onClick={() =>
                  patch({
                    mode: v,
                    weights: Object.fromEntries(
                      Object.keys(weights).map((i) => [i, 1]),
                    ),
                  })
                }
              >
                {v === "平均" ? "平均分攤" : "按" + v}
              </button>
            ))}
          </div>
          <small>勾選分攤者，尾數由付款人吸收。</small>
          {g.members.map((m) => (
            <div className="flex justify-between items-center" key={m.id}>
              <label>
                <input
                  type="checkbox"
                  checked={m.id in weights}
                  onChange={(e) => toggle(m.id, e.target.checked ? 1 : null)}
                />{" "}
                {m.name}
              </label>
              {mode !== "平均" && m.id in weights && (
                <label className="w-32">
                  <input
                    required
                    aria-label={m.name + mode}
                    type="number"
                    min="1"
                    value={weights[m.id] || ""}
                    onChange={(e) => toggle(m.id, +e.target.value)}
                  />
                </label>
              )}
            </div>
          ))}
        </>
      )}
      <button className="btn coral">儲存帳目</button>
    </form>
  );
}
