(() => {
  'use strict';
  const data = JSON.parse(document.getElementById('site-data').textContent);
  const rtl = document.documentElement.dir === 'rtl';
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const header = $('[data-header]');

  /* ---------- Arriving on /xx/#section: re-align once fonts and images have settled ---------- */
  if (location.hash.length > 1) {
    const realign = () => {
      const el = document.getElementById(location.hash.slice(1));
      if (el && Math.abs(el.getBoundingClientRect().top - (header ? header.offsetHeight : 0) - 16) > 24 && window.scrollY > 0) {
        el.scrollIntoView({ behavior: 'auto', block: 'start' });
      }
    };
    const fontsReady = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
    fontsReady.then(() => requestAnimationFrame(realign));
    window.addEventListener('load', () => requestAnimationFrame(realign), { once: true });
  }

  /* ---------- Mobile menu ---------- */
  const menuBtn = $('[data-menu-btn]');
  const menuLabel = $('[data-menu-label]');
  const setMenu = (open) => {
    if (!menuBtn) return;
    menuBtn.setAttribute('aria-expanded', String(open));
    header.toggleAttribute('data-open', open);
    menuLabel.textContent = open ? menuLabel.dataset.closeLabel : menuLabel.dataset.openLabel;
  };
  menuBtn && menuBtn.addEventListener('click', () => setMenu(menuBtn.getAttribute('aria-expanded') !== 'true'));
  $$('#site-nav a').forEach((a) => a.addEventListener('click', () => setMenu(false)));
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && header.hasAttribute('data-open')) { setMenu(false); menuBtn.focus(); }
  });
  document.addEventListener('click', (e) => {
    if (header.hasAttribute('data-open') && !header.contains(e.target)) setMenu(false);
  });
  window.matchMedia('(min-width: 960px)').addEventListener('change', () => setMenu(false));

  /* ---------- Current section: nav highlight + language switch keeps your place ---------- */
  const sections = ['top', 'company', 'approach', 'explore', 'contact'].map((id) => document.getElementById(id)).filter(Boolean);
  const navLinks = $$('[data-nav]');
  const langLinks = $$('[data-lang-switch]');
  let current = '';
  const updateCurrent = () => {
    const line = window.innerHeight * 0.35;
    let id = 'top';
    for (const s of sections) if (s.getBoundingClientRect().top <= line) id = s.id;
    if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) id = 'contact';
    if (id === current) return;
    current = id;
    navLinks.forEach((a) => (a.dataset.nav === id ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')));
    const hash = id && id !== 'top' ? `#${id}` : '';
    langLinks.forEach((a) => (a.href = data.otherLangPath + hash));
  };
  let ticking = false;
  window.addEventListener('scroll', () => {
    if (!ticking) { ticking = true; requestAnimationFrame(() => { ticking = false; updateCurrent(); }); }
  }, { passive: true });
  window.addEventListener('resize', updateCurrent);
  window.addEventListener('hashchange', updateCurrent);
  updateCurrent();
  langLinks.forEach((a) => a.addEventListener('click', () => {
    updateCurrent();
    try { localStorage.setItem('lubot-lang', data.otherLang); } catch (_) {}
  }));
  try { localStorage.setItem('lubot-lang', data.lang); } catch (_) {}

  /* ---------- Explorer (ARIA tabs) ---------- */
  const explorer = $('[data-explorer]');
  if (explorer) {
    const tabs = $$('[role="tab"]', explorer);
    const select = (tab, { focus = false } = {}) => {
      tabs.forEach((t) => {
        const on = t === tab;
        t.setAttribute('aria-selected', String(on));
        t.tabIndex = on ? 0 : -1;
        const panel = document.getElementById(t.getAttribute('aria-controls'));
        panel.hidden = !on;
        if (on) {
          panel.removeAttribute('data-animate');
          void panel.offsetWidth; // restart the draw-on animation
          panel.setAttribute('data-animate', '');
        }
      });
      if (focus) tab.focus();
    };
    tabs.forEach((tab, i) => {
      tab.addEventListener('click', () => {
        select(tab);
        // On phones the panel sits below the tab grid: bring it into view if it's mostly off-screen.
        const panel = document.getElementById(tab.getAttribute('aria-controls'));
        const r = panel.getBoundingClientRect();
        if (r.top > window.innerHeight * 0.7) {
          window.scrollBy({ top: r.top - window.innerHeight * 0.35, behavior: reduceMotion.matches ? 'auto' : 'smooth' });
        }
      });
      tab.addEventListener('keydown', (e) => {
        const next = rtl ? 'ArrowLeft' : 'ArrowRight';
        const prev = rtl ? 'ArrowRight' : 'ArrowLeft';
        let to = null;
        if (e.key === next || e.key === 'ArrowDown') to = tabs[(i + 1) % tabs.length];
        else if (e.key === prev || e.key === 'ArrowUp') to = tabs[(i - 1 + tabs.length) % tabs.length];
        else if (e.key === 'Home') to = tabs[0];
        else if (e.key === 'End') to = tabs[tabs.length - 1];
        if (to) { e.preventDefault(); select(to, { focus: true }); }
      });
    });
    // Animate the first panel once it scrolls into view.
    const first = $('.panel:not([hidden])', explorer);
    if ('IntersectionObserver' in window && first) {
      const io = new IntersectionObserver((entries) => {
        if (entries.some((en) => en.isIntersecting)) {
          const open = $('.panel:not([hidden])', explorer);
          open && open.setAttribute('data-animate', '');
          io.disconnect();
        }
      }, { threshold: 0.35 });
      io.observe(explorer);
    }
  }

  /* ---------- Inquiry: localized, prefilled email draft ---------- */
  const form = $('[data-inquiry]');
  const draft = $('[data-draft]');
  const message = $('[data-message]');
  const enc = (s) => encodeURIComponent(String(s).replace(/\r?\n/g, '\r\n'));
  const buildBody = (topic, msg) => {
    const m = data.mail;
    return [
      data.team ? m.greetingTeam : m.greetingPerson, '',
      m.intro[topic] || m.intro.general, '',
      msg && msg.trim() ? msg.trim() : m.placeholder, '',
      m.signature, '', '—', m.source,
    ].join('\n');
  };
  const updateDraft = () => {
    if (!form) return;
    const checked = $('input[name="topic"]:checked', form);
    const topic = checked ? checked.value : 'general';
    const subject = data.subjects[topic] || data.subjects.general;
    draft.href = `mailto:${data.inbox}?subject=${enc(subject)}&body=${enc(buildBody(topic, message.value))}`;
    draft.dataset.topic = topic;
  };
  if (form) {
    form.addEventListener('input', updateDraft);
    form.addEventListener('change', updateDraft);
    form.addEventListener('submit', (e) => { e.preventDefault(); updateDraft(); window.location.href = draft.href; });
    updateDraft();
  }

  // Any link with data-topic jumps to the inquiry panel with that topic chosen.
  $$('a[data-topic]').forEach((link) => {
    link.addEventListener('click', (e) => {
      if (!form) return;
      e.preventDefault();
      const radio = $(`input[name="topic"][value="${link.dataset.topic}"]`, form);
      if (radio) radio.checked = true;
      const prefill = link.dataset.prefill;
      if (prefill) {
        const line = `${prefill}: `;
        const v = message.value.trim();
        if (!v) message.value = line;
        else if (!v.startsWith(line.trim())) message.value = `${line}\n\n${message.value}`;
      }
      updateDraft();
      const target = document.getElementById('contact');
      target.scrollIntoView({ behavior: reduceMotion.matches ? 'auto' : 'smooth', block: 'start' });
      history.replaceState(null, '', '#contact');
      setTimeout(() => {
        const focusEl = prefill !== undefined && link.dataset.topic !== 'partnership' ? message : (radio || message);
        focusEl.focus({ preventScroll: true });
        if (focusEl === message) message.setSelectionRange(message.value.length, message.value.length);
      }, reduceMotion.matches ? 0 : 450);
      updateCurrent();
    });
  });

  /* ---------- Copy email address ---------- */
  const status = $('[data-copy-status]');
  $$('[data-copy]').forEach((btn) => {
    const label = $('[data-copy-label]', btn);
    const original = label.textContent;
    btn.addEventListener('click', async () => {
      const text = btn.dataset.copy;
      let ok = false;
      try {
        await navigator.clipboard.writeText(text);
        ok = true;
      } catch (_) {
        const ta = document.createElement('textarea');
        ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
        document.body.appendChild(ta); ta.select();
        try { ok = document.execCommand('copy'); } catch (__) { ok = false; }
        ta.remove();
      }
      status.textContent = ok ? data.copied : data.copyFailed;
      if (ok) {
        label.textContent = data.copied;
        btn.setAttribute('data-done', '');
        setTimeout(() => { label.textContent = original; btn.removeAttribute('data-done'); }, 2400);
      }
      setTimeout(() => { status.textContent = ''; }, 4000);
    });
  });
})();
