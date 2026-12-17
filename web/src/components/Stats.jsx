// くわしい集計のページ(#/stats)。履歴を集計してグラフにする
// 発表の資料や「展示中に◯杯作られました」の数字に使えます
import { useEffect, useState } from "react";
import { D } from "@shared/recipe.js";
import { dbAll, STORE_MODE } from "../lib/store.js";
import { SkyIcon } from "./icons.jsx";
import "../styles/stats.css";

const DAYS = 14;   // 日ごとのグラフに出す日数
const dayKey = d => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
const WHERE = { api: "サーバー(PostgreSQL)", supabase: "Supabase", local: "この端末のブラウザ" };

// 多い順に並べた [値, 件数] の配列
function tally(list, keyFn) {
  const m = new Map();
  for (const x of list) { const k = keyFn(x); if (k != null) m.set(k, (m.get(k) || 0) + 1); }
  return [...m].sort((a, b) => b[1] - a[1]);
}

// 縦の棒グラフ。data = [{ label, value, tip }]。every … 下の目盛りを何本おきに出すか
function Columns({ data, every = 1, unit = "杯", label }) {
  const max = Math.max(1, ...data.map(d => d.value));
  return (
    <div className="st-cols" role="img" aria-label={label}>
      {data.map((d, i) => (
        <div className="st-col" key={i} title={d.tip || `${d.label}:${d.value}${unit}`}>
          <span className="st-col-val">{d.value || ""}</span>
          <div className="st-col-bar"><i style={{ height: `${d.value / max * 100}%` }} /></div>
          <span className="st-col-lbl">{i % every === 0 ? d.label : ""}</span>
        </div>
      ))}
    </div>
  );
}

// 横の棒グラフ。data = [[名前, 数]]。total があれば割合も出す
function Bars({ data, total, unit = "杯", wide = false }) {
  const max = Math.max(1, ...data.map(d => d[1]));
  return (
    <ul className={"st-bars" + (wide ? " st-wide-name" : "")}>
      {data.map(([name, n]) => (
        <li key={name} className={n ? undefined : "st-zero"} title={`${name}:${n}${unit}`}>
          <span className="st-name">{name}</span>
          <div className="st-bar"><i style={{ width: `${n / max * 100}%` }} /></div>
          <b>{`${n}${unit}`}{total ? <small>{` ${Math.round(n / total * 100)}%`}</small> : null}</b>
        </li>
      ))}
    </ul>
  );
}

export function Stats() {
  const [all, setAll] = useState(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    dbAll().then(setAll, () => setError(true));
  }, []);

  const back = <a className="st-back" href="#/">← 自販機にもどる</a>;
  if (error) return <section className="stats">{back}<p className="hi-empty">履歴を読み込めませんでした。</p></section>;
  if (!all) return <section className="stats">{back}<p className="hi-empty">読み込んでいます…</p></section>;
  if (!all.length) return <section className="stats">{back}<h2>くわしい集計</h2><p className="hi-empty">まだ記録がありません。調合するとここに集まります。</p></section>;

  // --- 数字 ---
  const now = new Date();
  const days = tally(all, e => dayKey(new Date(e.at)));
  const today = days.find(([k]) => k === dayKey(now))?.[1] || 0;
  const names = tally(all, e => e.recipe.name);
  const top = names[0];

  // 日ごと(きょうまでの14日。0杯の日も出す)
  const perDay = new Map(days);
  const daily = Array.from({ length: DAYS }, (_, i) => {
    const d = new Date(now); d.setDate(now.getDate() - (DAYS - 1 - i));
    const v = perDay.get(dayKey(d)) || 0;
    return { label: `${d.getMonth() + 1}/${d.getDate()}`, value: v };
  });
  // 時間帯ごと
  const perHour = new Map(tally(all, e => new Date(e.at).getHours()));
  const hourly = Array.from({ length: 24 }, (_, h) => ({ label: `${h}`, value: perHour.get(h) || 0, tip: `${h}時台:${perHour.get(h) || 0}杯` }));

  const peak = hourly.reduce((a, b) => b.value > a.value ? b : a);   // いちばん多い時間帯

  // 実際の天気ごとの好み(上位3つ)
  const skies = tally(all, e => e.weather && Object.hasOwn(D.w.o, e.weather.sky) ? e.weather.sky : null);

  return (
    <section className="stats" aria-labelledby="st-title">
      {back}
      <div className="hi-head"><h2 id="st-title">くわしい集計</h2><span className="hi-count">{`保存先: ${WHERE[STORE_MODE]}`}</span></div>

      <div className="st-kpis">
        <div className="st-kpi"><span>これまでの杯数</span><b>{all.length}<small>杯</small></b></div>
        <div className="st-kpi"><span>きょうの杯数</span><b>{today}<small>杯</small></b></div>
        <div className="st-kpi"><span>記録した日数</span><b>{days.length}<small>日</small></b></div>
        <div className="st-kpi"><span>いちばん多い時間帯</span><b>{peak.label}<small>時台</small></b></div>
        <div className="st-kpi st-wide"><span>いちばん人気</span><b className="st-top">{top[0]}</b><em>{`${top[1]}杯`}</em></div>
      </div>

      <div className="st-grid">
        <div className="in-box st-full">
          <h3>{`日ごとの杯数(この${DAYS}日)`}</h3>
          <Columns data={daily} label={`日ごとの杯数。${daily.map(d => `${d.label} ${d.value}杯`).join("、")}`} />
        </div>
        <div className="in-box st-full">
          <h3>時間帯ごとの杯数</h3>
          <Columns data={hourly} every={3} label={`時間帯ごとの杯数。${hourly.filter(d => d.value).map(d => `${d.label}時台 ${d.value}杯`).join("、")}`} />
        </div>

        {Object.entries(D).map(([k, g]) => {
          const counts = new Map(tally(all, e => e.recipe.sel[k]));
          const n = [...counts.values()].reduce((a, b) => a + b, 0);
          const data = Object.keys(g.o).map(v => [v, counts.get(v) || 0]).sort((a, b) => b[1] - a[1]);
          return (
            <div className="in-box" key={k}>
              <h3>{g.label}</h3>
              {n ? <Bars data={data} total={n} /> : <p className="in-sub">まだ記録がありません(前の版の履歴にはない項目です)</p>}
            </div>
          );
        })}

        <div className="in-box">
          <h3>実際の天気と、人気の好み</h3>
          <ul className="st-sky">
            {skies.length === 0 && <li className="in-sub">まだ天気の記録がありません</li>}
            {skies.map(([sky, n]) => {
              const tastes = tally(all.filter(e => e.weather && e.weather.sky === sky), e => e.recipe.sel.h).slice(0, 3);
              return (
                <li key={sky}>
                  <SkyIcon sky={sky} /><span className="st-skyname">{`${sky}(${n}杯)`}</span>
                  <span className="st-tastes">{tastes.map(([h, c]) => `${h} ${c}`).join(" / ")}</span>
                </li>
              );
            })}
          </ul>
        </div>

        <div className="in-box">
          <h3>人気の飲み物 TOP10</h3>
          <Bars data={names.slice(0, 10)} wide />
        </div>
      </div>
    </section>
  );
}
