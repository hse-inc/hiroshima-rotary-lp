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

/* 3. p3 のカード：自動では動かさず、指のスワイプ・トラックパッドの横の操作で動かす（v2 ②。寺嶋さん 12/13）。
 *    横の動きはブラウザの横スクロール（.cards の overflow-x と scroll-snap）。下のバーとトラックは横の位置に合わせて進み、いちばん近いカードが光る
 *    p3 に入るとき・離れるときに 01 の位置へ戻す（最初は必ず 01 が見えている）。縦のページ送りには触らない（scroll は読むだけ） */
(() => {
  document.querySelectorAll('.cards').forEach((cards) => {
    const wrap = cards.closest('.cards-wrap');
    const bar = wrap && wrap.querySelector('.cards-bar');
    const items = [...cards.querySelectorAll('[data-card]')];
    const page = cards.closest('.page');
    if (!bar || !items.length || !page) return;
    const prev = wrap.querySelector('.cards-nav--prev');
    const next = wrap.querySelector('.cards-nav--next');
    let lit = 0;
    let raf = 0;
    const update = () => {
      raf = 0;
      const max = cards.scrollWidth - cards.clientWidth;
      const p = max > 0 ? Math.min(1, Math.max(0, cards.scrollLeft / max)) : 0;
      bar.style.setProperty('--prog', p.toFixed(4));
      lit = Math.round(p * (items.length - 1));
      items.forEach((el, k) => el.classList.toggle('is-lit', k === lit));
      if (prev) prev.hidden = lit === 0;
      if (next) next.hidden = lit === items.length - 1;
    };
    /* v4 ⑤：矢印ボタンで1枚ずつ動かす */
    const go = (d) => {
      const el = items[Math.min(items.length - 1, Math.max(0, lit + d))];
      cards.scrollTo({ left: el.offsetLeft - items[0].offsetLeft, behavior: 'smooth' });
    };
    if (prev) prev.addEventListener('click', () => go(-1));
    if (next) next.addEventListener('click', () => go(1));
    const reset = () => { cards.scrollLeft = 0; update(); };
    cards.addEventListener('scroll', () => { if (!raf) raf = requestAnimationFrame(update); }, { passive: true });
    window.addEventListener('resize', update);
    document.addEventListener('pagechange', reset);
    reset();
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

/* 5. 英字のラベルを1字ずつ点滅させて出す（修正2 #1。参考の PRODUCTS の出方）。飾りの英字（page__label・aria-hidden）だけを1字ずつの span（.ch・--ci）に分ける。
 *    空白は文字のまま残す（折り返し・字間を変えない）。日本語の文言には使わない（文言照合・改行の検査に触れない） */
(() => {
  const split = (root) => {
    let k = 0;
    const walk = (node) => [...node.childNodes].forEach((n) => {
      if (n.nodeType === 1) { walk(n); return; }
      if (n.nodeType !== 3 || !n.data.trim()) return;
      const box = document.createElement('span');
      [...n.data].forEach((c) => {
        if (/\s/.test(c)) { box.appendChild(document.createTextNode(c)); return; }
        const s = document.createElement('span'); s.className = 'ch'; s.style.setProperty('--ci', String(k++)); s.textContent = c; box.appendChild(s);
      });
      n.replaceWith(box);
    });
    walk(root);
  };
  document.querySelectorAll('.lbl.rv, .en-big.rv, .next-cue__en').forEach(split);
})();

/* 6. 募集要項のタブ（修正2 #7）：01 未経験OK／02 経験者歓迎。2職種の文言は DOM に残し、hidden で表示だけ切り替える（キー操作は横取りしない＝ページ送りに触らない） */
(() => {
  const list = document.querySelector('.req-tabs');
  if (!list) return;
  const tabs = [...list.querySelectorAll('[role="tab"]')];
  const pick = (t) => {
    tabs.forEach((x) => {
      const on = x === t;
      x.setAttribute('aria-selected', String(on)); 
      const panel = document.getElementById(x.getAttribute('aria-controls'));
      if (panel) panel.hidden = !on;
    });
  };
  tabs.forEach((t) => t.addEventListener('click', () => pick(t)));
})();
