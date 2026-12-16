// 通話のシード値：ダイヤルの番号・ノブ4つ・スライドバー4本・カードの種類から、14桁の10進数を決める（画面から切り離したロジック）。
// 同じ入力なら必ず同じ値。1か所でも変われば、ほぼ別の値になる。

export const SEED_DIGITS = 14;
const MOD = 10n ** BigInt(SEED_DIGITS);
const FNV_OFFSET = 0xcbf29ce484222325n, FNV_PRIME = 0x100000001b3n, MASK = (1n << 64n) - 1n;

// 入力を1本の文字列にそろえる。番号は全部（バグ表示の分も含む）、ノブ・スライドバーは止まる先の段
// card はカードの種類（'danchi' など）。カードが無ければ null で、そのときは前と同じ文字列（同じ値）になる
export function seedKey({ number, knobLevels, sliderLevels, card = null }) {
  return `${number}|${knobLevels.join(',')}|${sliderLevels.join(',')}${card ? `|${card}` : ''}`;
}

// FNV-1a 64bit で混ぜ、最後に splitmix64 の仕上げでよくかき混ぜてから 10^14 で割った余り
// 初期状態（カードなし・番号なし・ノブもスライドバーも全部 0）だけは、混ぜずに 00000000000000（管は 000-0000 / 000-0000）
export function isInitial({ number, knobLevels, sliderLevels, card = null }) {
  return !card && number === '' && knobLevels.every((v) => v === 0) && sliderLevels.every((v) => v === 0);
}
export function callSeed(input) {
  if (isInitial(input)) return '0'.repeat(SEED_DIGITS);
  const s = seedKey(input);
  let h = FNV_OFFSET;
  for (let i = 0; i < s.length; i++) { h ^= BigInt(s.charCodeAt(i)); h = (h * FNV_PRIME) & MASK; }
  h ^= h >> 30n; h = (h * 0xbf58476d1ce4e5b9n) & MASK;
  h ^= h >> 27n; h = (h * 0x94d049bb133111ebn) & MASK;
  h ^= h >> 31n;
  return (h % MOD).toString().padStart(SEED_DIGITS, '0');
}
