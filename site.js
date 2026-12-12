/* 案件の動き（土台の部品＋案件だけの動き）。ページ送りには触らない（swipe.js が担当。AGENTS.md 4）
 * 案件だけの動きは、この下に 2. 3. … と番号を足して書く。土台の部品（1.）は消さない・書き換えない
 */

/* 1. 数字のカウントアップ（土台の部品。v5 11/12。責任者決定「数字は基本カウントアップ」・sp-34。AGENTS.md 2.8）
 *    class="cu" を付けた要素の中の数字を、画面に見えたときに 0 から数え上げ、終わったら元の文字に戻す。
 *    HTML の文字はシートのまま（文言照合に影響しない）。画面から外れたら元の文字に戻し、また見えたら数え直す
 *    数えるもの：整数（「13,000」はカンマを付けたまま数える。「30万円」の 30 も数える）。範囲（13,000円～20,000円）は両端を同時に数える
 *    数えないもの（そのまま残す）：小数（1.5）・0 で始まる数字（05）・全角の数字
 *    style="--cd:1" で始まりを 0.65 秒ずつずらせる
 *    動きを減らす設定（prefers-reduced-motion）では数えない。自動操作のブラウザ（検査の道具。navigator.webdriver）でも数えない
 *    （検査が数えている途中の短い文字で測らないように。検査は最後の文字で測る）
 */
(() => {
  const els = document.querySelectorAll('.cu');
  if (!els.length || !('IntersectionObserver' in window)) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || navigator.webdriver) return;
  const DUR = 1100, START = 300, STEP = 650;
  const NUM = /\d+(?:,\d{3})*(?:\.\d+)?/g;
  const fmt = (src, k) => src.replace(NUM, (m) => {
    if (m.includes('.') || /^0\d/.test(m)) return m;
    const v = Math.round(Number(m.replace(/,/g, '')) * k);
    return m.includes(',') ? v.toLocaleString('en-US') : String(v);
  });
  const texts = (el) => {
    const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); const out = [];
    while (w.nextNode()) if (/\d/.test(w.currentNode.data)) out.push({ n: w.currentNode, orig: w.currentNode.data });
    return out;
  };
  const stop = (el) => {
    clearTimeout(el._cuT); cancelAnimationFrame(el._cuR);
    (el._cuN || []).forEach((x) => { x.n.data = x.orig; });
  };
  const run = (el) => {
    stop(el);
    const nodes = el._cuN || (el._cuN = texts(el));
    nodes.forEach((x) => { x.n.data = fmt(x.orig, 0); });
    const delay = START + STEP * (parseFloat(getComputedStyle(el).getPropertyValue('--cd')) || 0);
    el._cuT = setTimeout(() => {
      const t0 = performance.now();
      const tick = (t) => {
        const p = Math.min(1, Math.max(0, (t - t0) / DUR)), k = 1 - Math.pow(1 - p, 3);
        nodes.forEach((x) => { x.n.data = p < 1 ? fmt(x.orig, k) : x.orig; });
        if (p < 1) el._cuR = requestAnimationFrame(tick);
      };
      el._cuR = requestAnimationFrame(tick);
    }, delay);
  };
  const io = new IntersectionObserver((entries) => entries.forEach((en) => {
    const el = en.target;
    if (en.isIntersecting && !el._cuOn) { el._cuOn = true; run(el); }
    else if (!en.isIntersecting && el._cuOn) { el._cuOn = false; stop(el); }
  }), { threshold: 0.6 });
  els.forEach((el) => io.observe(el));
})();

/* 2. 動きのプリセット（class="pf-…"）を、そのページに入ったときに動かす（.is-on）。ページを離れたら戻す（戻ってきたらもう一度） */
(() => {
  const pages = [...document.querySelectorAll('.page')];
  const sync = (page) => pages.forEach((p) => p.querySelectorAll('[class*="pf-"]').forEach((el) => el.classList.toggle('is-on', p === page)));
  document.addEventListener('pagechange', (e) => sync(e.detail.page));
  const first = pages.find((p) => p.classList.contains('is-active')) || pages[0];
  if (first) sync(first);
})();

/* 3. p3 のカード（横スクロール）：進み具合の線とトラックを、横の位置に合わせて動かす（遊び） */
(() => {
  document.querySelectorAll('.cards').forEach((cards) => {
    const bar = cards.parentElement.querySelector('.cards-bar');
    if (!bar) return;
    const upd = () => {
      const max = cards.scrollWidth - cards.clientWidth;
      bar.style.setProperty('--prog', String(max > 0 ? Math.min(1, Math.max(0, cards.scrollLeft / max)) : 0));
    };
    cards.addEventListener('scroll', upd, { passive: true });
    upd();
  });
})();

/* 4. p4 の写真の輪（3D）：8枚を 45° ずつ並べ（--i）、p4 にいる間だけ回す（遊び。12/12 りょうさん決定「3D の写真の輪は site.js で」） */
(() => {
  document.querySelectorAll('.ring').forEach((ring) => {
    ring.querySelectorAll('.ring__ph').forEach((ph, i) => ph.style.setProperty('--i', String(i)));
    const page = ring.closest('.page');
    if (!page || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const set = (p) => ring.classList.toggle('is-spin', p === page);
    document.addEventListener('pagechange', (e) => set(e.detail.page));
    set(document.querySelector('.page.is-active'));
  });
})();
