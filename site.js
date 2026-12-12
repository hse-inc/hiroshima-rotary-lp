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

/* 3. p3 のカード：トラックが進むのに合わせて 01→04 が順に光る（自動でループ。p3 にいる間だけ。触ったら 6 秒止まる）（12/12 りょうさんの指示） */
(() => {
  document.querySelectorAll('.cards').forEach((cards) => {
    const wrap = cards.parentElement, bar = wrap.querySelector('.cards-bar');
    const items = [...cards.querySelectorAll('[data-card]')];
    const page = cards.closest('.page');
    if (!bar || !items.length || !page) return;
    let idx = 0, timer = 0, hold = 0;
    const show = (i, scroll) => {
      idx = i;
      items.forEach((el, k) => el.classList.toggle('is-lit', k === i));
      bar.style.setProperty('--prog', String(items.length > 1 ? i / (items.length - 1) : 0));
      const max = Math.max(0, cards.scrollWidth - cards.clientWidth - cards.scrollLeft);
      cards.style.setProperty('--shift', String(scroll ? Math.min(items[i].offsetLeft - items[0].offsetLeft, max) : 0));
    };
    const tick = () => { if (Date.now() > hold) show((idx + 1) % items.length, true); };
    const start = () => { stop(); show(0, true); timer = setTimeout(() => { tick(); timer = setInterval(tick, 1400); }, 500); }; /* 最初の送りは 0.5 秒で（12/12「動き出し遅い」） */
    const stop = () => { clearTimeout(timer); clearInterval(timer); timer = 0; };
    ['pointerdown', 'wheel', 'touchstart'].forEach((ev) => cards.addEventListener(ev, () => { hold = Date.now() + 6000; }, { passive: true }));
    show(0, false);
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    document.addEventListener('pagechange', (e) => (e.detail.page === page ? start() : stop()));
    if (page.classList.contains('is-active')) start();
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
