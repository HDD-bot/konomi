// できあがった一本を「カード」の画像(PNG)にして保存する。
// 画像はこの端末の中で作るので、どこにも送信しません。
// スマホでは共有メニュー(「画像を保存」など)を開き、パソコンではファイルとしてダウンロードします。
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { D } from "@shared/recipe.js";
import { DrinkBottle } from "../components/Bottle.jsx";
import { ICON, ICON_COLOR } from "../components/icons.jsx";
import { fmtDate } from "./utils.js";

const W = 1080, H = 1350;   // 縦長(4:5)。SNS にそのまま載せやすい大きさ
const FONT = `"Zen Maru Gothic","Hiragino Maru Gothic ProN","Yu Gothic",sans-serif`;
const C = { navy: "#1a2040", navy2: "#0f1429", gold: "#f6c98a", cyan: "#7fd6e6", pink: "#f58fb8", text: "#f4f5fb" };

// 瓶の絵(SVG)を、画像として読める1枚の SVG にする(共通の定義や氷の色も中に入れる)
const SVG_DEFS = `<defs>
<clipPath id="cp"><path d="M40 40h40v22c0 14 26 22 26 52v158a22 22 0 0 1-22 22H36a22 22 0 0 1-22-22V114c0-30 26-38 26-52z"/></clipPath>
<linearGradient id="mt" x1="0" x2="1"><stop offset="0" stop-color="#7d838c"/><stop offset=".35" stop-color="#e3e6ea"/><stop offset=".7" stop-color="#9aa0a8"/><stop offset="1" stop-color="#5f656d"/></linearGradient>
</defs><style>.ice{fill:rgba(235,250,255,.38);stroke:rgba(255,255,255,.75);stroke-width:1.2}</style>`;

