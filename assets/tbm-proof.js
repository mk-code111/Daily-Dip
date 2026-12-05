/* TBM "sold today" social-proof pill (block "proof" in sections/tbm-pdp-main.liquid).
   Numbers are worked out from the date in India time, seeded per product:
   - same for every shopper on a given day, new each day
   - "this month" grows day by day from the 1st and restarts next month with a new total. */
(() => {
  if (window.TbmProof) return;
  window.TbmProof = true;

  const hash = (str) => { // FNV-1a -> 0..1
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); h ^= h >>> 15;
    return (h >>> 0) / 4294967296;
  };
  const lerp = (a, b, t) => a + (b - a) * t;
  const ist = () => {
    const d = new Date(Date.now() + 330 * 60000);
    return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate() };
  };
  const num = (v, f) => { const n = parseFloat(v); return Number.isFinite(n) ? n : f; };
  const fmt = (n) => n.toLocaleString('en-IN');

  const init = (root) => {
    if (root.dataset.ready) return;
    root.dataset.ready = '1';
    const pid = root.dataset.pid || '0';
    const round = Math.max(1, num(root.dataset.round, 1));
    const plus = root.dataset.plus === 'true';
    const { y, m, d } = ist();
    const ym = `${y}-${m}`;
    const day = `${ym}-${d}`;
    const scale = root.dataset.vary === 'true' ? 0.75 + 0.5 * hash(`${pid}|scale`) : 1;

    const value = (it) => {
      const lo = num(it.dataset.min, 0), hi = Math.max(lo, num(it.dataset.max, lo));
      switch (it.dataset.kind) {
        case 'today': return lerp(lo, hi, hash(`${pid}|${day}|today`)) * scale;
        case 'carts': return lerp(lo, hi, hash(`${pid}|${day}|carts`)) * scale;
        case 'month': {
          let total = num(it.dataset.start, 0) * (0.85 + 0.3 * hash(`${pid}|${ym}|start`));
          for (let i = 1; i <= d; i++) total += lerp(lo, hi, hash(`${pid}|${ym}|${i}|month`));
          return total * scale;
        }
        default: return null;
      }
    };

    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const countOn = root.dataset.count !== 'false';
    const countMs = Math.max(200, num(root.dataset.countMs, 1100));
    const countFrom = Math.min(.95, Math.max(0, num(root.dataset.countFrom, 65) / 100));
    const nums = new Map();
    root.querySelectorAll('.tbm-proof__item').forEach((it) => {
      const v = value(it);
      const el = it.querySelector('[data-n]');
      if (v == null || !el) return;
      const n = Math.max(round, Math.floor(v / round) * round);
      nums.set(it, { el, n });
      draw(el, n, plus);
    });

    // count up from ~65% to the number whenever a message comes into view
    const countUp = (it) => {
      const rec = nums.get(it);
      if (!rec || reduce || !countOn) return;
      const { el, n } = rec;
      const from = Math.floor(n * countFrom);
      const dur = countMs;
      const t0 = performance.now();
      cancelAnimationFrame(rec.raf);
      el.classList.add('is-counting');
      const step = (t) => {
        const p = Math.min(1, (t - t0) / dur);
        const e = 1 - Math.pow(1 - p, 3);
        draw(el, p < 1 ? Math.round(from + (n - from) * e) : n, plus);
        if (p < 1) rec.raf = requestAnimationFrame(step);
        else el.classList.remove('is-counting');
      };
      rec.raf = requestAnimationFrame(step);
    };

    const items = [...root.querySelectorAll('.tbm-proof__item')];
    if (!items.length) { root.hidden = true; return; }
    if (root.dataset.order === 'shuffle') {
      // same order for everyone on a given day
      items.sort((a, b) => hash(`${pid}|${day}|o|${a.dataset.kind}|${a.textContent}`) - hash(`${pid}|${day}|o|${b.dataset.kind}|${b.textContent}`));
      items.forEach((it) => it.parentElement.appendChild(it));
    }
    root.classList.add('is-ready');
    const track = root.querySelector('.tbm-proof__track');
    const rotate = root.classList.contains('tbm-proof--rotate') && items.length > 1;

    let started = false;
    const firstShow = () => {
      if (started) return;
      started = true;
      (rotate ? [items[0]] : items).forEach(countUp);
    };

    if (!rotate) {
      items.forEach((i) => i.classList.add('is-on'));
      if (root.classList.contains('tbm-proof--rotate')) fit(track, items[0]);
      watch(root, firstShow, () => {});
      return;
    }

    let k = 0;
    items[0].classList.add('is-on');
    fit(track, items[0]);
    const ms = Math.max(2, num(root.dataset.interval, 3.5)) * 1000;
    let t = null;
    const tick = () => {
      const cur = items[k];
      k = (k + 1) % items.length;
      cur.classList.remove('is-on'); cur.classList.add('is-out');
      setTimeout(() => cur.classList.remove('is-out'), reduce ? 0 : 450);
      items[k].classList.add('is-on');
      fit(track, items[k]);
      countUp(items[k]);
    };
    const start = () => { firstShow(); if (!t) t = setInterval(tick, ms); };
    const stop = () => { clearInterval(t); t = null; };
    watch(root, start, stop);
    if (root.dataset.hoverPause !== 'false') {
      root.addEventListener('mouseenter', stop);
      root.addEventListener('mouseleave', () => { if (root.dataset.visible === '1') start(); });
    }
    window.addEventListener('resize', () => fit(track, items[k]), { passive: true });
  };

  const draw = (el, n, plus) => { el.innerHTML = `${fmt(n)}${plus ? '<sup>+</sup>' : ''}`; };
  // the pill hugs the active message (fixed widths for the count so it doesn't wobble)
  const fit = (track, item) => {
    if (!track || !item) return;
    const n = item.querySelector('[data-n]');
    if (n) { n.style.minWidth = ''; n.style.minWidth = `${n.getBoundingClientRect().width}px`; }
    track.style.width = `${Math.ceil(item.scrollWidth)}px`;
  };
  const watch = (root, on, off) => {
    if (!('IntersectionObserver' in window)) { root.dataset.visible = '1'; on(); return; }
    new IntersectionObserver((es) => es.forEach((e) => {
      root.dataset.visible = e.isIntersecting ? '1' : '0';
      (e.isIntersecting ? on : off)();
    }), { threshold: 0.4 }).observe(root);
  };

  const run = (scope = document) => scope.querySelectorAll('[data-tbm-proof]').forEach(init);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => run()); else run();
  document.addEventListener('shopify:section:load', (e) => run(e.target));
  document.addEventListener('shopify:block:select', (e) => run(e.target.closest('.shopify-section') || document));
})();
