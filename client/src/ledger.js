import { api } from "./cards";

export async function loadLedger(book, groups) {
  const path = "g/" + book.id;
  const ledger = await api(path, undefined, "GET", book.secret);
  if (!ledger.personal) return ledger;
  const memberships = groups
    .filter((x) => !x.personal && x.id !== book.id)
    .map(({ id, secret }) => ({ id, secret }));
  const batches = [];
  for (let i = 0; i < memberships.length; i += 100) {
    batches.push(
      api(
        path + "/personal-shares",
        { memberships: memberships.slice(i, i + 100) },
        "POST",
        book.secret,
      ),
    );
  }
  const shares = (await Promise.all(batches)).flat();
  return {
    ...ledger,
    shareVersion: JSON.stringify(shares),
    expenses: [...ledger.expenses, ...shares].sort((a, b) =>
      b.created.localeCompare(a.created),
    ),
  };
}
