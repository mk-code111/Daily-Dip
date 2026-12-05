/* TBM Collection pages: description fold, filter drawer, instant filters/sort, load more. */
(() => {
  /* ---------- hero: fold long descriptions ---------- */
  const initHero = () => {
    document.querySelectorAll('[data-tbm-ch-desc]').forEach((d) => {
      if (d.dataset.ready) return;
      d.dataset.ready = '1';
      const btn = d.nextElementSibling?.matches('[data-tbm-ch-more]') ? d.nextElementSibling : null;
      d.classList.add('is-clamped');
      if (!btn || d.scrollHeight <= d.clientHeight + 4) { d.classList.remove('is-clamped'); return; }
      btn.hidden = false;
      btn.addEventListener('click', () => {
        const open = btn.getAttribute('aria-expanded') !== 'true';
        btn.setAttribute('aria-expanded', String(open));
        d.classList.toggle('is-clamped', !open);
      });
    });
    // keep the active pill in view on phones
    document.querySelectorAll('[data-tbm-ch-pills]').forEach((ul) => {
      const a = ul.querySelector('.is-active');
      if (a && ul.scrollWidth > ul.clientWidth) ul.scrollLeft = a.parentElement.offsetLeft - 16;
    });
  };

  /* ---------- grid ---------- */
  class TbmCollection extends HTMLElement {
    connectedCallback() {
      if (this._ready) return;
      this._ready = true;
      this.sectionId = this.dataset.section;

      this.addEventListener('click', (e) => {
        if (e.target.closest('[data-tbm-cg-open]')) return this.open();
        if (e.target.closest('[data-tbm-cg-close]')) return this.close();
        const more = e.target.closest('[data-tbm-cg-more]');
        if (more) { e.preventDefault(); return this.loadMore(more); }
        const link = e.target.closest('a[data-tbm-cg-link]');
        if (link) { e.preventDefault(); this.render(link.href); }
      });

      this.addEventListener('change', (e) => {
        if (e.target.matches('[data-tbm-cg-sort]')) return this.render(this.urlFromForm());
        if (e.target.closest('[data-tbm-cg-form]')) {
          clearTimeout(this._t);
          this._t = setTimeout(() => this.render(this.urlFromForm()), e.target.type === 'number' ? 600 : 50);
        }
      });
      this.addEventListener('submit', (e) => { e.preventDefault(); this.render(this.urlFromForm()); });
      this.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && this.isOpen()) this.close();
        if (e.key === 'Tab' && this.isOpen()) this.trap(e);
      });

      this._onPop = () => this.render(location.href, false);
      window.addEventListener('popstate', this._onPop);
    }

    disconnectedCallback() {
      window.removeEventListener('popstate', this._onPop);
      document.documentElement.classList.remove('tbm-cg-lock');
    }

    get drawer() { return this.querySelector('[data-tbm-cg-drawer]'); }
    get overlay() { return this.querySelector('.tbm-cg__overlay'); }
    isOpen() { return this.drawer && !this.drawer.hidden; }

    open() {
      if (!this.drawer) return;
      this._last = document.activeElement;
      this.drawer.hidden = false; this.overlay.hidden = false;
      document.documentElement.classList.add('tbm-cg-lock');
      this.querySelector('[data-tbm-cg-open]')?.setAttribute('aria-expanded', 'true');
      this.drawer.querySelector('.tbm-cg__x')?.focus();
    }

    close() {
      if (!this.drawer) return;
      this.drawer.hidden = true; this.overlay.hidden = true;
      document.documentElement.classList.remove('tbm-cg-lock');
      const btn = this.querySelector('[data-tbm-cg-open]');
      btn?.setAttribute('aria-expanded', 'false');
      (this._last && this.contains(this._last) ? this._last : btn)?.focus();
    }

    trap(e) {
      const f = [...this.drawer.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]), summary, select')]
        .filter((el) => el.offsetParent !== null);
      if (!f.length) return;
      const first = f[0]; const last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }

    urlFromForm() {
      const params = new URLSearchParams();
      const form = this.querySelector('[data-tbm-cg-form]');
      if (form) {
        for (const [k, v] of new FormData(form)) if (String(v).trim() !== '') params.append(k, v);
      }
      const sort = this.querySelector('[data-tbm-cg-sort]');
      if (sort) params.set('sort_by', sort.value);
      const q = params.toString();
      return `${this.dataset.base}${q ? `?${q}` : ''}`;
    }

    sectionUrl(url) {
      const u = new URL(url, location.origin);
      u.searchParams.set('section_id', this.sectionId);
      return u.toString();
    }

    async fetchDoc(url) {
      const res = await fetch(this.sectionUrl(url));
      if (!res.ok) throw new Error(res.status);
      return new DOMParser().parseFromString(await res.text(), 'text/html');
    }

    async render(url, push = true) {
      this.classList.add('is-loading');
      try {
        const doc = await this.fetchDoc(url);
        const fresh = doc.querySelector('tbm-collection');
        if (!fresh) throw new Error('no section');

        // results area
        this.querySelector('[data-tbm-cg-results]').replaceWith(fresh.querySelector('[data-tbm-cg-results]'));
        // drawer: swap filter groups but keep which ones are open + scroll position
        const oldForm = this.querySelector('[data-tbm-cg-form]');
        const newForm = fresh.querySelector('[data-tbm-cg-form]');
        if (oldForm && newForm) {
          const open = new Set([...oldForm.querySelectorAll('details[open]')].map((d) => d.dataset.key));
          const closed = new Set([...oldForm.querySelectorAll('details:not([open])')].map((d) => d.dataset.key));
          newForm.querySelectorAll('details').forEach((d) => {
            if (open.has(d.dataset.key)) d.open = true;
            else if (closed.has(d.dataset.key)) d.open = false;
          });
          const scroll = oldForm.scrollTop;
          const focusedName = document.activeElement?.name; const focusedVal = document.activeElement?.value;
          oldForm.replaceWith(newForm);
          newForm.scrollTop = scroll;
          if (focusedName) {
            const sel = `[name="${CSS.escape(focusedName)}"]${focusedVal && document.activeElement?.type === 'checkbox' ? `[value="${CSS.escape(focusedVal)}"]` : ''}`;
            newForm.querySelector(sel)?.focus({ preventScroll: true });
          }
          this.querySelector('.tbm-cg__dfoot')?.replaceWith(fresh.querySelector('.tbm-cg__dfoot'));
        }
        enhanceSort(this);
        if (push) history.pushState({}, '', url);
        this.querySelectorAll('.tbm-cg__item').forEach((li) => li.classList.add('is-new'));
        if (!this.isOpen()) {
          const top = this.getBoundingClientRect().top + scrollY - 90;
          if (scrollY > top) window.scrollTo({ top, behavior: 'smooth' });
        }
      } catch (err) {
        location.href = url;
      } finally {
        this.classList.remove('is-loading');
      }
    }

    async loadMore(btn) {
      btn.setAttribute('aria-busy', 'true');
      try {
        const doc = await this.fetchDoc(btn.href);
        const fresh = doc.querySelector('tbm-collection');
        const items = fresh.querySelectorAll('.tbm-cg__item');
        const grid = this.querySelector('[data-tbm-cg-grid]');
        items.forEach((li) => { li.classList.add('is-new'); grid.appendChild(li); });
        this.querySelector('[data-tbm-cg-more-wrap]').replaceWith(fresh.querySelector('[data-tbm-cg-more-wrap]') || document.createElement('span'));
        items[0]?.querySelector('a')?.focus({ preventScroll: true });
      } catch (err) {
        location.href = btn.href;
      }
    }
  }

  if (!customElements.get('tbm-collection')) customElements.define('tbm-collection', TbmCollection);


  /* ---------- sort: branded dropdown over the native <select> (the select stays for forms + no-JS) ---------- */
  const enhanceSort = (root = document) => {
    root.querySelectorAll('.tbm-cg__sort').forEach((wrap) => {
      if (wrap.dataset.enhanced) return;
      const sel = wrap.querySelector('select');
      if (!sel) return;
      wrap.dataset.enhanced = '1';
      wrap.classList.add('tbm-cg__sort--js');
      const uid = `tbm-sort-${Math.random().toString(36).slice(2, 8)}`;

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'tbm-cg__sort-btn';
      btn.setAttribute('aria-haspopup', 'listbox');
      btn.setAttribute('aria-expanded', 'false');
      btn.setAttribute('aria-controls', uid);
      const lbl = wrap.querySelector('.tbm-cg__sort-lbl');
      btn.setAttribute('aria-label', `${lbl ? lbl.textContent.trim() + ': ' : ''}${sel.selectedOptions[0]?.text || ''}`);
      const val = document.createElement('span');
      val.className = 'tbm-cg__sort-val';
      btn.appendChild(val);

      const list = document.createElement('ul');
      list.className = 'tbm-cg__sort-list';
      list.id = uid;
      list.setAttribute('role', 'listbox');
      list.hidden = true;
      [...sel.options].forEach((o, i) => {
        const li = document.createElement('li');
        li.setAttribute('role', 'option');
        li.id = `${uid}-${i}`;
        li.dataset.value = o.value;
        li.tabIndex = -1;
        li.innerHTML = '<span></span><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
        li.firstChild.textContent = o.text;
        list.appendChild(li);
      });

      sel.tabIndex = -1;
      sel.setAttribute('aria-hidden', 'true');
      sel.after(btn);
      wrap.appendChild(list);

      const sync = () => {
        val.textContent = sel.selectedOptions[0]?.text || '';
        list.querySelectorAll('[role=option]').forEach((li) => li.setAttribute('aria-selected', String(li.dataset.value === sel.value)));
      };
      const items = () => [...list.querySelectorAll('[role=option]')];
      const open = () => {
        list.hidden = false;
        btn.setAttribute('aria-expanded', 'true');
        wrap.classList.add('is-open');
        (list.querySelector('[aria-selected=true]') || items()[0])?.focus({ preventScroll: true });
        document.addEventListener('pointerdown', outside, true);
      };
      const close = (focus = true) => {
        list.hidden = true;
        btn.setAttribute('aria-expanded', 'false');
        wrap.classList.remove('is-open');
        document.removeEventListener('pointerdown', outside, true);
        if (focus) btn.focus({ preventScroll: true });
      };
      const outside = (e) => { if (!wrap.contains(e.target)) close(false); };
      const choose = (li) => {
        close();
        if (li.dataset.value === sel.value) return;
        sel.value = li.dataset.value;
        sync();
        sel.dispatchEvent(new Event('change', { bubbles: true }));
      };

      btn.addEventListener('click', (e) => { e.preventDefault(); list.hidden ? open() : close(); });
      btn.addEventListener('keydown', (e) => { if (['ArrowDown', 'ArrowUp'].includes(e.key)) { e.preventDefault(); open(); } });
      list.addEventListener('click', (e) => { e.preventDefault(); const li = e.target.closest('[role=option]'); if (li) choose(li); });
      list.addEventListener('keydown', (e) => {
        const all = items(); const i = all.indexOf(document.activeElement);
        if (e.key === 'ArrowDown') { e.preventDefault(); all[Math.min(i + 1, all.length - 1)].focus(); }
        else if (e.key === 'ArrowUp') { e.preventDefault(); all[Math.max(i - 1, 0)].focus(); }
        else if (e.key === 'Home') { e.preventDefault(); all[0].focus(); }
        else if (e.key === 'End') { e.preventDefault(); all[all.length - 1].focus(); }
        else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (all[i]) choose(all[i]); }
        else if (e.key === 'Escape' || e.key === 'Tab') { e.preventDefault(); close(); }
      });
      // clicks on the label must not open the hidden native select
      wrap.addEventListener('click', (e) => { if (e.target === wrap || e.target === lbl) { e.preventDefault(); btn.click(); } });
      sel.addEventListener('change', sync);
      sync();
    });
  };
  const runSort = () => enhanceSort();
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', runSort); else runSort();
  document.addEventListener('shopify:section:load', (e) => enhanceSort(e.target));
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initHero); else initHero();
  document.addEventListener('shopify:section:load', initHero);
})();