function svgImage(svg) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
  });
}
function bottleImage(recipe) {
  // 大きさ(量)は、カードでは瓶の高さで表す。ここでは元の大きさの絵を作る
  const markup = renderToStaticMarkup(createElement(DrinkBottle, { recipe: { ...recipe, look: { ...recipe.look, size: 1 } }, id: "card" }));
  const svg = markup
    .replace(/^<svg /, `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="1200" `)
    .replace(/(<svg[^>]*>)/, `$1${SVG_DEFS}`);
  return svgImage(svg);
}
const iconImage = k => svgImage(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="48" height="48">${ICON[k]}</svg>`);

// 文字を幅に合わせて折り返す(日本語なので1文字ずつ測る)。maxLines を超えたら「…」
function wrap(ctx, text, width, maxLines) {
  const lines = [];
  let line = "";
  for (const ch of text) {
    if (ctx.measureText(line + ch).width > width && line) { lines.push(line); line = ch; }
    else line += ch;
  }
  if (line) lines.push(line);
  if (lines.length > maxLines) {
    lines.length = maxLines;
    let last = lines[maxLines - 1];
    while (last && ctx.measureText(last + "…").width > width) last = last.slice(0, -1);
    lines[maxLines - 1] = last + "…";
  }
  return lines;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function blob(ctx, x, y, r, stops) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  stops.forEach(([o, c]) => g.addColorStop(o, c));
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
}

// entry = { id, at, weather, recipe }。PNG の Blob を返す
export async function makeCardPng(entry) {
  const r = entry.recipe;
  try { await Promise.race([document.fonts.load(`900 40px ${FONT}`), new Promise(res => setTimeout(res, 1500))]); } catch (e) { /* なくても描ける */ }
  const [bottle, ...icons] = await Promise.all([bottleImage(r), ...Object.keys(D).map(iconImage)]);

  const cv = document.createElement("canvas");
  cv.width = W; cv.height = H;
  const ctx = cv.getContext("2d");

  // 背景(画面と同じ色づかい)
  const bg = ctx.createRadialGradient(W / 2, H * .2, 0, W / 2, H * .2, H);
  bg.addColorStop(0, "#2a3563"); bg.addColorStop(.45, C.navy); bg.addColorStop(1, C.navy2);
  ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
  blob(ctx, 60, 40, 380, [[0, "rgba(89,201,214,.75)"], [1, "rgba(61,111,176,0)"]]);
  blob(ctx, W - 40, 120, 360, [[0, "rgba(248,161,94,.7)"], [.6, "rgba(242,121,158,.45)"], [1, "rgba(108,91,166,0)"]]);
  blob(ctx, 80, H - 60, 420, [[0, "rgba(242,127,160,.6)"], [1, "rgba(192,90,158,0)"]]);

  // カードの板
  roundRect(ctx, 56, 56, W - 112, H - 112, 44);
  ctx.fillStyle = "rgba(18,24,52,.72)"; ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,.18)"; ctx.lineWidth = 2; ctx.stroke();

  // 上:ロゴと、日時・天気
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = C.text; ctx.font = `900 64px ${FONT}`;
  ctx.fillText("コノミ", 104, 158);
  ctx.font = `700 22px ${FONT}`; ctx.fillStyle = "rgba(244,245,251,.8)";
  ctx.letterSpacing = "10px"; ctx.fillText("KONOMI", 108, 196); ctx.letterSpacing = "0px";
  ctx.textAlign = "right";
  ctx.font = `700 26px ${FONT}`; ctx.fillStyle = C.cyan;
  ctx.fillText(fmtDate(entry.at), W - 104, 140);
  ctx.font = `400 24px ${FONT}`; ctx.fillStyle = "rgba(244,245,251,.8)";
  ctx.fillText(entry.weather ? `${entry.weather.sky} ${entry.weather.tempC}℃` : "", W - 104, 180);
  ctx.textAlign = "left";
  ctx.fillStyle = "rgba(255,255,255,.14)"; ctx.fillRect(104, 230, W - 208, 2);

  // 左:瓶(光らせる)
  const bw = 300, bh = 750, bx = 120, by = 300;
  blob(ctx, bx + bw / 2, by + bh * .55, 330, [[0, "rgba(246,201,138,.28)"], [1, "rgba(246,201,138,0)"]]);
  ctx.save();
  ctx.shadowColor = "rgba(255,255,255,.55)"; ctx.shadowBlur = 28;
  ctx.drawImage(bottle, bx, by, bw, bh);
  ctx.restore();

  // 右:名前・説明・配合・選んだ項目
  const x = 480, w = W - 104 - x;
  let y = 320;
  ctx.fillStyle = C.gold; ctx.font = `900 46px ${FONT}`;
  for (const l of wrap(ctx, r.name, w, 3)) { ctx.fillText(l, x, y); y += 60; }
  y += 6;
  ctx.fillStyle = "rgba(244,245,251,.9)"; ctx.font = `400 24px ${FONT}`;
  for (const l of wrap(ctx, r.text, w, 5)) { ctx.fillText(l, x, y); y += 38; }

  // 配合のバー
  y += 18;
  const colors = [r.mix[0].color, r.colors.mixC, r.colors.mixH];
  ctx.save(); roundRect(ctx, x, y, w, 20, 10); ctx.clip();
  let mx = x;
  r.mix.forEach((m, i) => { const mw = w * m.pct / 100; ctx.fillStyle = colors[i]; ctx.fillRect(mx, y, mw, 20); mx += mw; });
  ctx.restore();
  y += 52;
  ctx.font = `400 20px ${FONT}`; ctx.fillStyle = "rgba(244,245,251,.8)";
  for (const m of r.mix) { ctx.fillText(`${m.label} ${m.pct}%`, x, y); y += 30; }

  // 選んだ項目(アイコン・短い名前・選んだもの)
  y += 22;
  ctx.fillStyle = "rgba(255,255,255,.14)"; ctx.fillRect(x, y - 22, w, 2);
  Object.keys(D).forEach((k, i) => {
    const v = r.sel[k];
    if (!v) return;
    const cy = y + i * 50;
    ctx.fillStyle = ICON_COLOR[k];
    ctx.beginPath(); ctx.arc(x + 18, cy + 12, 18, 0, Math.PI * 2); ctx.fill();
    ctx.drawImage(icons[i], x + 6, cy, 24, 24);
    ctx.font = `400 22px ${FONT}`; ctx.fillStyle = "rgba(244,245,251,.7)";
    ctx.fillText(D[k].short, x + 50, cy + 21);
    ctx.font = `700 24px ${FONT}`; ctx.fillStyle = C.text; ctx.textAlign = "right";
    ctx.fillText(v, x + w, cy + 21);
    ctx.textAlign = "left";
  });

  // 下:通し番号と作品名
  ctx.fillStyle = "rgba(255,255,255,.14)"; ctx.fillRect(104, H - 168, W - 208, 2);
  ctx.font = `700 24px ${FONT}`; ctx.fillStyle = C.gold;
  ctx.fillText(entry.id != null ? `No.${String(entry.id).padStart(6, "0")}` : "No.------", 104, H - 116);
  ctx.textAlign = "right"; ctx.font = `400 22px ${FONT}`; ctx.fillStyle = "rgba(244,245,251,.75)";
  ctx.fillText("西暦2126年の自販機 コノミ KONOMI", W - 104, H - 116);
  ctx.textAlign = "left";

  return new Promise(res => cv.toBlob(res, "image/png"));
}

// 保存する。スマホ(指で操作する端末)は共有メニュー、それ以外はダウンロード
export async function saveCard(entry) {
  const blob = await makeCardPng(entry);
  const d = new Date(entry.at);
  const name = `konomi-${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}-${entry.id ?? "card"}.png`;
  const file = new File([blob], name, { type: "image/png" });
  if (matchMedia("(pointer: coarse)").matches && navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file], title: entry.recipe.name }); return; }
    catch (e) { if (e.name === "AbortError") return; /* 共有できなければダウンロードへ */ }
  }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
