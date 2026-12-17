// 効果音。音のファイルは使わず、ブラウザの中で音を作ります(Web Audio)。
//   play("tap")     … 選択肢を押したとき
//   play("open")    … キャップが外れる
//   startPour()     … 液体が注がれる音(stopPour() で止める)
//   play("pop")     … キャップが閉まる「ぽん」
//   play("sparkle") … できあがりの「きらーん」
//   play("beep")    … スキャン中の「ピッ」
// 音のオン・オフはこの端末に覚えておきます(ヘッダーのボタン)
const KEY = "konomi-sound";
let ctx = null, master = null, pour = null;
let enabled = true;
try { enabled = localStorage.getItem(KEY) !== "off"; } catch (e) { /* 読めなければオン */ }

export const isSoundOn = () => enabled;
export function setSoundOn(v) {
  enabled = v;
  try { localStorage.setItem(KEY, v ? "on" : "off"); } catch (e) { /* 覚えられなくても動く */ }
  if (!v) stopPour();
}

// 音は、画面を触ったあとでないと鳴らせない(ブラウザの決まり)ので、最初に鳴らすときに用意する
function audio() {
  if (!enabled) return null;
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.5;
    master.connect(ctx.destination);
  }
  if (ctx.state === "suspended") ctx.resume();
  return ctx;
}

// 短い音を1つ鳴らす。type=波の形、f0→f1 に音の高さが変わる
function tone({ type = "sine", f0, f1 = f0, at = 0, dur = .15, vol = .3 }) {
  const c = audio(); if (!c) return;
  const t = c.currentTime + at;
  const o = c.createOscillator(), g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f0, t);
  if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(master);
  o.start(t); o.stop(t + dur + .02);
}

// ざーっという音のもと(ホワイトノイズ)
function noise(c, seconds) {
  const buf = c.createBuffer(1, Math.floor(c.sampleRate * seconds), c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const src = c.createBufferSource();
  src.buffer = buf;
  return src;
}

const SOUNDS = {
  tap: () => tone({ type: "triangle", f0: 1400, f1: 1100, dur: .05, vol: .12 }),
  beep: () => tone({ type: "square", f0: 1760, dur: .07, vol: .05 }),
  open: () => tone({ f0: 260, f1: 620, dur: .12, vol: .25 }),
  pop: () => {
    tone({ f0: 720, f1: 170, dur: .14, vol: .45 });
    tone({ type: "triangle", f0: 2400, f1: 1200, dur: .03, vol: .08 });
  },
  sparkle: () => [1047, 1319, 1568, 2093].forEach((f, i) => tone({ f0: f, at: i * .07, dur: .6, vol: .12 }))
};

export function play(name) {
  if (!enabled) return;
  try { SOUNDS[name]?.(); } catch (e) { /* 音が鳴らなくても、画面はそのまま動く */ }
}

// 液体が注がれる音。ノイズを帯域フィルターに通し、高さを揺らして「とくとく」させる
export function startPour(seconds = 3) {
  const c = audio(); if (!c) return;
  stopPour();
  try {
    const src = noise(c, seconds + .5);
    const bp = c.createBiquadFilter();
    bp.type = "bandpass"; bp.frequency.value = 700; bp.Q.value = 2.5;
    const lfo = c.createOscillator(), lfoGain = c.createGain();
    lfo.frequency.value = 7; lfoGain.gain.value = 260;   // 1秒に7回、高さが揺れる
    lfo.connect(lfoGain).connect(bp.frequency);
    const g = c.createGain(), t = c.currentTime;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(.35, t + .25);
    src.connect(bp).connect(g).connect(master);
    src.start(t); lfo.start(t);
    pour = { src, lfo, g };
  } catch (e) { pour = null; }
}
export function stopPour() {
  if (!pour || !ctx) return;
  const { src, lfo, g } = pour, t = ctx.currentTime;
  g.gain.cancelScheduledValues(t);
  g.gain.setValueAtTime(g.gain.value, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + .35);
  src.stop(t + .4); lfo.stop(t + .4);
  pour = null;
}
