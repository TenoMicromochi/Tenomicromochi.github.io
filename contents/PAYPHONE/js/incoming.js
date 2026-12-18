// 「向こう側」からの着信の、画面から切り離したロジック（Node でも動く）。
// 抽選の式・計画（ノブ・スライドバー・桁）・時間の進み。乱数は引数で渡す。

export const MEAN_MS = 30 * 60 * 1000; // 平均 30 分に 1 回
export const REST_MS = 300;            // 動かしたあと・最後の桁のあとの待ち
export const SLIDER_STEP_MS = 60;      // スライドバーを 1 段動かす間隔
export const GAP_MIN_MS = 100, GAP_MAX_MS = 200; // 桁と桁の間（2026-12-18 Kaname、200〜400 から 2 倍速に）
export const DIGITS_MIN = 10, DIGITS_MAX = 30;
export const RING_MS = 15000;          // 出ないで切れるまで
export const THANKS_MS = 3000;         // 表示窓の thanks
export const DTMF_TONE_MS = 80;          // 自動ダイヤルの DTMF 1 桁の長さ（実機、2026-12-18 Kaname）
export const LOCKED_PHASES = ['dialing', 'connected', 'thanks']; // 受話器も効かない間（効くのは ringing だけ）

// ---------- 抽選 ----------
export const chance = (dtMs) => 1 - Math.exp(-Math.max(0, dtMs) / MEAN_MS);
export const shouldStart = (dtMs, r) => r < chance(dtMs);
// 待ち受けか。f：{ cardMode, hung, receiverMoving, call, callScreen, infoOpen, pickOpen, incoming }
export const canStart = (f) => f.cardMode === 'away' && f.hung && !f.receiverMoving && f.call === 'idle' && !f.callScreen && !f.infoOpen && !f.pickOpen && !f.incoming;

// ---------- 計画 ----------
const int = (lo, hi, r) => lo + Math.min(hi - lo, Math.floor(r() * (hi - lo + 1))); // lo〜hi の整数
// rand は 0 以上 1 未満を返す関数。返す値：{ knobs:[4個 0〜9], sliders:[4個 0〜10], digits:'0〜9 の 10〜30 字', gaps:[桁の数-1 個 100〜200] }
export function planIncoming(rand) {
  const knobs = [0, 1, 2, 3].map(() => int(0, 9, rand));
  const sliders = [0, 1, 2, 3].map(() => int(0, 10, rand));
  const n = int(DIGITS_MIN, DIGITS_MAX, rand);
  let digits = '';
  for (let i = 0; i < n; i++) digits += String(int(0, 9, rand));
  const gaps = [];
  for (let i = 0; i < n - 1; i++) gaps.push(GAP_MIN_MS + Math.min(GAP_MAX_MS - GAP_MIN_MS, Math.floor(rand() * (GAP_MAX_MS - GAP_MIN_MS + 1))));
  return { knobs, sliders, digits, gaps };
}

// ---------- 状態 ----------
// phase：dialing（ノブ・スライドバー・番号が全部同時に動く）→ ringing → connected → thanks（null になれば待ち受け）
export const newIncoming = (plan) => ({ phase: 'dialing', ms: 0, plan, started: false, knobsGo: false, sl: [0, 1, 2, 3].map(() => ({ cur: null, wait: 0 })), di: 0, dwait: 0, rest: null });
export const isLocked = (inc) => !!inc && LOCKED_PHASES.includes(inc.phase); // 受話器も効かない
export const statusText = (inc) => ({ dialing: 'Incoming: dialing', ringing: 'Incoming call', connected: 'Incoming: connected', thanks: 'Incoming: thanks' }[inc.phase]);

// 受話器が上がった。ringing なら connected にして true
export function answer(inc) {
  if (!inc || inc.phase !== 'ringing') return false;
  inc.phase = 'connected'; inc.ms = 0;
  return true;
}

