// できあがった一本の下に出すボタン:「画像で保存」
// できあがり(自販機)と、これまでの一本(履歴)の両方で使います
import { useState } from "react";
import "../styles/actions.css";

// entry = { id, at, weather, recipe }
export function DrinkActions({ entry }) {
  const [saving, setSaving] = useState(false);
  const save = async () => {
    setSaving(true);
    try {
      const { saveCard } = await import("../lib/card.js"); // 画像を作る部品は、押したときに読み込む
      await saveCard(entry);
    } finally { setSaving(false); }
  };
  return (
    <div className="dk-actions">
      <button type="button" className="ghost dk-save" disabled={saving} onClick={save}>
        {saving ? "画像を作っています…" : "画像で保存"}
      </button>
    </div>
  );
}
