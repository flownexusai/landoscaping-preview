/* ==========================================================================
   Landoscaping UK Ltd — interactions
   Progressive enhancement: the page is fully usable without any of this.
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
      film: 'assets/video/hero-film.mp4',
      filmMobile: 'assets/video/hero-film-m.mp4',
      idle: 'assets/video/hero-idle.mp4',
      idleMobile: 'assets/video/hero-idle-m.mp4'
    }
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

  clearTimeout(window.__animGuard);
  root.classList.toggle('anim', animate); // re-arm if the safety net fired on a slow connection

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
  const heroEl = $('[data-hero]');
  const onScrollNav = () => {
    const y = window.scrollY;
    const pastHero = heroEl ? y > heroEl.offsetTop + heroEl.offsetHeight - window.innerHeight * 0.5 : y > 400;
    const down = y > lastY + 4;
    const up = y < lastY - 4;
    if (nav) {
      const menuOpen = sheet && !sheet.hidden;
      if (pastHero && down && !menuOpen) nav.classList.add('nav--hidden');
      else if (up || !pastHero || menuOpen) nav.classList.remove('nav--hidden');
    }
    lastY = y;
  };
  window.addEventListener('scroll', onScrollNav, { passive: true });

  /* ---- Smooth scrolling (desktop only) ------------------------------------ */
  let lenis = null;
  const isSafari = /^((?!chrome|chromium|android|crios|fxios|edg).)*safari/i.test(navigator.userAgent);
  let framed = false;
  try { framed = window.self !== window.top; } catch (err) { framed = true; }
  if (animate && finePointer && window.Lenis && !isSafari && !framed) {
    lenis = new window.Lenis({ duration: 1.05, smoothWheel: true });
    lenis.on('scroll', window.ScrollTrigger.update);
    window.gsap.ticker.add((t) => lenis.raf(t * 1000));
    window.gsap.ticker.lagSmoothing(0);
  }
  const scrollToTarget = (target) => {
    if (lenis) lenis.scrollTo(target, { duration: 1.3 });
    else if (typeof target === 'number') window.scrollTo({ top: target, behavior: reduce ? 'auto' : 'smooth' });
    else target.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
  };
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="#"]');
    if (!a) return;
    const id = a.getAttribute('href');
    if (id.length < 2) return;
    const target = id === '#top' ? 0 : $(id);
    if (target === null) return;
    e.preventDefault();
    setMenu(false);
    if (a.dataset.service) preselectService(a.dataset.service);
    scrollToTarget(target);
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
      const text = node.textContent;
      text.split(/(\s+)/).forEach((bit) => {
        if (!bit) return;
        if (/^\s+$/.test(bit)) frag.appendChild(document.createTextNode(' '));
        else { const w = wrapWord(bit, em); w.setAttribute('aria-hidden', 'true'); frag.appendChild(w); }
      });
    });
    el.textContent = '';
    el.appendChild(frag);
  });

  /* ---- Drifting particles (dandelion seeds / soft pollen) ------------------ */
  function particles(canvas, { count, kind }) {
    if (!canvas || reduce) return;
    const ctx = canvas.getContext('2d');
    let w = 0, h = 0, dpr = 1, running = false, raf = 0, items = [];
    const rand = (a, b) => a + Math.random() * (b - a);
    const spawn = (anywhere) => ({
      x: anywhere ? rand(0, w) : -30,
      y: kind === 'seed' ? rand(h * 0.12, h * 0.62) : rand(0, h),
      vx: kind === 'seed' ? rand(0.18, 0.5) : rand(-0.12, 0.12),
      vy: kind === 'seed' ? rand(-0.08, 0.05) : rand(-0.22, -0.05),
      s: kind === 'seed' ? rand(0.7, 1.25) : rand(1, 3.2),
      a: rand(0, Math.PI * 2),
      va: rand(0.004, 0.014),
      o: kind === 'seed' ? rand(0.55, 0.95) : rand(0.25, 0.8)
    });
    const size = () => {
      const r = canvas.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      w = r.width; h = r.height;
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    const drawSeed = (p) => {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(Math.sin(p.a) * 0.35 + 0.5);
      ctx.scale(p.s, p.s);
      ctx.globalAlpha = p.o;
      ctx.strokeStyle = 'rgba(70, 80, 60, .55)';
      ctx.lineWidth = 0.7;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, 11); ctx.stroke();
      ctx.fillStyle = 'rgba(95, 80, 55, .7)';
      ctx.beginPath(); ctx.ellipse(0, 12, 0.9, 1.8, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, .95)';
      ctx.lineWidth = 0.55;
      for (let i = 0; i < 9; i++) {
        const ang = -Math.PI + (i / 8) * Math.PI;
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(ang) * 7, Math.sin(ang) * 6); ctx.stroke();
      }
      ctx.restore();
    };
    const drawPollen = (p) => {
      ctx.globalAlpha = p.o * (0.55 + 0.45 * Math.sin(p.a * 3));
      const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.s * 3.2);
      g.addColorStop(0, 'rgba(225, 255, 160, .95)');
      g.addColorStop(1, 'rgba(225, 255, 160, 0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.s * 3.2, 0, Math.PI * 2); ctx.fill();
    };
    const tick = () => {
      if (canvas.style.visibility === 'hidden') { if (running) raf = requestAnimationFrame(tick); return; }
      ctx.clearRect(0, 0, w, h);
      for (let i = 0; i < items.length; i++) {
        const p = items[i];
        p.a += p.va;
        p.x += p.vx + Math.sin(p.a) * 0.12;
        p.y += p.vy + Math.cos(p.a * 1.3) * 0.1;
        if (p.x > w + 30 || p.y < -30 || p.y > h + 30 || p.x < -40) {
          const fresh = spawn(false);
          if (kind !== 'seed') { fresh.x = rand(0, w); fresh.y = h + 20; }
          items[i] = fresh;
          continue;
        }
        (kind === 'seed' ? drawSeed : drawPollen)(p);
      }
      ctx.globalAlpha = 1;
      if (running) raf = requestAnimationFrame(tick);
    };
    size();
    items = Array.from({ length: isMobile() ? Math.ceil(count * 0.6) : count }, () => spawn(true));
    window.addEventListener('resize', size);
    new IntersectionObserver(([entry]) => {
      running = entry.isIntersecting;
      cancelAnimationFrame(raf);
      if (running) raf = requestAnimationFrame(tick);
    }).observe(canvas);
  }
  particles($('.hero__seeds'), { count: 9, kind: 'seed' });
  particles($('.why__petals'), { count: 34, kind: 'pollen' });

  /* ---- Hero: idle loop + scroll-scrubbed transformation film -------------- */
  (function heroFilm() {
    if (!heroEl) return;
    const film = $('.hero__film');
    const idle = $('.hero__idle');
    const state = { p: 0, cur: 0, last: -1, ready: false };

    if (!reduce && idle) {
      const idleInline = inlineUrl('idle');
      if (idleInline) idle.addEventListener('error', () => { idle.src = 'data:video/mp4;base64,' + inlineMedia.idle; idle.play().catch(() => {}); }, { once: true });
      idle.src = idleInline || (isMobile() ? CONFIG.VIDEO.idleMobile : CONFIG.VIDEO.idle);
      idle.addEventListener('playing', () => { if (state.p < 0.015) idle.classList.add('is-on'); }, { once: true });
      idle.play().catch(() => {});
    }
    if (!animate || !film) { heroEl.classList.add('hero--in'); return; }

    // Load the film as a Blob so every frame is seekable instantly, in both directions.
    const filmUrl = () => (isMobile() ? CONFIG.VIDEO.filmMobile : CONFIG.VIDEO.film);
    const attachFilm = (src, isBlob) => {
      film.addEventListener('loadeddata', () => {
        if (state.ready) return;
        state.ready = true;
        film.classList.add('is-ready');
        const pr = film.play();
        if (pr && pr.then) pr.then(() => { film.pause(); state.last = -1; }).catch(() => {});
        else film.pause();
      }, { once: true });
      // If a host refuses blob: media, fall back to streaming the file directly.
      if (isBlob) film.addEventListener('error', () => attachFilm(filmUrl(), false), { once: true });
      film.preload = 'auto';
      film.src = src;
      film.load();
    };
    const loadFilm = () => {
      const inline = inlineUrl('film');
      if (inline) {
        film.addEventListener('error', () => attachFilm('data:video/mp4;base64,' + inlineMedia.film, false), { once: true });
        attachFilm(inline, false);
        return Promise.resolve();
      }
      return fetchFilm();
    };
    const fetchFilm = () => fetch(filmUrl())
      .then((r) => { if (!r.ok) throw new Error('film ' + r.status); return r.blob(); })
      .then((blob) => attachFilm(URL.createObjectURL(blob), true))
      .catch(() => attachFilm(filmUrl(), false));
    let filmRequested = false;
    const requestFilm = () => { if (filmRequested) return; filmRequested = true; loadFilm(); };
    ['scroll', 'wheel', 'touchstart', 'keydown'].forEach((ev) => window.addEventListener(ev, requestFilm, { once: true, passive: true }));

    // iOS only decodes frames after a user gesture has touched the element.
    const prime = () => { const pr = film.play(); if (pr && pr.then) pr.then(() => film.pause()).catch(() => {}); };
    window.addEventListener('touchstart', prime, { once: true, passive: true });

    const { gsap, ScrollTrigger } = window;
    gsap.registerPlugin(ScrollTrigger);

    const setIdle = (on) => {
      if (!idle) return;
      idle.classList.toggle('is-on', on);
      if (on) idle.play().catch(() => {}); else setTimeout(() => { if (!idle.classList.contains('is-on')) idle.pause(); }, 500);
    };

    const chapters = $$('.chapter');
    const tl = gsap.timeline({
      defaults: { ease: 'power2.out' },
      scrollTrigger: {
        trigger: heroEl, start: 'top top', end: 'bottom bottom', scrub: 0.5,
        onUpdate(self) {
          state.p = self.progress;
          const scrolled = self.progress > 0.012;
          if (scrolled !== heroEl.classList.contains('hero--scrolled')) {
            heroEl.classList.toggle('hero--scrolled', scrolled);
            setIdle(!scrolled);
          }
        }
      }
    });
    tl.to('.hero__copy', { autoAlpha: 0, y: -46, duration: 0.08, ease: 'power1.in' }, 0.012)
      .to('.hero__seeds', { autoAlpha: 0, duration: 0.1 }, 0.08)
      .to('.hero__rail', { autoAlpha: 1, duration: 0.04 }, 0.08)
      .fromTo('.hero__rail-fill', { scaleX: 0 }, { scaleX: 1, duration: 0.84, ease: 'none' }, 0.08);
    const windows = [[0.12, 0.36], [0.44, 0.66], [0.74, null]];
    chapters.forEach((ch, i) => {
      const [a, b] = windows[i] || [0, null];
      tl.fromTo(ch, { autoAlpha: 0, y: 44 }, { autoAlpha: 1, y: 0, duration: 0.075 }, a);
      if (b !== null) tl.to(ch, { autoAlpha: 0, y: -40, duration: 0.06, ease: 'power1.in' }, b);
    });
    tl.set({}, {}, 1);

    gsap.ticker.add(() => {
      if (!state.ready || !film.duration) return;
      const target = clamp((state.p - 0.05) / 0.85, 0, 1) * (film.duration - 0.05);
      state.cur += (target - state.cur) * 0.16;
      if (Math.abs(state.cur - state.last) > 1 / 48 && !film.seeking) {
        film.currentTime = state.cur;
        state.last = state.cur;
      }
    });

    // Entrance
    const skipIntro = root.classList.contains('intro-skip');
    try { sessionStorage.setItem('lo-intro', '1'); } catch (err) { /* private mode */ }
    gsap.set('.hero__copy > :not(.hero__title)', { y: 22 });
    gsap.timeline({ delay: skipIntro ? 0.15 : 1.25, defaults: { ease: 'power4.out' }, onComplete: () => { heroEl.classList.add('hero--in'); requestFilm(); } })
      .from('.hero__media', { scale: 1.07, duration: 1.8, ease: 'power3.out' }, 0)
      .from('.nav__pill', { y: -26, autoAlpha: 0, duration: 0.9 }, 0.1)
      .to('.hero__title .line > span', { y: 0, duration: 1.15, stagger: 0.1 }, 0.15)
      .to('.hero__copy > :not(.hero__title)', { opacity: 1, y: 0, duration: 0.85, stagger: 0.08 }, 0.45);

    // Gentle pointer parallax on the hero object
    if (finePointer) {
      const media = $('.hero__media');
      const qx = gsap.quickTo(media, 'x', { duration: 1.2, ease: 'power3.out' });
      const qy = gsap.quickTo(media, 'y', { duration: 1.2, ease: 'power3.out' });
      gsap.set(media, { scale: 1.025, transformOrigin: '50% 100%' });
      heroEl.addEventListener('pointermove', (e) => {
        qx((e.clientX / window.innerWidth - 0.5) * -16);
        qy((e.clientY / window.innerHeight - 0.5) * -8);
      });
    }
  })();

  /* ---- Scroll reveals, counters, parallax --------------------------------- */
  if (animate) {
    const { gsap, ScrollTrigger } = window;

    ScrollTrigger.batch('[data-reveal]', {
      start: 'top 90%', once: true,
      onEnter: (batch) => gsap.to(batch, { opacity: 1, y: 0, duration: 1, ease: 'power3.out', stagger: 0.09, overwrite: true })
    });

    $$('[data-split]').forEach((el) => {
      gsap.to($$('.w > span', el), {
        y: 0, duration: 1.05, ease: 'power4.out', stagger: 0.045,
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

    $$('[data-parallax]').forEach((img) => {
      const amt = Number(img.dataset.parallax) * 100;
      gsap.fromTo(img, { yPercent: -amt / 2 }, { yPercent: amt / 2, ease: 'none', scrollTrigger: { trigger: img.parentElement, start: 'top bottom', end: 'bottom top', scrub: true } });
    });

    // Process line + lit steps
    const steps = $$('.step');
    const fill = $('.steps__line span');
    if (fill && steps.length) {
      const vertical = isMobile();
      gsap.to(fill, {
        [vertical ? 'scaleY' : 'scaleX']: 1, ease: 'none',
        scrollTrigger: {
          trigger: '.steps', start: 'top 72%', end: vertical ? 'bottom 60%' : 'top 30%', scrub: 0.6,
          onUpdate(self) { steps.forEach((s, i) => s.classList.toggle('is-lit', self.progress >= i / steps.length - 0.01)); }
        }
      });
    }

    // Magnetic buttons
    if (finePointer) {
      $$('[data-magnetic]').forEach((el) => {
        const qx = gsap.quickTo(el, 'x', { duration: 0.5, ease: 'power3.out' });
        const qy = gsap.quickTo(el, 'y', { duration: 0.5, ease: 'power3.out' });
        el.addEventListener('pointermove', (e) => {
          const r = el.getBoundingClientRect();
          qx((e.clientX - r.left - r.width / 2) * 0.22);
          qy((e.clientY - r.top - r.height / 2) * 0.3);
        });
        el.addEventListener('pointerleave', () => { qx(0); qy(0); });
      });
    }
  } else {
    $$('.step').forEach((s) => s.classList.add('is-lit'));
  }

  /* ---- Work gallery: pinned horizontal scroll on desktop, swipe elsewhere -- */
  (function gallery() {
    const vp = $('[data-gallery]');
    const track = $('.work__track');
    const bar = $('.work__progress span');
    if (!vp || !track) return;
    const setBar = (p) => { if (bar) bar.style.transform = `scaleX(${clamp(0.08 + p * 0.92, 0.08, 1)})`; };
    let dragged = false;

    if (animate && finePointer && window.innerWidth >= 1024) {
      const { gsap } = window;
      vp.style.overflow = 'hidden';
      vp.style.cursor = 'default';
      vp.removeAttribute('tabindex');
      const dist = () => Math.max(0, track.scrollWidth - window.innerWidth);
      gsap.to(track, {
        x: () => -dist(), ease: 'none',
        scrollTrigger: {
          trigger: '.work__pin', start: 'center center', end: () => '+=' + dist() * 0.6, pin: true, scrub: 0.7,
          invalidateOnRefresh: true, anticipatePin: 1,
          onUpdate: (self) => setBar(self.progress)
        }
      });
    } else {
      vp.addEventListener('scroll', () => setBar(vp.scrollLeft / Math.max(1, vp.scrollWidth - vp.clientWidth)), { passive: true });
      if (finePointer) {
        let down = false, startX = 0, startLeft = 0;
        vp.addEventListener('pointerdown', (e) => { down = true; dragged = false; startX = e.clientX; startLeft = vp.scrollLeft; });
        window.addEventListener('pointermove', (e) => {
          if (!down) return;
          const dx = e.clientX - startX;
          if (Math.abs(dx) > 6) { dragged = true; vp.classList.add('is-dragging'); }
          vp.scrollLeft = startLeft - dx;
        });
        window.addEventListener('pointerup', () => { down = false; vp.classList.remove('is-dragging'); });
      }
    }

    // Lightbox
    const box = $('.lightbox');
    if (!box || !box.showModal) return;
    const boxImg = $('img', box);
    const boxCap = $('p', box);
    track.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-lightbox]');
      if (!btn) return;
      if (dragged) { dragged = false; return; }
      const img = $('img', btn);
      const cap = $('figcaption b', btn.parentElement);
      boxImg.src = img.currentSrc || img.src;
      boxImg.alt = img.alt;
      boxCap.textContent = cap ? cap.textContent : '';
      box.showModal();
      if (lenis) lenis.stop();
    });
    box.addEventListener('click', (e) => { if (e.target === box || e.target.closest('.lightbox__close')) box.close(); });
    box.addEventListener('close', () => { if (lenis) lenis.start(); });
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
        { duration: 420, easing: 'cubic-bezier(.22,.8,.2,1)' }
      );
      if (!opening) qa.classList.add('is-closing');
      anim.onfinish = () => { if (!opening) qa.open = false; qa.classList.remove('is-closing'); anim = null; };
      if (window.ScrollTrigger) setTimeout(() => window.ScrollTrigger.refresh(), 460);
    });
  });

  /* ---- Mobile action bar --------------------------------------------------- */
  (function mobileBar() {
    const bar = $('[data-mbar]');
    const quote = $('#quote');
    if (!bar) return;
    let nearQuote = false;
    const update = () => bar.classList.toggle('is-on', window.scrollY > window.innerHeight * 0.5 && !nearQuote);
    if (quote && 'IntersectionObserver' in window) {
      new IntersectionObserver(([en]) => { nearQuote = en.isIntersecting; update(); }, { rootMargin: '0px 0px -30% 0px' }).observe(quote);
    }
    window.addEventListener('scroll', update, { passive: true });
    update();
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
