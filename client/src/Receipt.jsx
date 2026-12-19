import React, { useEffect, useState } from "react";
import { ScanLine } from "lucide-react";

async function prepare(file) {
  if (file.size > 20 * 1024 * 1024) throw Error("圖片上限 20 MB");
  const image = new Image();
  const url = URL.createObjectURL(file);
  try {
    image.src = url;
    await image.decode();
    const canvas = document.createElement("canvas");
    const scale = Math.min(1, 2400 / Math.max(image.width, image.height));
    canvas.width = Math.max(1, Math.round(image.width * scale));
    canvas.height = Math.max(1, Math.round(image.height * scale));
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    const photo = await new Promise((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", 0.88),
    );
    if (!photo) throw Error();
    return photo;
  } catch {
    throw Error("無法讀取照片，請改選 JPG、PNG 或 WebP。");
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function Preview({ file, request, id }) {
  const [src, set] = useState("");
  useEffect(() => {
    let active = true,
      url;
    set("");
    async function load() {
      const blob = file || (await request("expenses/" + id + "/receipt"));
      if (active) {
        url = URL.createObjectURL(blob);
        set(url);
      }
    }
    load().catch(() => {
      if (active) set("error");
    });
    return () => {
      active = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [file, id]);
  if (!src || src === "error")
    return <small>{src ? "收據載入失敗，請重試" : "正在載入照片…"}</small>;
  return (
    <a href={src} target="_blank" rel="noopener noreferrer">
      <img
        className="w-full max-h-64 rounded-xl object-contain"
        src={src}
        alt="收據照片"
      />
      <small className="text-center">點照片放大</small>
    </a>
  );
}

export function Attachment({ g, request, run, data, patch }) {
  const [note, show] = useState("");
  const attached = data.photo || (data.receipt && !data.removePhoto);
  return (
    <>
      <label className="btn mint">
        <ScanLine />
        {attached ? "更換收據照片" : "拍照或上傳收據"}
        <input
          hidden
          type="file"
          accept="image/*"
          onChange={(e) => {
            const f = e.target.files[0];
            e.target.value = "";
            if (!f) return;
            run(async () => {
              const photo = await prepare(f);
              patch({ photo, removePhoto: false });
              show("");
            });
          }}
        />
      </label>
      <small>
        上限 20 MB。儲存帳目時會一併上傳壓縮照片。
        {!g.personal && "群組成員都能查看。"}
      </small>
      {attached && (
        <>
          <Preview file={data.photo} request={request} id={data.id} />
          <div className="flex gap-2 flex-wrap">
            <button
              type="button"
              className="btn red"
              onClick={() => {
                patch({ photo: null, removePhoto: true });
                show("");
              }}
            >
              移除照片
            </button>
            {g.receiptAI && data.photo && (
              <button
                type="button"
                className="btn mint"
                onClick={() =>
                  run(async () => {
                    const form = new FormData();
                    form.append("receipt", data.photo, "receipt.jpg");
                    const r = await request("ai", form);
                    if (r.error || r.mock) {
                      show(r.error || "無法辨識，請手動填寫。");
                      return;
                    }
                    patch({
                      name: [r.store, ...r.items.map((i) => i.name)]
                        .filter(Boolean)
                        .join(" · ")
                        .slice(0, 60),
                      total: r.total,
                      quantity: 1,
                    });
                    show("已帶入辨識結果，請核對名稱與金額。");
                  })
                }
              >
                AI 辨識並填入
              </button>
            )}
          </div>
          <small>
            {note ||
              (!g.receiptAI
                ? "請手動填寫名稱及金額。"
                : data.photo
                  ? "點選辨識才會將照片傳至 OpenAI。"
                  : "")}
          </small>
        </>
      )}
    </>
  );
}
