/* ==========================================================================
   Landoscaping UK Ltd — interactions
   Progressive enhancement: the page is fully usable without any of this.
   Deliberately light: nothing here is tied to the scroll position, so the
   page scrolls natively and stays smooth in Safari and on phones.
   ========================================================================== */
(() => {
  'use strict';

  /* ---- Site configuration -------------------------------------------------
     FORM_ENDPOINT: paste a form/webhook URL (Formspree, Make, n8n, Zapier…)
     to receive quote requests as JSON. While it is empty the form falls back
     to opening the visitor's email app with the request pre-filled.          */
  const CONFIG = {
    FORM_ENDPOINT: '',
    PREVIEW: true, // true on shareable preview builds: the form shows the journey but sends nothing
    EMAIL: 'info@landoscapinguk.com',
    PHONE_DISPLAY: '07399 355433',
    HOURS: { 1: [8, 18], 2: [8, 18], 3: [8, 18], 4: [8, 18], 5: [8, 18], 6: [8, 12] }, // 0 = Sunday
    VIDEO: {
      film: 'assets/video/grow-film.mp4',
      filmMobile: 'assets/video/grow-film-m.mp4',
      idle: 'assets/video/hero-idle.mp4',
      idleMobile: 'assets/video/hero-idle-m.mp4'
    },
    FILM_STEPS: [0, 3.0, 6.6] // seconds into the film at which each of the three stages begins
  };

  const root = document.documentElement;
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => Array.from(c.querySelectorAll(s));
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const isMobile = () => matchMedia('(max-width: 900px)').matches;
  const hasGsap = !!(window.gsap && window.ScrollTrigger);
  const animate = hasGsap && !reduce;
  const hasIO = 'IntersectionObserver' in window;

  // Single-file preview builds carry the videos inline as base64 in window.__LO_MEDIA.
  const inlineMedia = window.__LO_MEDIA || null;
  const inlineUrl = (key) => {
    if (!inlineMedia || !inlineMedia[key]) return '';
    try {
      const bin = atob(inlineMedia[key]);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      return URL.createObjectURL(new Blob([bytes], { type: 'video/mp4' }));
    } catch (err) { return ''; }
  };
  // Give a <video> its source; if a host refuses blob: media, fall back to a data: URL.
  const setVideoSource = (video, key, url) => {
    const inline = inlineUrl(key);
    if (inline) video.addEventListener('error', () => { video.src = 'data:video/mp4;base64,' + inlineMedia[key]; video.load(); }, { once: true });
    video.src = inline || url;
    video.load();
  };
  const playQuietly = (video) => { const p = video.play(); if (p && p.catch) p.catch(() => {}); };

  clearTimeout(window.__animGuard);
  root.classList.toggle('anim', animate); // re-arm if the safety net fired on a slow connection
  if (animate) window.gsap.registerPlugin(window.ScrollTrigger);

  /* ---- Analytics hook ----------------------------------------------------- */
  window.dataLayer = window.dataLayer || [];
  const track = (event, data = {}) => window.dataLayer.push({ event, ...data });
  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-track]');
    if (el) track(el.dataset.track);
  });

  /* ---- Small things -------------------------------------------------------- */
  $$('[data-year]').forEach((el) => { el.textContent = new Date().getFullYear(); });

  /* ---- Open-now status (from the published opening hours) ----------------- */
  (function openStatus() {
    let parts;
    try {
      parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', weekday: 'short', hour: 'numeric', minute: 'numeric', hour12: false }).formatToParts(new Date());
    } catch (err) { return; }
    const get = (t) => (parts.find((p) => p.type === t) || {}).value;
    const day = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(get('weekday'));
    const now = Number(get('hour')) + Number(get('minute')) / 60;
    const today = CONFIG.HOURS[day];
    const open = !!today && now >= today[0] && now < today[1];
    const fmt = (h) => (h === 12 ? '12pm' : h > 12 ? `${h - 12}pm` : `${h}am`);
    const pill = $('[data-open-status]');
    const short = $('[data-open-text]');
    const long = $('[data-open-text-long]');
    if (open) {
      if (short) short.textContent = `Open now until ${fmt(today[1])} · Free quotes`;
      if (long) long.textContent = `Open now until ${fmt(today[1])} — call us`;
    } else {
      const names = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
      let back = '';
      if (today && now < today[0]) back = `today at ${fmt(today[0])}`;
      else for (let i = 1; i <= 7 && !back; i++) {
        const d = (day + i) % 7;
        if (CONFIG.HOURS[d]) back = `${i === 1 ? 'tomorrow' : 'on ' + names[d]} at ${fmt(CONFIG.HOURS[d][0])}`;
      }
      if (pill) pill.classList.add('is-closed');
      if (short) short.textContent = 'Free, no-obligation quotes';
      if (long) long.textContent = `Closed right now · back ${back}`;
    }
  })();

  /* ---- Navigation --------------------------------------------------------- */
  const nav = $('[data-nav]');
  const toggle = $('.nav__toggle');
  const sheet = $('#mobile-menu');
  const heroEl = $('[data-hero]');
  const setMenu = (open) => {
    if (!toggle || !sheet) return;
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    sheet.hidden = !open;
    if (open && nav) nav.classList.remove('nav--hidden');
  };
  if (toggle) toggle.addEventListener('click', () => setMenu(toggle.getAttribute('aria-expanded') !== 'true'));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') setMenu(false); });

  let lastY = window.scrollY;
  let navTick = false;
  const onScrollNav = () => {
    navTick = false;
    const y = window.scrollY;
    const pastHero = heroEl ? y > heroEl.offsetHeight * 0.6 : y > 400;
    const down = y > lastY + 4;
    const up = y < lastY - 4;
    if (nav) {
      const menuOpen = sheet && !sheet.hidden;
      if (pastHero && down && !menuOpen) nav.classList.add('nav--hidden');
      else if (up || !pastHero || menuOpen) nav.classList.remove('nav--hidden');
    }
    lastY = y;
  };
  window.addEventListener('scroll', () => { if (!navTick) { navTick = true; requestAnimationFrame(onScrollNav); } }, { passive: true });

  /* ---- In-page links (native smooth scrolling) ----------------------------- */
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="#"]');
    if (!a) return;
    const id = a.getAttribute('href');
    if (id.length < 2) return;
    const target = id === '#top' ? document.body : $(id);
    if (!target) return;
    e.preventDefault();
    setMenu(false);
    if (a.dataset.service) preselectService(a.dataset.service);
    if (id === '#top') window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
    else target.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
    if (id !== '#top') { try { history.replaceState(null, '', id); } catch (err) { /* sandboxed frame */ } }
  });

  /* ---- Split headings into words for the masked reveal -------------------- */
  const wrapWord = (word, em) => {
    const outer = document.createElement('span');
    outer.className = 'w';
    const inner = document.createElement('span');
    if (em) { const e = document.createElement('em'); e.textContent = word; inner.appendChild(e); }
    else inner.textContent = word;
    outer.appendChild(inner);
    return outer;
  };
  $$('[data-split]').forEach((el) => {
    const frag = document.createDocumentFragment();
    el.setAttribute('aria-label', el.textContent.replace(/\s+/g, ' ').trim());
    Array.from(el.childNodes).forEach((node) => {
      const em = node.nodeType === 1 && node.tagName === 'EM';
      node.textContent.split(/(\s+)/).forEach((bit) => {
        if (!bit) return;
        if (/^\s+$/.test(bit)) frag.appendChild(document.createTextNode(' '));
        else { const w = wrapWord(bit, em); w.setAttribute('aria-hidden', 'true'); frag.appendChild(w); }
      });
    });
    el.textContent = '';
    el.appendChild(frag);
  });

  /* ---- Hero: ambient grass loop + entrance --------------------------------- */
  (function hero() {
    if (!heroEl) return;
    const idle = $('.hero__idle');
    if (idle && !reduce) {
      idle.addEventListener('playing', () => idle.classList.add('is-on'), { once: true });
      setVideoSource(idle, 'idle', isMobile() ? CONFIG.VIDEO.idleMobile : CONFIG.VIDEO.idle);
      playQuietly(idle);
      // Only run the loop while the hero is on screen
      if (hasIO) new IntersectionObserver(([en]) => { if (en.isIntersecting) playQuietly(idle); else idle.pause(); }).observe(heroEl);
    }
    try { sessionStorage.setItem('lo-intro', '1'); } catch (err) { /* private mode */ }
    if (!animate) { heroEl.classList.add('hero--in'); return; }

    const { gsap } = window;
    const skipIntro = root.classList.contains('intro-skip');
    gsap.set('.hero__copy > :not(.hero__title)', { y: 22 });
    gsap.timeline({ delay: skipIntro ? 0.15 : 1.25, defaults: { ease: 'power4.out' }, onComplete: () => heroEl.classList.add('hero--in') })
      .from('.hero__media', { scale: 1.06, duration: 1.8, ease: 'power3.out' }, 0)
      .from('.nav__pill', { y: -26, autoAlpha: 0, duration: 0.9 }, 0.1)
      .to('.hero__title .line > span', { y: 0, duration: 1.15, stagger: 0.1 }, 0.15)
      .to('.hero__copy > :not(.hero__title)', { opacity: 1, y: 0, duration: 0.85, stagger: 0.08 }, 0.45);
  })();

  /* ---- Transformation film: plays by itself when it comes into view -------- */
  (function growFilm() {
    const sec = $('[data-grow]');
    if (!sec) return;
    const film = $('.grow__film', sec);
    const poster = $('.grow__poster', sec);
    const steps = $$('.grow__step', sec);
    const bar = $('.grow__bar span', sec);
    const replay = $('.grow__replay', sec);
    const marks = CONFIG.FILM_STEPS;
    const setStep = (i) => steps.forEach((s, n) => { s.classList.toggle('is-active', n === i); s.classList.toggle('is-done', n < i); });

    if (reduce || !film || !hasIO) {
      // No motion: show the finished garden with every stage readable
      if (poster && poster.dataset.end) poster.src = poster.dataset.end;
      steps.forEach((s) => s.classList.add('is-active'));
      return;
    }

    let loaded = false, inView = false, holdTimer = 0;
    const load = () => {
      if (loaded) return;
      loaded = true;
      setVideoSource(film, 'film', isMobile() ? CONFIG.VIDEO.filmMobile : CONFIG.VIDEO.film);
    };
    const seekTo = (t) => {
      if (film.readyState >= 1) film.currentTime = t;
      else film.addEventListener('loadedmetadata', () => { film.currentTime = t; }, { once: true });
    };
    const restart = () => { clearTimeout(holdTimer); if (replay) replay.hidden = true; seekTo(0); setStep(0); playQuietly(film); };

    film.addEventListener('playing', () => film.classList.add('is-on'));
    film.addEventListener('timeupdate', () => {
      const t = film.currentTime;
      let i = 0;
      marks.forEach((m, n) => { if (t >= m) i = n; });
      setStep(i);
      if (bar) bar.style.transform = `scaleX(${clamp(t / (film.duration || 10), 0, 1)})`;
    });
    film.addEventListener('ended', () => {
      if (replay) replay.hidden = false;
      holdTimer = setTimeout(() => { if (inView) restart(); }, 6000); // hold on the finished garden, then go again
    });
    if (replay) replay.addEventListener('click', () => { restart(); track('film_replay'); });
    steps.forEach((s, n) => {
      const btn = $('button', s);
      if (btn) btn.addEventListener('click', () => { load(); clearTimeout(holdTimer); if (replay) replay.hidden = true; seekTo(marks[n] + 0.05); setStep(n); playQuietly(film); track('film_step', { step: n + 1 }); });
    });

    new IntersectionObserver(([en]) => { if (en.isIntersecting) load(); }, { rootMargin: '900px 0px' }).observe(sec);
    new IntersectionObserver(([en]) => {
      inView = en.isIntersecting;
      if (!inView) { film.pause(); return; }
      load();
      if (film.ended) restart(); else playQuietly(film);
    }, { threshold: 0.4 }).observe($('.grow__media', sec) || sec); // start when the film itself is on screen
  })();

  /* ---- One-off reveals as sections arrive ---------------------------------- */
  if (animate) {
    const { gsap, ScrollTrigger } = window;

    ScrollTrigger.batch('[data-reveal]', {
      start: 'top 90%', once: true,
      onEnter: (batch) => gsap.to(batch, { opacity: 1, y: 0, duration: 0.9, ease: 'power3.out', stagger: 0.08, overwrite: true })
    });

    $$('[data-split]').forEach((el) => {
      gsap.to($$('.w > span', el), {
        y: 0, duration: 1, ease: 'power4.out', stagger: 0.04,
        scrollTrigger: { trigger: el, start: 'top 88%', once: true }
      });
    });

    $$('[data-count]').forEach((el) => {
      const end = Number(el.dataset.count);
      const pre = el.dataset.prefix || '';
      const suf = el.dataset.suffix || '';
      const obj = { v: end === 0 ? 99 : 0 };
      const render = () => { el.textContent = pre + Math.round(obj.v) + suf; };
      ScrollTrigger.create({
        trigger: el, start: 'top 92%', once: true,
        onEnter: () => gsap.to(obj, { v: end, duration: 1.6, ease: 'power2.out', onUpdate: render })
      });
    });

    // Process line draws once, lighting each step in turn
    const stepEls = $$('.step');
    const fill = $('.steps__line span');
    if (fill && stepEls.length) {
      ScrollTrigger.create({
        trigger: '.steps', start: 'top 75%', once: true,
        onEnter: () => {
          gsap.to(fill, { [isMobile() ? 'scaleY' : 'scaleX']: 1, duration: 1.8, ease: 'power2.inOut' });
          stepEls.forEach((s, i) => gsap.delayedCall(i * 0.45, () => s.classList.add('is-lit')));
        }
      });
    }
  } else {
    $$('.step').forEach((s) => s.classList.add('is-lit'));
  }

  /* ---- Work gallery: native sideways scroll, drag and arrow buttons -------- */
  (function gallery() {
    const vp = $('[data-gallery]');
    const track_ = $('.work__track');
    const bar = $('.work__progress span');
    if (!vp || !track_) return;
    let barTick = false;
    const setBar = () => {
      barTick = false;
      const p = vp.scrollLeft / Math.max(1, vp.scrollWidth - vp.clientWidth);
      if (bar) bar.style.transform = `scaleX(${clamp(0.08 + p * 0.92, 0.08, 1)})`;
    };
    vp.addEventListener('scroll', () => { if (!barTick) { barTick = true; requestAnimationFrame(setBar); } }, { passive: true });
    $$('[data-gallery-nav]').forEach((btn) => btn.addEventListener('click', () => {
      vp.scrollBy({ left: Number(btn.dataset.galleryNav) * vp.clientWidth * 0.7, behavior: reduce ? 'auto' : 'smooth' });
    }));

    let dragged = false;
    if (finePointer) {
      let down = false, startX = 0, startLeft = 0;
      vp.addEventListener('pointerdown', (e) => { if (e.button !== 0) return; down = true; dragged = false; startX = e.clientX; startLeft = vp.scrollLeft; });
      window.addEventListener('pointermove', (e) => {
        if (!down) return;
        const dx = e.clientX - startX;
        if (Math.abs(dx) > 6) { dragged = true; vp.classList.add('is-dragging'); }
        if (dragged) vp.scrollLeft = startLeft - dx;
      });
      window.addEventListener('pointerup', () => { down = false; vp.classList.remove('is-dragging'); });
    }

    // Lightbox
    const box = $('.lightbox');
    if (!box || !box.showModal) return;
    const boxImg = $('img', box);
    const boxCap = $('p', box);
    track_.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-lightbox]');
      if (!btn) return;
      if (dragged) { dragged = false; return; }
      const img = $('img', btn);
      const cap = $('figcaption b', btn.parentElement);
      boxImg.src = img.currentSrc || img.src;
      boxImg.alt = img.alt;
      boxCap.textContent = cap ? cap.textContent : '';
      box.showModal();
    });
    box.addEventListener('click', (e) => { if (e.target === box || e.target.closest('.lightbox__close')) box.close(); });
  })();

  /* ---- FAQ: animated accordion -------------------------------------------- */
  $$('.qa').forEach((qa) => {
    const summary = $('summary', qa);
    const body = $('.qa__body', qa);
    if (!summary || !body || reduce || !body.animate) return;
    let anim = null;
    summary.addEventListener('click', (e) => {
      e.preventDefault();
      if (anim) anim.cancel();
      const opening = !qa.open;
      if (opening) qa.open = true;
      const h = body.scrollHeight;
      anim = body.animate(
        { height: opening ? ['0px', h + 'px'] : [h + 'px', '0px'], opacity: opening ? [0, 1] : [1, 0] },
        { duration: 380, easing: 'cubic-bezier(.22,.8,.2,1)' }
      );
      anim.onfinish = () => { if (!opening) qa.open = false; anim = null; if (window.ScrollTrigger) window.ScrollTrigger.refresh(); };
    });
  });

  /* ---- Mobile action bar --------------------------------------------------- */
  (function mobileBar() {
    const bar = $('[data-mbar]');
    const quote = $('#quote');
    if (!bar || !hasIO) return;
    let pastHero = false, nearQuote = false;
    const update = () => bar.classList.toggle('is-on', pastHero && !nearQuote);
    if (heroEl) new IntersectionObserver(([en]) => { pastHero = en.intersectionRatio < 0.5; update(); }, { threshold: [0.5] }).observe(heroEl);
    if (quote) new IntersectionObserver(([en]) => { nearQuote = en.isIntersecting; update(); }, { rootMargin: '0px 0px -30% 0px' }).observe(quote);
  })();

  /* ---- Quote form ---------------------------------------------------------- */
  const form = $('#quote-form');
  function preselectService(name) {
    if (!form) return;
    const box = $$('input[name="services"]', form).find((i) => i.value === name);
    if (box) box.checked = true;
    track('service_selected', { service: name });
  }

  if (form) {
    const steps = $$('.qf__step', form);
    const barFill = $('.qf__bar span', form);
    const barEl = $('.qf__bar', form);
    const nowEl = $('[data-step-now]', form);
    const done = $('.qf__done', form);
    let current = 1;

    const setError = (name, msg) => {
      const el = $(`[data-error="${name}"]`, form);
      if (el) el.textContent = msg || '';
      const input = form.elements[name];
      if (input && input.closest) {
        const field = input.closest('.field');
        if (field) field.classList.toggle('has-error', !!msg);
        if (input.setAttribute) input.setAttribute('aria-invalid', msg ? 'true' : 'false');
      }
      return !msg;
    };

    const validators = {
      1() {
        const any = $$('input[name="services"]:checked', form).length > 0;
        return setError('services', any ? '' : 'Please choose at least one option.');
      },
      2() {
        const input = form.elements.postcode;
        const raw = input.value.trim().toUpperCase().replace(/\s+/g, '');
        const ok = /^[A-Z]{1,2}\d[A-Z\d]?\d[A-Z]{2}$/.test(raw);
        if (ok) input.value = raw.slice(0, -3) + ' ' + raw.slice(-3);
        return setError('postcode', ok ? '' : 'Please enter a full UK postcode, e.g. B96 6SU.');
      },
      3() {
        const name = form.elements.name.value.trim();
        const phone = form.elements.phone.value.replace(/[^\d+]/g, '');
        const email = form.elements.email.value.trim();
        const a = setError('name', name.length >= 2 ? '' : 'Please tell us your name.');
        const b = setError('phone', /^\+?\d{10,13}$/.test(phone) ? '' : 'Please enter a phone number we can reach you on.');
        const c = setError('email', !email || /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) ? '' : 'That email address doesn\'t look right.');
        return a && b && c;
      }
    };

    const show = (n) => {
      current = n;
      steps.forEach((s) => { const on = Number(s.dataset.step) === n; s.hidden = !on; s.classList.toggle('is-active', on); });
      if (barFill) barFill.style.transform = `scaleX(${n / 3})`;
      if (barEl) barEl.setAttribute('aria-valuenow', String(n));
      if (nowEl) nowEl.textContent = String(n);
      const active = steps[n - 1];
      if (active && window.gsap && !reduce) window.gsap.fromTo(active, { opacity: 0, x: 18 }, { opacity: 1, x: 0, duration: 0.45, ease: 'power3.out' });
      const first = active && $('input:not([type="checkbox"]):not([type="radio"]), textarea', active);
      if (first && n > 1) first.focus({ preventScroll: true });
      if (window.ScrollTrigger) window.ScrollTrigger.refresh();
    };

    form.addEventListener('click', (e) => {
      if (e.target.closest('[data-next]')) {
        if (validators[current]()) { track('quote_step_complete', { step: current }); show(current + 1); }
      } else if (e.target.closest('[data-back]')) {
        show(current - 1);
      }
    });
    form.addEventListener('input', (e) => { if (e.target.name) setError(e.target.name, ''); });
    form.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && e.target.tagName === 'INPUT' && current < 3) { e.preventDefault(); if (validators[current]()) show(current + 1); }
    });

    const finish = (title, text) => {
      steps.forEach((s) => { s.hidden = true; });
      $('.qf__head', form).hidden = true;
      $('[data-done-title]', form).textContent = title;
      $('[data-done-text]', form).textContent = text;
      done.hidden = false;
      done.focus({ preventScroll: true });
      if (window.ScrollTrigger) window.ScrollTrigger.refresh();
    };

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!validators[3]()) return;
      if (form.elements.company.value) return; // honeypot
      const data = {
        services: $$('input[name="services"]:checked', form).map((i) => i.value),
        postcode: form.elements.postcode.value.trim(),
        details: form.elements.details.value.trim(),
        timing: form.elements.timing.value,
        name: form.elements.name.value.trim(),
        phone: form.elements.phone.value.trim(),
        email: form.elements.email.value.trim(),
        page: location.href,
        submittedAt: new Date().toISOString()
      };
      const first = data.name.split(' ')[0];
      const btn = $('button[type="submit"]', form);
      btn.disabled = true;
      btn.textContent = 'Sending…';

      if (CONFIG.PREVIEW) {
        track('quote_submitted_preview', { services: data.services, timing: data.timing });
        finish(`Thanks, ${first} — that's the full journey.`, 'This is a preview build, so nothing was sent. On the live site this request goes straight to the Landoscaping team.');
        return;
      }

      if (CONFIG.FORM_ENDPOINT) {
        try {
          const res = await fetch(CONFIG.FORM_ENDPOINT, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(data) });
          if (!res.ok) throw new Error(String(res.status));
          track('quote_submitted', { services: data.services, timing: data.timing });
          finish(`Thank you, ${first} — request received.`, 'We\'ll be in touch shortly to arrange your free visit.');
        } catch (err) {
          btn.disabled = false;
          btn.textContent = 'Request my free quote';
          setError('email', `Sorry, something went wrong sending that. Please try again or call ${CONFIG.PHONE_DISPLAY}.`);
        }
        return;
      }

      // No endpoint configured yet: hand the request to the visitor's email app.
      const body = [
        `Name: ${data.name}`, `Phone: ${data.phone}`, data.email && `Email: ${data.email}`,
        `Postcode: ${data.postcode}`, `Services: ${data.services.join(', ')}`, `Timing: ${data.timing}`,
        data.details && `\nDetails:\n${data.details}`
      ].filter(Boolean).join('\n');
      const href = `mailto:${CONFIG.EMAIL}?subject=${encodeURIComponent('Quote request — ' + data.services[0])}&body=${encodeURIComponent(body)}`;
      track('quote_submitted_mailto', { services: data.services, timing: data.timing });
      finish(`Nearly there, ${first}.`, `Your email app should have opened with your request ready to send. If it didn't, call us on ${CONFIG.PHONE_DISPLAY}.`);
      window.location.href = href;
    });
  }
})();
