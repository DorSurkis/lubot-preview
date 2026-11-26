(() => {
  'use strict';
  const data = JSON.parse(document.getElementById('site-data').textContent);
  const rtl = document.documentElement.dir === 'rtl';
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const header = $('[data-header]');
  const status = $('[data-status]');
  const behavior = () => (reduceMotion.matches ? 'auto' : 'smooth');
  const announce = (msg) => {
    if (!status) return;
    status.textContent = '';
    setTimeout(() => { status.textContent = msg; }, 30);
    setTimeout(() => { if (status.textContent === msg) status.textContent = ''; }, 4000);
  };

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

  /* ---------- Selected application example: ?area=<id> ---------- */
  const params = new URLSearchParams(location.search);
  let area = data.areas.includes(params.get('area')) ? params.get('area') : '';
  const writeArea = () => {
    const q = area ? `?area=${area}` : '';
    history.replaceState(null, '', `${location.pathname}${q}${location.hash}`);
  };

  /* ---------- Current section: nav highlight + language switch keeps your place ---------- */
  const sections = ['top', 'company', 'manufacturers', 'closer-look', 'explore', 'contact'].map((id) => document.getElementById(id)).filter(Boolean);
  const navLinks = $$('[data-nav]');
  const langLinks = $$('[data-lang-switch]');
  let current = '';
  const setLangLinks = () => {
    const hash = current && current !== 'top' ? `#${current}` : '';
    const q = area ? `?area=${area}` : '';
    langLinks.forEach((a) => (a.href = data.otherLangPath + q + hash));
  };
  const updateCurrent = () => {
    const line = window.innerHeight * 0.35;
    let id = 'top';
    for (const s of sections) if (s.getBoundingClientRect().top <= line) id = s.id;
    if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) id = 'contact';
    if (id === current) return;
    current = id;
    navLinks.forEach((a) => (a.dataset.nav === id ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')));
    setLangLinks();
  };
  let ticking = false;
  window.addEventListener('scroll', () => {
    if (!ticking) { ticking = true; requestAnimationFrame(() => { ticking = false; updateCurrent(); }); }
  }, { passive: true });
  window.addEventListener('resize', updateCurrent);
  window.addEventListener('hashchange', updateCurrent);
  updateCurrent();
  setLangLinks();
  langLinks.forEach((a) => a.addEventListener('click', () => {
    current = ''; updateCurrent();
    try { localStorage.setItem('lubot-lang', data.otherLang); } catch (_) {}
  }));
  try { localStorage.setItem('lubot-lang', data.lang); } catch (_) {}

  /* ---------- Copy to clipboard (email address, share links) ---------- */
  const copyText = async (text) => {
    try { await navigator.clipboard.writeText(text); return true; } catch (_) {}
    const ta = document.createElement('textarea');
    ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch (_) { ok = false; }
    ta.remove();
    return ok;
  };
  const flash = (btn, ok, doneText, failText) => {
    announce(ok ? doneText : failText);
    const label = $('[data-copy-label]', btn);
    if (!ok || !label) return;
    if (!label.dataset.original) label.dataset.original = label.textContent;
    label.textContent = doneText;
    btn.setAttribute('data-done', '');
    clearTimeout(btn._t);
    btn._t = setTimeout(() => { label.textContent = label.dataset.original; btn.removeAttribute('data-done'); }, 2400);
  };
  $$('[data-copy]').forEach((btn) => btn.addEventListener('click', async () => {
    flash(btn, await copyText(btn.dataset.copy), data.copied, data.copyFailed);
  }));
  // Share links: absolute URL of this language page + a public section or example route.
  $$('[data-copy-link]').forEach((btn) => btn.addEventListener('click', async () => {
    const link = `${location.origin}${location.pathname}${btn.dataset.copyLink}`;
    btn.dataset.copied = link; // readable by tests
    flash(btn, await copyText(link), data.linkCopied, data.linkCopyFailed);
  }));

  /* ---------- A closer look ---------- */
  const closer = $('[data-closer]');
  if (closer) {
    const buttons = $$('[data-subject]', closer);
    const reset = $('[data-closer-reset]', closer);
    const show = (id) => {
      closer.dataset.active = id || '';
      buttons.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.subject === id)));
      $$('[data-detail]', closer).forEach((d) => { d.hidden = d.dataset.detail !== id; });
      $$('[data-mark]', closer).forEach((g) => g.classList.toggle('is-on', g.dataset.mark === id));
      reset.hidden = !id;
    };
    buttons.forEach((b) => b.addEventListener('click', () => {
      const on = b.getAttribute('aria-pressed') === 'true';
      show(on ? '' : b.dataset.subject);
      // On phones the detail sits below: bring it into view if it starts off-screen.
      const d = $(`[data-detail="${b.dataset.subject}"]`, closer);
      if (!on && d && d.getBoundingClientRect().bottom > window.innerHeight) {
        d.scrollIntoView({ behavior: behavior(), block: 'nearest' });
      }
    }));
    reset.addEventListener('click', () => {
      const was = closer.dataset.active;
      show('');
      const b = buttons.find((x) => x.dataset.subject === was);
      b && b.focus();
    });
    closer.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && closer.dataset.active) {
        const b = buttons.find((x) => x.dataset.subject === closer.dataset.active);
        show(''); b && b.focus();
      }
    });
  }

  /* ---------- Explorer (ARIA tabs) ---------- */
  const explorer = $('[data-explorer]');
  if (explorer) {
    const tabs = $$('[role="tab"]', explorer);
    const select = (tab, { focus = false, user = true } = {}) => {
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
      if (user) { area = tab.dataset.area; writeArea(); setLangLinks(); }
    };
    tabs.forEach((tab, i) => {
      tab.addEventListener('click', () => {
        select(tab);
        // On phones the panel sits below the tab grid: bring it into view if it's mostly off-screen.
        const panel = document.getElementById(tab.getAttribute('aria-controls'));
        const r = panel.getBoundingClientRect();
        if (r.top > window.innerHeight * 0.7) {
          window.scrollBy({ top: r.top - window.innerHeight * 0.35, behavior: behavior() });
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
    // Reopen the example named in the URL (?area=research#explore), e.g. after a refresh or from a shared link.
    if (area) {
      const tab = tabs.find((t) => t.dataset.area === area);
      tab && select(tab, { user: false });
    }
    // Animate the open panel once it scrolls into view.
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver((entries) => {
        if (entries.some((en) => en.isIntersecting)) {
          const open = $('.panel:not([hidden])', explorer);
          open && open.setAttribute('data-animate', '');
          io.disconnect();
        }
      }, { threshold: 0.35 });
      io.observe(explorer);
    }
    // "Your idea": prompt chips start the description in place.
    const idea = $('[data-own-idea]', explorer);
    $$('[data-prompt]', explorer).forEach((chip) => chip.addEventListener('click', () => {
      const line = `${chip.dataset.prompt}: `;
      if (!idea.value.trim()) idea.value = line;
      else if (!idea.value.startsWith(line)) idea.value = `${line}${idea.value}`;
      idea.focus();
      idea.setSelectionRange(idea.value.length, idea.value.length);
    }));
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
    draft.dataset.draftTopic = topic; // not data-topic: that attribute marks entry links into the form
  };
  if (form) {
    form.addEventListener('input', updateDraft);
    form.addEventListener('change', updateDraft);
    form.addEventListener('submit', (e) => { e.preventDefault(); updateDraft(); window.location.href = draft.href; });
    updateDraft();
  }

  // Entry links into the form: href="#contact" plus data-topic (and optional data-prefill).
  // Scoped to links that point at #contact, so the final mailto link is never intercepted.
  $$('a[href="#contact"][data-topic]').forEach((link) => {
    link.addEventListener('click', (e) => {
      if (!form) return;
      e.preventDefault();
      const radio = $(`input[name="topic"][value="${link.dataset.topic}"]`, form);
      if (radio) radio.checked = true;
      // Context line, e.g. "Business and industry – Placing a part…: " or "My idea: <typed text>"
      let line = '';
      if (link.dataset.prefill) {
        const src = link.dataset.prefillFrom && document.getElementById(link.dataset.prefillFrom);
        const extra = src && src.value.trim() ? ` ${src.value.trim()}` : ' ';
        line = `${link.dataset.prefill}:${extra}`;
      }
      if (line) {
        const v = message.value;
        const head = line.trim();
        if (!v.trim()) message.value = line;
        else if (!v.includes(head)) message.value = `${line.trimEnd()}\n\n${v}`; // keep what the visitor already typed
      }
      updateDraft();
      document.getElementById('contact').scrollIntoView({ behavior: behavior(), block: 'start' });
      history.replaceState(null, '', `${location.pathname}${location.search}#contact`);
      setTimeout(() => {
        const focusEl = line ? message : (radio || message);
        focusEl.focus({ preventScroll: true });
        if (focusEl === message) message.setSelectionRange(message.value.length, message.value.length);
      }, reduceMotion.matches ? 0 : 450);
      current = ''; updateCurrent();
    });
  });
})();
