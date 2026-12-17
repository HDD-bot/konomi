// 待機画面。しばらく触られないと出てきて、展示会場で人を呼び込む。
// 画面のどこかを触る(またはキーを押す)と、自販機の画面にもどる
import { useEffect, useRef, useState } from "react";
import { dbAll } from "../lib/store.js";
import { SAMPLE_BOTTLES } from "./Hero.jsx";
import "../styles/attract.css";

export function Attract({ onClose }) {
  const [info, setInfo] = useState(null);   // { total, top }
  const btn = useRef(null);

  useEffect(() => {
    btn.current.focus();
    // これまでの杯数と、いちばん人気の一本
    dbAll().then(all => {
      const m = new Map();
      for (const e of all) m.set(e.recipe.name, (m.get(e.recipe.name) || 0) + 1);
      const top = [...m].sort((a, b) => b[1] - a[1])[0];
      setInfo({ total: all.length, top: top && top[0] });
    }, () => {});
    const onKey = () => onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="attract" role="dialog" aria-modal="true" aria-label="コノミ 待機画面" onClick={onClose}>
      <div className="at-inner">
        <div className="at-bottles" aria-hidden="true">
          {SAMPLE_BOTTLES.map((B, i) => <B key={i} />)}
        </div>
        <h1 className="at-logo">コノミ</h1>
        <div className="en">KONOMI</div>
        <p className="at-tag">空とからだと気分を読み取って、<br />いまのあなたのための一本を調合します。</p>
        <button type="button" className="at-start" ref={btn}>タッチしてはじめる</button>
        {info && info.total > 0 && (
          <p className="at-info">
            {`これまでに ${info.total} 杯を調合しました`}
            {info.top && <><br />{`いちばん人気は「${info.top}」`}</>}
          </p>
        )}
      </div>
    </div>
  );
}
