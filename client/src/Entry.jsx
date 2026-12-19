import { Manage } from "./Budget";
import React, { useState } from "react";
import { Attachment } from "./Receipt";
export default function Entry({
  g,
  cats,
  edit,
  request,
  save,
  run,
  refresh,
  initialIncome,
  initialDate,
}) {
  const [manage, setManage] = useState(false);
  const options = (income) =>
    cats.filter(
      (c) => c.income === income && !g.hiddenCategories.includes(c.id),
    );
  const startIncome = g.personal && initialIncome;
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
          income: startIncome,
          bookedOn: g.personal ? initialDate : null,
          categoryId:
            options(startIncome).find((c) => c.id === "food")?.id ||
            options(startIncome)[0]?.id ||
            "",
          quantity: 1,
          payer: g.me,
          total: "",
          mode: "平均",
          weights: Object.fromEntries(g.members.map((m) => [m.id, 1])),
        },
  );

  const patch = (v) => set((d) => ({ ...d, ...v }));
  const { categoryId, name, quantity, payer, total, weights, mode } = data;
  const income = !!data.income;
  const choices = options(income);
  const legacy =
    edit &&
    edit.income === income &&
    !choices.some((c) => c.id === edit.categoryId)
      ? cats.find((c) => c.id === edit.categoryId)
      : null;
  function update(fields, done) {
    run(async () => {
      const added = await request("categories", {
        ...fields,
        revision: g.revision,
      });
      const fresh = await request();
      refresh(fresh);
      if (added.id) patch({ categoryId: added.id });
      else if (
        categoryId === fields.removeId &&
        categoryId !== edit?.categoryId
      )
        patch({
          categoryId: choices.find((c) => c.id !== categoryId)?.id || "",
        });
      done?.();
    });
  }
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
      {g.personal && (
        <div className="grid grid-cols-2 gap-3">
          <label>
            收支類型
            <select
              value={income ? "收入" : "支出"}
              onChange={(e) => {
                const next = e.target.value === "收入";
                patch({
                  income: next,
                  categoryId:
                    edit?.income === next
                      ? edit.categoryId
                      : options(next)[0]?.id || "",
                });
              }}
            >
              <option>支出</option>
              <option>收入</option>
            </select>
          </label>
          <label>
            記帳日期
            <input
              type="date"
              required
              value={data.bookedOn}
              onChange={(e) => patch({ bookedOn: e.target.value })}
            />
          </label>
        </div>
      )}
      <Attachment {...{ g, request, run, data, patch }} />
      <label>
        {income ? "收入類別" : "支出類別"}
        <select
          required
          value={categoryId}
          onChange={(e) => patch({ categoryId: e.target.value })}
        >
          {!categoryId && <option value="">請新增類別</option>}
          {legacy && (
            <option value={legacy.id}>{legacy.name}（歷史類別）</option>
          )}
          {choices.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </label>
      {g.personal && (
        <>
          <button
            type="button"
            className="chip"
            onClick={() => setManage(!manage)}
          >
            {manage ? "完成管理" : "＋ 新增或刪除類別"}
          </button>
          {manage && (
            <Manage
              key={String(income)}
              cats={choices}
              income={income}
              update={update}
            />
          )}
        </>
      )}
      <label>
        {income ? "收入項目" : "物品名稱"}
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
            onChange={(e) => patch({ total: +e.target.value })}
          />
        </label>
      </div>
      {!g.personal && (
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
                aria-pressed={mode === v}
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
