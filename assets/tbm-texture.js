/* TBM · Site texture helper: plain white / cream sections become see-through
   so they float on the fixed texture (snippets/tbm-site-texture.liquid). */
(() => {
  const html = document.documentElement;
  if (!html.classList.contains('tbm-tex-on')) return;
  const SKIP = ['LINK', 'STYLE', 'SCRIPT', 'TEMPLATE', 'NOSCRIPT'];
  // sections that already draw their own leaf / dot pattern
  const PATTERNED = '.tbm-tr--pattern, .tbm-tst--dots';
  const plain = (el) => {
    const cs = getComputedStyle(el);
    const m = cs.backgroundColor.match(/[\d.]+/g);
    if (!m) return false;
    const [r, g, b, a = 1] = m.map(Number);
    if (a < 0.9) return false;
    return Math.min(r, g, b) >= 236 && Math.max(r, g, b) - Math.min(r, g, b) <= 24; // white / cream / beige
  };
  const root = (s) => [...s.children].find((c) => !SKIP.includes(c.tagName));
  const run = (scope = document) => {
    const blend = html.classList.contains('tbm-tex-blend');
    scope.querySelectorAll('.shopify-section, .shopify-app-block').forEach((s) => {
      const targets = [s, root(s)].filter(Boolean);
      const r = root(s);
      if (r && r.classList.contains('shopify-app-block')) targets.push(root(r));
      targets.forEach((el) => {
        if (!el || el.closest('header, footer, .tbm-header-section, .offcanvas, .modal')) return;
        if (el.classList.contains('tbm-tex-clear') || !plain(el)) return;
        const hasImg = getComputedStyle(el).backgroundImage !== 'none';
        const patterned = el.matches(PATTERNED);
        if (patterned) el.classList.add('tbm-tex-patterned');
        if (hasImg && !(patterned && blend)) return; // real image or own pattern kept
        el.classList.add('tbm-tex-clear');
      });
    });
    // main wrappers
    ['#main', 'main', '#MainContent', '.main-content'].forEach((q) => {
      const el = document.querySelector(q);
      if (el && plain(el) && getComputedStyle(el).backgroundImage === 'none') el.classList.add('tbm-tex-clear');
    });
  };
  run();
  document.addEventListener('DOMContentLoaded', () => run());
  window.addEventListener('load', () => run());
  document.addEventListener('shopify:section:load', (e) => run(e.target.parentElement || document));
})();
