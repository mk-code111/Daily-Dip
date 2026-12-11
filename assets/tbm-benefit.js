/* TBM · Benefit pages: reveal-on-scroll + hero point → explanation jump. */
(() => {
  if (window.TbmBenefit) return;
  window.TbmBenefit = true;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const design = !!(window.Shopify && window.Shopify.designMode);

  const io = ('IntersectionObserver' in window && !reduce && !design)
    ? new IntersectionObserver((es) => es.forEach((e) => {
        if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); }
      }), { threshold: 0.18, rootMargin: '0px 0px -6% 0px' })
    : null;

  const init = (scope = document) => {
    scope.querySelectorAll('[data-tbm-reveal]').forEach((el) => {
      if (el.dataset.revealReady) return;
      el.dataset.revealReady = '1';
      if (io) io.observe(el); else el.classList.add('is-in');
    });
  };

  // tap a hero point → smooth scroll to its explanation and flash it
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a.tbm-bh__pt[href^="#tbm-bx-"]');
    if (!a) return;
    const t = document.querySelector(a.getAttribute('href'));
    if (!t) return;
    e.preventDefault();
    t.classList.add('is-in');
    t.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
    t.classList.remove('is-flash'); void t.offsetWidth; t.classList.add('is-flash');
    history.replaceState(null, '', a.getAttribute('href'));
  });

  // “See every benefit” → scroll to the Benefit details section below
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[data-tbm-more]');
    if (!a) return;
    const hero = a.closest('.shopify-section') || a.closest('.tbm-bh');
    const all = Array.from(document.querySelectorAll('[data-tbm-benefits]'));
    const t = all.find((el) => hero && (hero.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING)) || all[0]
      || (hero && hero.nextElementSibling);
    if (!t) return;
    e.preventDefault();
    t.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
  });

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => init()); else init();
  document.addEventListener('shopify:section:load', (e) => init(e.target));
})();
