export async function api(path, body, method, secret) {
  const form = body instanceof FormData;
  const r = await fetch("/api/" + path, {
    method: method || (body ? "POST" : "GET"),
    headers: {
      ...(form ? {} : { "Content-Type": "application/json" }),
      ...(secret ? { Authorization: "Bearer " + secret } : {}),
    },
    body: form ? body : JSON.stringify(body),
  });
  if (r.ok && r.headers.get("Content-Type")?.startsWith("image/"))
    return r.blob();
  const data = await r
    .json()
    .catch(() => ({
      error:
        r.status === 413 ? "照片過大，請選較小的圖片" : "連線失敗，請稍後再試",
    }));
  if (!r.ok)
    throw Object.assign(Error(data.error || "請稍後再試"), {
      status: r.status,
      groupId: path.startsWith("g/") ? path.split("/")[1] : undefined,
    });
  return data;
}
export function card(title, lines) {
  const c = document.createElement("canvas"),
    x = c.getContext("2d");
  const rows = lines.flatMap(
    (s) =>
      Array.from(s)
        .join("")
        .match(/.{1,20}/gu) || [],
  );
  c.width = 1080;
  c.height = 420 + rows.length * 78;
  x.fillStyle = "#99eacb";
  x.fillRect(0, 0, c.width, c.height);
  x.fillStyle = "#fffaf0";
  x.beginPath();
  x.roundRect(44, 44, 992, c.height - 88, 48);
  x.fill();
  x.fillStyle = "#17463b";
  x.font = "bold 50px sans-serif";
  x.fillText(title, 100, 160, 880);
  x.font = "42px sans-serif";
  rows.forEach((s, i) => x.fillText(s, 100, 270 + 78 * i, 880));
  x.fillStyle = "#eb6040";
  x.fillText("債見！  ✦  下次再一起玩", 100, c.height - 100);
  const a = document.createElement("a");
  a.download = "債見.png";
  a.href = c.toDataURL();
  a.click();
}
