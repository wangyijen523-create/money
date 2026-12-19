export function parseInvite(value) {
  try {
    const url = new URL(value);
    const id = url.searchParams.get("join");
    if (!id || !/^[a-z0-9_-]+$/i.test(id)) return {};
    const code =
      url.searchParams.get("code") ||
      new URLSearchParams(url.hash.slice(1)).get("code") ||
      "";
    return { id, code };
  } catch {
    return {};
  }
}
export function makeInvite(origin, id, code) {
  const url = new URL("/", origin);
  url.searchParams.set("join", id);
  url.searchParams.set("code", code);
  return url.href;
}
