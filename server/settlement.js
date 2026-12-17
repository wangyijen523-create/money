export function split({ payer, total, mode, weights }, ids) {
  const entries = Object.entries(weights || {});
  if (
    !ids.includes(payer) ||
    !Number.isInteger(total) ||
    total < 1 ||
    total > 1e8 ||
    !["平均", "金額", "份數"].includes(mode) ||
    !entries.length ||
    entries.some(
      ([id, w]) =>
        !ids.includes(id) ||
        !Number.isInteger(w) ||
        w < 1 ||
        w > (mode === "金額" ? total : 10000),
    )
  )
    throw Error("請檢查分攤者、金額與份數");
  const sum = entries.reduce((s, [, w]) => s + w, 0);
  if (mode === "金額" && sum !== total) throw Error("指定金額合計須等於總額");
  const shares = entries.map(([memberId, w]) => ({
    memberId,
    weight: mode === "平均" ? 1 : w,
    amount:
      mode === "金額"
        ? w
        : mode === "平均"
          ? Math.floor(total / entries.length)
          : Math.floor((total * w) / sum),
  }));
  const rest = total - shares.reduce((s, x) => s + x.amount, 0);
  const self = shares.find((x) => x.memberId === payer);
  if (self) self.amount += rest;
  else if (rest) shares.push({ memberId: payer, weight: 0, amount: rest });
  return shares;
}
export function settle({ members, expenses, payments }) {
  const net = Object.fromEntries(members.map((m) => [m.id, 0]));
  for (const e of expenses) {
    net[e.payer] += e.total;
    for (const s of e.shares) net[s.memberId] -= s.amount;
  }
  for (const p of payments) {
    net[p.from] += p.amount;
    net[p.to] -= p.amount;
  }
  const ids = Object.keys(net)
    .filter((i) => net[i])
    .sort();
  if (ids.length > 16) throw Error("群組最多 16 人");
  // Maximize zero-sum prefixes over permutations. Each independent
  // zero-sum component of k members requires at least k-1 edges.
  const n = 1 << ids.length,
    best = new Uint8Array(n),
    last = new Uint8Array(n);
  for (let mask = 1; mask < n; mask++) {
    let sum = 0;
    for (let bits = mask; bits; bits &= bits - 1) {
      const bit = bits & -bits,
        i = 31 - Math.clz32(bit);
      sum += net[ids[i]];
      if (best[mask ^ bit] >= best[mask]) {
        best[mask] = best[mask ^ bit];
        last[mask] = i;
      }
    }
    if (!sum) best[mask]++;
  }
  const transfers = [],
    plus = [],
    minus = [],
    left = { ...net };
  for (let mask = n - 1; mask;) {
    const i = last[mask],
      id = ids[i];
    mask ^= 1 << i;
    (net[id] > 0 ? plus : minus).push(id);
    while (plus.length && minus.length) {
      const from = minus.at(-1),
        to = plus.at(-1),
        amount = Math.min(-left[from], left[to]);
      transfers.push({ from, to, amount });
      if (!(left[from] += amount)) minus.pop();
      if (!(left[to] -= amount)) plus.pop();
    }
  }
  return {
    net,
    transfers,
    outstanding: transfers.reduce((s, t) => s + t.amount, 0),
  };
}