// dtMs 進める。env：{ knobBusy, sliderLevels, callOver }。返すのは出来事の並び：
// {type:'knob', i, level} {type:'slider', i, level} {type:'digit', ch} {type:'ringStart'} {type:'missed'} {type:'thanks'} {type:'thanksEnd'}
export function stepIncoming(inc, dtMs, env) {
  const acts = [];
  let left = dtMs;
  for (let guard = 0; guard < 4000; guard++) {
    const p = inc.plan;
    if (inc.phase === 'dialing') {
      // 3つは同じ時刻から並んで進む。ノブ4つ・スライドバー4本・番号（最初の桁は 0ms）
      const knobsWereGo = inc.knobsGo;
      if (!inc.started) {
        inc.started = true; inc.knobsGo = true;
        p.knobs.forEach((level, i) => acts.push({ type: 'knob', i, level }));
        inc.sl.forEach((x, i) => { x.cur = env.sliderLevels[i]; });
      }
      for (let i = 0; i < 4; i++) {
        const x = inc.sl[i]; let t = left;
        for (let g = 0; g < 100; g++) {
          if (x.wait > t) { x.wait -= t; break; }
          t -= x.wait; x.wait = 0;
          if (x.cur === p.sliders[i]) break;
          x.cur += p.sliders[i] > x.cur ? 1 : -1;
          acts.push({ type: 'slider', i, level: x.cur });
          x.wait = SLIDER_STEP_MS;
        }
      }
      let t = left;
      for (let g = 0; g < 100 && inc.di < p.digits.length; g++) {
        if (inc.dwait > t) { inc.dwait -= t; break; }
        t -= inc.dwait; inc.dwait = 0;
        acts.push({ type: 'digit', ch: p.digits[inc.di] });
        inc.di++;
        inc.dwait = inc.di < p.digits.length ? p.gaps[inc.di - 1] : 0;
      }
      // 全部終わった（ノブは止まり、スライドバーは着き、最後の桁が入った）あと 300ms で ringing
      const done = knobsWereGo && !env.knobBusy && inc.sl.every((x, i) => x.cur === p.sliders[i]) && inc.di >= p.digits.length;
      if (!done) { inc.rest = null; break; }
      if (inc.rest === null) { inc.rest = 0; break; }
      inc.rest += left;
      if (inc.rest < REST_MS) break;
      inc.phase = 'ringing'; inc.ms = inc.rest - REST_MS; inc.rest = null;
      acts.push({ type: 'ringStart' });
      break;
    } else if (inc.phase === 'ringing') {
      inc.ms += left;
      if (inc.ms >= RING_MS) acts.push({ type: 'missed' });
      break;
    } else if (inc.phase === 'connected') {
      if (env.callOver) { inc.phase = 'thanks'; inc.ms = 0; acts.push({ type: 'thanks' }); continue; }
      break;
    } else if (inc.phase === 'thanks') {
      inc.ms += left;
      if (inc.ms >= THANKS_MS) acts.push({ type: 'thanksEnd' });
      break;
    } else break;
  }
  return acts;
}

// 出来事を実際の部品（io）に渡す。io：{ knob(i, level), slider(i, level), digit(ch), ringStart(), ringStop(), clearNumber(), thanks(), end(kind) }
// 切れたとき・thanks が終わったときは番号だけ消す（ノブとスライドバーは残す）
export function applyActs(acts, io) {
  for (const a of acts) {
    if (a.type === 'knob') io.knob(a.i, a.level);
    else if (a.type === 'slider') io.slider(a.i, a.level);
    else if (a.type === 'digit') io.digit(a.ch);
    else if (a.type === 'ringStart') io.ringStart();
    else if (a.type === 'thanks') io.thanks();
    else if (a.type === 'missed') { io.ringStop(); io.clearNumber(); io.end('missed'); }
    else if (a.type === 'thanksEnd') { io.clearNumber(); io.end('thanks'); }
  }
}

// ---------- 着信の間の「触れるけど効かない」手触り ----------
export const SHAKE_MS = 60;
// スライドバーのつまみの揺れ：{dir:-1|1, ms}。dir 向きに 1px ずれて、60ms で戻る
export const newShake = (dir) => ({ dir: dir < 0 ? -1 : 1, ms: 0 });
export const shakeOffset = (sh) => (sh && sh.ms < SHAKE_MS ? sh.dir : 0);
// dtMs 進める。終わったら null
export const stepShake = (sh, dtMs) => { if (!sh) return null; const n = { dir: sh.dir, ms: sh.ms + dtMs }; return n.ms >= SHAKE_MS ? null : n; };
