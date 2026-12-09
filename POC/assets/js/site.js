/* Jameenx page behaviour, shared by every page: the compact top bar and
   its menu, the "Talk to us" dialog, the listing filter (retail.html,
   commercial.html), the enquiry forms (mailto, with prefill from the URL)
   and the yield calculator (invest.html). The 3D hero lives in
   flip-sphere.js. */
(() => {
  'use strict';

  const params = new URLSearchParams(window.location.search);

  /* Compact top bar and the "Talk to us" button: on the home page they
     appear once the hero is mostly off screen; other pages show them all
     the time. */
  const topbar = document.querySelector('[data-topbar]');
  const hero = document.querySelector('[data-hero3d]');
  const talkBtn = document.querySelector('[data-talk-open]');
  const showChrome = (on) => {
    if (topbar) topbar.classList.toggle('is-visible', on);
    if (talkBtn) talkBtn.classList.toggle('is-visible', on);
  };
  if (hero && 'IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => showChrome(!entry.isIntersecting),
      { threshold: 0, rootMargin: '-35% 0px 0px 0px' }).observe(hero);
  } else {
    showChrome(true);
  }

  /* Menu (narrower screens). Any [data-menu-btn] toggles the one panel. */
  const menu = document.querySelector('[data-menu]');
  const menuBtns = Array.from(document.querySelectorAll('[data-menu-btn]'));
  let menuOpener = null;
  function setMenu(open) {
    if (!menu) return;
    menu.hidden = !open;
    menuBtns.forEach((b) => b.setAttribute('aria-expanded', String(open)));
    if (open) menu.querySelector('a').focus();
  }
  menuBtns.forEach((b) => b.addEventListener('click', (e) => {
    e.stopPropagation();
    menuOpener = b;
    setMenu(menu.hidden);
  }));
  if (menu) {
    document.addEventListener('click', (e) => { if (!menu.hidden && !menu.contains(e.target)) setMenu(false); });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !menu.hidden) {
        setMenu(false);
        if (menuOpener) menuOpener.focus();
      }
    });
    menu.querySelectorAll('a').forEach((a) => a.addEventListener('click', () => setMenu(false)));
  }

  /* "Talk to us": a native <dialog> with a short list of journeys. */
  const talk = document.querySelector('[data-talk]');
  if (talk && talkBtn && typeof talk.showModal === 'function') {
    talkBtn.addEventListener('click', () => talk.showModal());
    talk.addEventListener('click', (e) => { if (e.target === talk) talk.close(); });
    talk.querySelectorAll('[data-talk-close], a').forEach((el) => el.addEventListener('click', () => talk.close()));
  } else if (talkBtn) {
    talkBtn.hidden = true;
  }

  /* Listing filter. Each card has data-kind; each button data-filter-btn.
     The count line reads data-noun-one / data-noun-many from [data-listings]. */
  const grid = document.querySelector('[data-listings]');
  const filterBtns = Array.from(document.querySelectorAll('[data-filter-btn]'));
  const count = document.querySelector('[data-listing-count]');
  const empty = document.querySelector('[data-listing-empty]');
  function setFilter(kind) {
    if (!grid) return;
    let shown = 0;
    grid.querySelectorAll('[data-kind]').forEach((card) => {
      const match = kind === 'all' || card.dataset.kind.split(' ').includes(kind);
      card.hidden = !match;
      if (match) shown++;
    });
    filterBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.filterBtn === kind)));
    if (count) count.textContent = `${shown} ${shown === 1 ? grid.dataset.nounOne : grid.dataset.nounMany}`;
    if (empty) empty.hidden = shown > 0;
  }
  filterBtns.forEach((b) => b.addEventListener('click', () => setFilter(b.dataset.filterBtn)));
  if (grid) {
    const fromHash = window.location.hash.slice(1);
    setFilter(filterBtns.some((b) => b.dataset.filterBtn === fromHash) ? fromHash : 'all');
  }

  /* Enquiry forms. There is no backend: submitting opens a pre-filled
     email to data-to. Each field's <span> label becomes a line of the
     email; the select marked data-subject-field is added to the subject.
     URL parameters prefill fields by name (?interest=commercial,
     ?plan=Care%20Plus); ?enquire=<listing> writes the message. */
  document.querySelectorAll('form[data-enquiry-form]').forEach((form) => {
    const message = form.querySelector('[data-enquiry-message]');
    let prefilled = false;
    const what = params.get('enquire');
    if (what && message) { message.value = `I'd like to know more about ${what}.`; prefilled = true; }
    params.forEach((value, key) => {
      const el = form.elements.namedItem(key);
      if (!el || !el.tagName || key === 'message') return;
      if (el.tagName === 'SELECT') {
        const opt = Array.from(el.options).find((o) => o.value === value || o.text === value);
        if (opt) { el.value = opt.value; prefilled = true; }
      } else if (!el.value) {
        el.value = value; prefilled = true;
      }
    });
    if (prefilled && window.location.hash && form.closest(window.location.hash)) {
      // Wait for the jump to the section, then put the cursor in the first field.
      setTimeout(() => form.querySelector('input[name="name"]').focus({ preventScroll: true }), 400);
    }

    const error = form.querySelector('[data-form-error]');
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const name = form.elements.name.value.trim();
      const email = form.elements.email.value.trim();
      const ok = name && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
      if (error) error.hidden = !!ok;
      if (!ok) {
        form.elements[name ? 'email' : 'name'].focus();
        return;
      }
      const lines = [];
      let note = '';
      form.querySelectorAll('input, select, textarea').forEach((el) => {
        if (!el.name || el.type === 'hidden') return;
        const value = el.tagName === 'SELECT' ? el.options[el.selectedIndex].text : el.value.trim();
        if (el.tagName === 'TEXTAREA') { note = value; return; }
        const label = el.closest('.field')?.querySelector('span')?.textContent.trim() || el.name;
        lines.push(`${label}: ${value || '-'}`);
      });
      if (note) lines.push('', note);
      const topicEl = form.querySelector('[data-subject-field]');
      const topic = topicEl ? topicEl.options[topicEl.selectedIndex].text : '';
      const subject = (form.dataset.subject || 'Jameenx enquiry') + (topic ? `: ${topic}` : '');
      window.location.href = `mailto:${form.dataset.to}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(lines.join('\n'))}`;
    });
  });

  /* Yield calculator (invest.html). ?cost= and ?rent= prefill it. */
  const calc = document.querySelector('[data-yield-calc]');
  if (calc) {
    ['cost', 'rent'].forEach((k) => {
      const v = params.get(k);
      if (v && /^\d+(\.\d+)?$/.test(v)) calc.elements[k].value = v;
    });
    const num = (n) => {
      const v = parseFloat(calc.elements[n].value);
      return Number.isFinite(v) ? v : 0;
    };
    const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
    const out = (n) => calc.querySelector(`[data-out="${n}"]`);
    const hint = (n) => calc.querySelector(`[data-hint="${n}"]`);
    // Indian style: lakh and crore for large sums.
    const inr = (n) => {
      const a = Math.abs(n);
      const sign = n < 0 ? '−' : '';
      if (a >= 1e7) return `${sign}₹${(a / 1e7).toFixed(2)} crore`;
      if (a >= 1e5) return `${sign}₹${(a / 1e5).toFixed(2)} lakh`;
      return `${sign}₹${Math.round(a).toLocaleString('en-IN')}`;
    };
    const pct = (v) => `${(Math.round((v + 1e-9) * 100) / 100).toFixed(2)}%`;
    function run() {
      const cost = Math.max(0, num('cost'));
      const rent = Math.max(0, num('rent'));
      const costs = Math.max(0, num('costs'));
      const vacancy = clamp(num('vacancy'), 0, 12);
      const growth = clamp(num('growth'), -50, 50);
      const years = clamp(Math.round(num('years')) || 1, 1, 30);
      hint('cost').textContent = cost ? inr(cost) : '';
      hint('rent').textContent = rent ? `${inr(rent * 12)} a year` : '';
      hint('costs').textContent = costs ? inr(costs) : '';
      out('future-label').textContent = `Value after ${years} year${years === 1 ? '' : 's'} at ${growth}% a year`;
      if (!cost) {
        ['gross', 'net', 'income', 'future'].forEach((k) => { out(k).textContent = '—'; });
        return;
      }
      const income = rent * (12 - vacancy) - costs;
      out('gross').textContent = pct((rent * 12) / cost * 100);
      out('net').textContent = pct(income / cost * 100);
      out('income').textContent = inr(income);
      out('future').textContent = inr(cost * (1 + growth / 100) ** years);
    }
    calc.addEventListener('input', run);
    calc.addEventListener('submit', (e) => e.preventDefault());
    run();
  }

  const year = document.querySelector('[data-year]');
  if (year) year.textContent = String(new Date().getFullYear());
})();
