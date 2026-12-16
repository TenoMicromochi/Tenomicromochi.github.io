// ニキシー管の表示数字の更新。mode: 'seed' | 'off' | 'random' | 'test'
// seed：setSeed で渡した数字の文字列を、管の並び順（上段 3+4、下段 3+4）にそのまま出す
export class NixieDriver {
  constructor(count, rng = Math.random) {
    this.digits = new Array(count).fill(0);
    this.mode = 'seed';
    this.seed = null;
    this.intervalMs = 500;
    this.rng = rng;
    this.nextAt = 0;
    this.testDigit = 0;
  }

  setInterval(sec) { this.intervalMs = Math.round(sec * 1000); }

  setMode(mode, now) {
    this.mode = mode;
    this.testDigit = 0;
    this.nextAt = now;
    this.update(now);
  }

  // シードを覚える。seed モードなら管にすぐ出す。変化があれば true
  setSeed(str) {
    this.seed = str;
    return this.mode === 'seed' ? this.showSeed() : false;
  }
  showSeed() {
    if (this.seed === null) return false;
    const next = this.digits.map((d, i) => { const c = this.seed.charCodeAt(i) - 48; return c >= 0 && c <= 9 ? c : 0; });
    if (next.every((d, i) => d === this.digits[i])) return false;
    this.digits = next;
    return true;
  }

  // 変化があれば true。
  update(now) {
    if (this.mode === 'seed') return this.showSeed();
    if (this.mode === 'off' || now < this.nextAt) return false;
    if (this.mode === 'random') {
      this.digits = this.digits.map(() => Math.floor(this.rng() * 10));
    } else {
      this.digits = this.digits.map(() => this.testDigit);
      this.testDigit = (this.testDigit + 1) % 10;
    }
    this.nextAt = now + this.intervalMs;
    return true;
  }
}
