export const today = () =>
  new Date(Date.now() + 28800000).toISOString().slice(0, 10);
export function summarize(expenses, month) {
  const monthly = expenses
    .filter((e) => e.bookedOn?.startsWith(month + "-"))
    .sort((a, b) => b.bookedOn.localeCompare(a.bookedOn));
  const days = new Map();
  const totals = [0, 0],
    categories = [new Map(), new Map()];
  for (const e of monthly) {
    const i = Number(e.income);
    totals[i] += e.total;
    const daily = days.get(e.bookedOn) || [0, 0];
    daily[i] += e.total;
    days.set(e.bookedOn, daily);
    const cat = categories[i];
    cat.set(e.categoryId, (cat.get(e.categoryId) || 0) + e.total);
  }
  return { monthly, days, totals, categories };
}
