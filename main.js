/* ==========================================================
   REVE: main.js
   Works without GSAP or Lenis (the page simply shows plainly).
   Respects the device reduce-motion setting.
   ========================================================== */
(() => {
  'use strict';

  const root = document.documentElement;
  const $ = (sel, ctx = document) => ctx.querySelector(sel);
  const $$ = (sel, ctx = document) => Array.from(ctx.querySelectorAll(sel));

  const reduceMQ = window.matchMedia('(prefers-reduced-motion: reduce)');
  const fineMQ = window.matchMedia('(hover: hover) and (pointer: fine)');
  const desktopMQ = window.matchMedia('(min-width: 900px)');

  /* ---------- Motion preference ----------
     Follows the device's reduce-motion setting. (The old "Pause motion"
     switch has been removed, so clear any choice saved by it.) */
  localStorage.removeItem('reve-motion');
  const motionOn = !reduceMQ.matches;
  const hasGSAP = typeof window.gsap !== 'undefined' && typeof window.ScrollTrigger !== 'undefined';
  const animate = motionOn && hasGSAP;

  if (animate) {
    gsap.registerPlugin(ScrollTrigger);
    root.classList.add('has-gsap');
  }
  if (!motionOn) root.classList.add('motion-paused');
  if (fineMQ.matches) root.classList.add('has-cursor');

  /* ---------- Smooth scrolling (Lenis) ---------- */
  let lenis = null;
  if (animate && typeof window.Lenis !== 'undefined') {
    root.classList.add('lenis');
    lenis = new Lenis({ duration: 1.3, smoothWheel: true });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add((time) => lenis.raf(time * 1000));
    gsap.ticker.lagSmoothing(0);
  }

  /* ---------- Heading split: word-by-word slide-up ---------- */
  function splitWords(el) {
    const inners = [];
    const nodes = Array.from(el.childNodes);
    el.textContent = '';
    const wrapWord = (content) => {
      const word = document.createElement('span');
      word.className = 'word';
      const inner = document.createElement('span');
      inner.className = 'inner';
      if (typeof content === 'string') inner.textContent = content;
      else inner.appendChild(content);
      word.appendChild(inner);
      inners.push(inner);
      return word;
    };
    nodes.forEach((node) => {
      if (node.nodeType === Node.TEXT_NODE) {
        node.textContent.split(/(\s+)/).forEach((token) => {
          if (!token) return;
          if (/^\s+$/.test(token)) el.appendChild(document.createTextNode(' '));
          else el.appendChild(wrapWord(token));
        });
      } else {
        el.appendChild(wrapWord(node)); // keeps the handwritten accent word whole
      }
    });
    return inners;
  }

  /* ---------- Letters: one span per character (for the hero tagline) ---------- */
  function splitChars(el) {
    const text = el.textContent;
    const srCopy = document.createElement('span');
    srCopy.className = 'sr-only';
    srCopy.textContent = text;
    el.textContent = '';
    el.appendChild(srCopy);
    const chars = Array.from(text).map((c) => {
      const span = document.createElement('span');
      span.className = 'ch';
      span.setAttribute('aria-hidden', 'true');
      span.textContent = c === ' ' ? ' ' : c;
      el.appendChild(span);
      return span;
    });
    return chars;
  }

  /* ---------- Scroll-tied text: wrap each word so it can light up on scroll ---------- */
  function wrapWords(el) {
    const spans = [];
    const walk = (node) => {
      Array.from(node.childNodes).forEach((child) => {
        if (child.nodeType === Node.TEXT_NODE) {
          const frag = document.createDocumentFragment();
          child.textContent.split(/(\s+)/).forEach((token) => {
            if (!token) return;
            if (/^\s+$/.test(token)) {
              frag.appendChild(document.createTextNode(' '));
            } else {
              const span = document.createElement('span');
              span.className = 'scrub-word';
              span.textContent = token;
              frag.appendChild(span);
              spans.push(span);
            }
          });
          node.replaceChild(frag, child);
        } else if (child.nodeType === Node.ELEMENT_NODE) {
          walk(child);
        }
      });
    };
    walk(el);
    return spans;
  }

  /* ---------- Intro: "Dream reveal" (once per visit) ---------- */
  const intro = $('#intro');
  let heroStarted = false;
  let agencyChars = [];

  function startHero() {
    if (heroStarted) return;
    heroStarted = true;
    startTyping();
    if (animate) {
      if (agencyChars.length) {
        gsap.fromTo(agencyChars, { opacity: 0, y: 26, filter: 'blur(8px)' },
          { opacity: 1, y: 0, filter: 'blur(0px)', duration: 0.9, ease: 'power3.out', stagger: 0.035, delay: 0.8, clearProps: 'all' });
      }
      gsap.from('.hero-logo img', { opacity: 0, filter: 'blur(22px)', y: 30, duration: 1.8, ease: 'power3.out', clearProps: 'all' });
      gsap.from(['.hero-tagline', '.hero-type', '.hero-actions'], {
        opacity: 0, y: 20, stagger: 0.15, delay: 0.5, duration: 1, ease: 'power3.out', clearProps: 'all'
      });
    }
  }

  function finishIntro() {
    if (!intro || intro.classList.contains('is-done')) return;
    intro.classList.add('is-done');
    sessionStorage.setItem('reve-intro-seen', '1');
    setTimeout(() => intro.remove(), 700);
    startHero();
  }

  if (intro) {
    const seen = sessionStorage.getItem('reve-intro-seen') === '1';
    if (!motionOn || seen) {
      intro.remove();
    } else {
      setTimeout(finishIntro, 2300); // total intro under 2.5 seconds
      $('#intro-skip').addEventListener('click', finishIntro);
    }
  }
  /* ---------- Hero typed line ---------- */
  const phrases = [
    'to go viral',
    'to fill your cafe',
    'to sell that flat',
    'to build your gym',
    'to become a personal brand'
  ];
  let typingStarted = false;
  function startTyping() {
    const el = $('#typed');
    if (!el || typingStarted || !animate) return;
    typingStarted = true;
    let p = 0, i = 0, deleting = false;
    el.textContent = '';
    const tick = () => {
      const word = phrases[p];
      if (!deleting) {
        i++;
        el.textContent = word.slice(0, i);
        if (i === word.length) { deleting = true; return setTimeout(tick, 1000); }
        return setTimeout(tick, 32 + Math.random() * 18);
      }
      i--;
      el.textContent = word.slice(0, i);
      if (i === 0) { deleting = false; p = (p + 1) % phrases.length; return setTimeout(tick, 180); }
      return setTimeout(tick, 16);
    };
    tick();
  }

  /* ---------- Header: hides on scroll down, shows on scroll up ---------- */
  const header = $('#site-header');
  const menu = $('#menu');
  const menuBtn = $('#menu-toggle');
  let lastY = window.scrollY;
  let ticking = false;
  let menuOpen = false;

  window.addEventListener('scroll', () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      const y = window.scrollY;
      header.classList.toggle('is-scrolled', y > 10);
      if (!menuOpen) {
        if (y > lastY && y > 220) header.classList.add('is-hidden');
        else if (y < lastY) header.classList.remove('is-hidden');
      }
      lastY = y;
      ticking = false;
    });
  }, { passive: true });

  /* ---------- Full-screen menu ---------- */
  function setMenu(open) {
    menuOpen = open;
    menu.classList.toggle('is-open', open);
    header.classList.toggle('menu-open', open);
    header.classList.remove('is-hidden');
    menuBtn.setAttribute('aria-expanded', String(open));
    menuBtn.querySelector('.menu-toggle-text').textContent = open ? 'Close' : 'Menu';
    document.body.style.overflow = open ? 'hidden' : '';
    if (open) {
      const first = menu.querySelector('a');
      if (first) first.focus();
    } else {
      menuBtn.focus({ preventScroll: true });
    }
  }
  menuBtn.addEventListener('click', () => setMenu(!menuOpen));
  menu.addEventListener('click', (e) => { if (e.target.closest('a')) setMenu(false); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && menuOpen) setMenu(false); });

  /* ---------- Custom cursor (fine pointers only) ---------- */
  if (fineMQ.matches) {
    const dot = $('.cursor-dot');
    const ring = $('.cursor-ring');
    const label = $('.cursor-label');
    let mx = window.innerWidth / 2, my = window.innerHeight / 2;
    let rx = mx, ry = my;

    window.addEventListener('pointermove', (e) => {
      mx = e.clientX; my = e.clientY;
      dot.style.transform = `translate3d(${mx}px, ${my}px, 0)`;
    }, { passive: true });

    const followRing = () => {
      if (motionOn) { rx += (mx - rx) * 0.18; ry += (my - ry) * 0.18; }
      else { rx = mx; ry = my; }
      ring.style.transform = `translate3d(${rx}px, ${ry}px, 0)`;
      requestAnimationFrame(followRing);
    };
    followRing();

    document.addEventListener('pointerover', (e) => {
      const target = e.target.closest('[data-cursor]');
      ring.classList.toggle('is-hover', Boolean(target));
      label.textContent = target ? target.dataset.cursor : '';
    });
  }

  /* ---------- GSAP scenes ---------- */
  if (animate) {
    // Headings: slide up from behind a line, word by word
    $$('[data-split]').forEach((el) => {
      const inners = splitWords(el);
      gsap.from(inners, {
        yPercent: 110, duration: 1.1, ease: 'power4.out', stagger: 0.06,
        scrollTrigger: { trigger: el, start: 'top 88%', once: true }
      });
    });

    // Soft reveal for cards, steps and tiles. Siblings in the same grid enter one after another.
    const revealGroups = new Map();
    // On desktop the brand tiles have their own animation (set below), so skip the generic one
    $$(desktopMQ.matches ? '[data-reveal]:not(.brand-tile)' : '[data-reveal]').forEach((el) => {
      const key = el.parentElement;
      if (!revealGroups.has(key)) revealGroups.set(key, []);
      revealGroups.get(key).push(el);
    });
    revealGroups.forEach((items, parent) => {
      const grouped = items.length > 1;
      gsap.from(items, {
        opacity: 0, y: 40, duration: 1, ease: 'power3.out', clearProps: 'all',
        stagger: grouped ? 0.12 : 0,
        scrollTrigger: { trigger: grouped ? parent : items[0], start: 'top 90%', once: true }
      });
    });

    // Hero tagline: split into letters so they can rise in one at a time
    const agency = $('.hero-agency');
    if (agency) {
      agencyChars = splitChars(agency);
      gsap.set(agencyChars, { opacity: 0 });
    }

    // Hero film strip: tilts toward the cursor and skews with scroll speed
    const filmStrip = $('.filmstrip');
    if (filmStrip) {
      gsap.set(filmStrip, { rotation: -4 });
      const stripTilt = gsap.quickTo(filmStrip, 'rotation', { duration: 0.9, ease: 'power3.out' });
      const stripSkew = gsap.quickTo(filmStrip, 'skewY', { duration: 0.6, ease: 'power3.out' });
      if (fineMQ.matches) {
        const heroSection = $('#home');
        heroSection.addEventListener('pointermove', (e) => {
          stripTilt(-4 + (e.clientX / window.innerWidth - 0.5) * 6);
        }, { passive: true });
        heroSection.addEventListener('pointerleave', () => stripTilt(-4));
      }
      if (lenis) {
        let skewTimer = null;
        lenis.on('scroll', ({ velocity }) => {
          stripSkew(gsap.utils.clamp(-7, 7, velocity * 0.35));
          clearTimeout(skewTimer);
          skewTimer = setTimeout(() => stripSkew(0), 140);
        });
      }
    }

    // Section edges: a crimson line grows across each section as it arrives
    $$('.scene').slice(1).forEach((el) => {
      const bar = document.createElement('div');
      bar.className = 'scene-wipe';
      bar.setAttribute('aria-hidden', 'true');
      el.prepend(bar);
      gsap.fromTo(bar, { scaleX: 0 }, { scaleX: 1, ease: 'none',
        scrollTrigger: { trigger: el, start: 'top 95%', end: 'top 50%', scrub: true } });
    });

    // Brands: options for the logo section. Choose with ?brands=row, ?brands=wall or ?brands=rise
    // (no parameter = row). Change BRAND_DEFAULT here once one is picked.
    const BRAND_DEFAULT = 'row';
    const brandMode = new URLSearchParams(window.location.search).get('brands') || BRAND_DEFAULT;
    const brandPin = $('.brands-pin');
    const brandRow = $('.brands-pin .brand-grid');
    const brandTiles = $$('.brands-pin .brand-tile');
    if (brandPin && brandRow && desktopMQ.matches) {
      brandPin.dataset.mode = brandMode;

      if (brandMode === 'wall') {
        // Wall: the section pins and the logos pop into a grid one after another
        const wall = gsap.timeline({
          scrollTrigger: {
            trigger: brandPin, start: 'top top', end: () => '+=' + (brandTiles.length * 420),
            pin: true, scrub: 0.5, anticipatePin: 1, invalidateOnRefresh: true
          }
        });
        brandTiles.forEach((tile, i) => {
          wall.fromTo(tile,
            { scale: 0.4, rotation: -8, opacity: 0 },
            { scale: 1, rotation: 0, opacity: 1, duration: 1, ease: 'back.out(1.6)' }, i * 0.8);
        });
      } else if (brandMode === 'rise') {
        // Rise: no pinning. The logos tilt up from the page as the grid comes into view
        gsap.fromTo(brandTiles,
          { y: 140, rotationX: -65, opacity: 0, transformPerspective: 1000, transformOrigin: '50% 0%' },
          { y: 0, rotationX: 0, opacity: 1, duration: 1.2, ease: 'power3.out', stagger: 0.14,
            clearProps: 'transform,opacity',
            scrollTrigger: { trigger: brandRow, start: 'top 85%', once: true } });
      } else {
        // Row: the section pins and the row of brands scrolls sideways
        const distance = () => Math.max(0, brandRow.scrollWidth - brandPin.clientWidth);
        gsap.to(brandRow, {
          x: () => -distance(), ease: 'none',
          scrollTrigger: {
            trigger: brandPin, start: 'top top', end: () => '+=' + (distance() + 200),
            pin: true, scrub: 0.8, anticipatePin: 1, invalidateOnRefresh: true
          }
        });
      }
    }

    // Brand images open from a circle as they come into view
    $$('.brand-tile img').forEach((img) => {
      gsap.fromTo(img, { clipPath: 'circle(0% at 50% 50%)' }, {
        clipPath: 'circle(75% at 50% 50%)', duration: 1.4, ease: 'power3.inOut', clearProps: 'clipPath',
        scrollTrigger: { trigger: img, start: 'top 88%', once: true }
      });
    });

    // Sections stay still while you scroll. (Scroll-linked section movement removed.)

    // Scroll-tied text: words light up as you read through the paragraph
    $$('[data-scrub-words]').forEach((el) => {
      const words = wrapWords(el);
      gsap.set(words, { opacity: 0.18 });
      const tl = gsap.timeline({
        scrollTrigger: { trigger: el, start: 'top 80%', end: 'bottom 55%', scrub: true }
      });
      words.forEach((word, i) => tl.to(word, { opacity: 1, duration: 1, ease: 'none' }, i));
    });

    // Hero film strip slides as you scroll (loops because the frames are repeated)
    const stripTrack = $('.strip-track');
    if (stripTrack) {
      gsap.to(stripTrack, {
        xPercent: -50, ease: 'none',
        scrollTrigger: { trigger: '#home', start: 'top top', end: 'bottom top', scrub: true }
      });
    }


    // Website mockups slide in
    $$('[data-slide]').forEach((el) => {
      gsap.from(el, {
        x: el.dataset.slide === 'left' ? -120 : 120, opacity: 0, duration: 1.4, ease: 'power3.out',
        clearProps: 'transform,opacity',
        scrollTrigger: { trigger: el, start: 'top 85%', once: true }
      });
    });

    // Growth numbers count up from 0
    $$('[data-count-to]').forEach((el) => {
      const target = parseFloat(el.dataset.countTo);
      const mode = el.dataset.fmt || '';
      const obj = { v: 0 };
      el.textContent = formatNumber(0, mode);
      ScrollTrigger.create({
        trigger: el, start: 'top 90%', once: true,
        onEnter: () => gsap.to(obj, {
          v: target, duration: 2.2, ease: 'power2.out',
          onUpdate: () => { el.textContent = formatNumber(obj.v, mode); }
        })
      });
    });

    // Growth line graphs draw themselves
    $$('[data-draw]').forEach((path) => {
      gsap.fromTo(path, { strokeDashoffset: 1 }, {
        strokeDashoffset: 0, duration: 2.4, ease: 'power2.inOut',
        scrollTrigger: { trigger: path, start: 'top 85%', once: true }
      });
    });

    // Designs: zoom tunnel (desktop). Phones use the swipe layout from CSS.
    const designCards = $$('.design-card');
    const designPin = $('.designs-pin');
    if (desktopMQ.matches && designCards.length) {
      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: designPin, start: 'top top',
          end: () => '+=' + (designCards.length * window.innerHeight * 0.75),
          pin: true, scrub: 0.35, anticipatePin: 1, invalidateOnRefresh: true
        }
      });
      // Animation options for the posters. Choose with ?designs=deck, ?designs=fan or ?designs=spotlight
      // (no parameter = deck). Change the default here once one is picked.
      const DESIGN_DEFAULT = 'deck';
      const designMode = new URLSearchParams(window.location.search).get('designs') || DESIGN_DEFAULT;
      const n = designCards.length;
      // The CSS starts each card at scale 0.4; reset it so the posters open at full size
      gsap.set(designCards, { xPercent: -50, yPercent: -50, scale: 1 });

      if (designMode === 'fan') {
        // Fan: the posters start in one pile and spread out into an arc
        const mid = (n - 1) / 2;
        designCards.forEach((card, i) => {
          tl.fromTo(card,
            { x: 0, y: -160, rotation: 0, scale: 0.9, opacity: 0, zIndex: i + 1 },
            { x: () => (i - mid) * Math.min(window.innerWidth * 0.085, 125), y: () => Math.abs(i - mid) * 18,
              rotation: (i - mid) * 4, scale: 1, opacity: 1, duration: 1.2, ease: 'back.out(1.2)' }, i * 0.22);
        });
      } else if (designMode === 'spotlight') {
        // Spotlight: one poster at a time fills the centre, then slides off to the left
        designCards.forEach((card, i) => {
          const t = i * 1.6;
          tl.fromTo(card,
            { clipPath: 'inset(0% 100% 0% 0%)', x: () => window.innerWidth * 0.15, scale: 0.92, rotation: 4, opacity: 0, zIndex: i + 1 },
            { clipPath: 'inset(0% 0% 0% 0%)', x: 0, scale: 1, rotation: 0, opacity: 1, duration: 1.1, ease: 'expo.out' }, t);
          if (i < n - 1) {
            tl.to(card, { clipPath: 'inset(0% 0% 0% 100%)', x: () => -window.innerWidth * 0.15, scale: 1.06, opacity: 0,
              duration: 1, ease: 'expo.in' }, t + 1.6);
          }
        });
      } else {
        // Deck: each poster slides in from the right, lands on top with a slight tilt,
        // and the posters beneath it step back and dim so the stack reads in depth.
        designCards.forEach((card, i) => {
          const tilt = i % 2 ? -2.5 : 2.5;
          tl.fromTo(card,
            { x: () => window.innerWidth * 0.8, y: 90, rotation: 16, scale: 0.9, opacity: 0, zIndex: i + 1 },
            { x: 0, y: 0, rotation: tilt, scale: 1, opacity: 1, duration: 0.9, ease: 'back.out(1.4)' }, i);
          designCards.slice(0, i).forEach((prev, j) => {
            const depth = i - j; // 1 = the card just under the newest one
            tl.to(prev, {
              x: -18 * depth, scale: Math.max(0.82, 1 - depth * 0.04), opacity: Math.max(0.35, 1 - depth * 0.2),
              duration: 1, ease: 'power2.out'
            }, i);
          });
        });
      }
    }

    // Glimpses: phone stack fans out into a grid
    const stage = $('#glimpse-stage');
    const phones = $$('.glimpse-stack .glimpse');
    if (stage && phones.length) {
      const phoneH = phones[0].offsetHeight || 280;
      stage.style.height = Math.max(440, 2 * phoneH + 60) + 'px';
      gsap.set(phones, { xPercent: -50, yPercent: -50 });
      const stacked = (i) => ({ x: (i - 1.5) * 10, y: (i % 2 ? 8 : -8), rotation: (i - 1.5) * -6 });
      const grid = (i) => {
        const w = phones[0].offsetWidth, h = phones[0].offsetHeight, gap = 14;
        const col = i % 2 ? 1 : -1;
        const row = i < 2 ? -1 : 1;
        return { x: col * (w / 2 + gap / 2), y: row * (h / 2 + gap / 2), rotation: 0 };
      };
      gsap.fromTo(phones,
        { x: (i) => stacked(i).x, y: (i) => stacked(i).y, rotation: (i) => stacked(i).rotation },
        { x: (i) => grid(i).x, y: (i) => grid(i).y, rotation: 0, ease: 'none',
          scrollTrigger: { trigger: stage, start: 'top 80%', end: 'center 45%', scrub: 1 } });
    }
  }

  function formatNumber(n, mode) {
    if (mode === 'm') return (n / 1e6).toFixed(1) + 'M';
    if (mode === 'k') return Math.round(n / 1e3) + 'K';
    return Math.round(n).toLocaleString('en-IN');
  }

  /* ---------- Our Edits: the REVE film ---------- */
  const film = $('#film');
  const soundBtn = $('#film-sound');
  const againBtn = $('#film-again');

  function syncFilmControls() {
    if (film.ended) {
      soundBtn.hidden = true;
      againBtn.hidden = false;
      return;
    }
    againBtn.hidden = true;
    soundBtn.hidden = false;
    soundBtn.textContent = (!film.paused && !film.muted) ? 'Mute' : 'Tap for sound';
  }

  soundBtn.addEventListener('click', () => {
    if (film.paused) {
      film.muted = false;
      film.play().catch(() => {});
    } else {
      film.muted = !film.muted;
    }
    syncFilmControls();
  });

  againBtn.addEventListener('click', () => {
    film.currentTime = 0;
    film.play().catch(() => {});
    syncFilmControls();
  });

  film.addEventListener('play', syncFilmControls);
  film.addEventListener('pause', syncFilmControls);
  film.addEventListener('ended', syncFilmControls);
  film.addEventListener('volumechange', syncFilmControls);

  // Autoplay muted when it scrolls into view; pause when it leaves.
  // Plays once through and does not loop.
  if (motionOn && 'IntersectionObserver' in window) {
    const filmObserver = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        if (!film.ended && film.paused) film.play().catch(() => {});
      } else if (!film.paused) {
        film.pause();
      }
    }, { threshold: 0.6 });
    filmObserver.observe(film);
  }
  syncFilmControls();

  // Glimpses: silent loops that play only while visible
  const glimpseVideos = $$('.glimpse video');
  if (motionOn && 'IntersectionObserver' in window) {
    const glimpseObserver = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        const v = entry.target;
        if (entry.isIntersecting) v.play().catch(() => {});
        else v.pause();
      });
    }, { threshold: 0.25 });
    glimpseVideos.forEach((v) => glimpseObserver.observe(v));
  }

  /* ---------- Designs: lightbox ---------- */
  const lightbox = $('#lightbox');
  const lightboxImg = $('#lightbox-img');
  $$('.design-open').forEach((btn) => {
    btn.addEventListener('click', () => {
      lightboxImg.src = btn.dataset.full;
      lightboxImg.alt = btn.dataset.alt || '';
      lightbox.showModal();
    });
  });
  $('#lightbox-close').addEventListener('click', () => lightbox.close());
  lightbox.addEventListener('click', (e) => { if (e.target === lightbox) lightbox.close(); });
  lightbox.addEventListener('close', () => { lightboxImg.removeAttribute('src'); });

  /* ---------- Scroll progress line and numbered side menu ---------- */
  const progress = $('#progress');
  const updateProgress = () => {
    const max = document.documentElement.scrollHeight - window.innerHeight;
    progress.style.transform = `scaleX(${max > 0 ? window.scrollY / max : 0})`;
  };
  window.addEventListener('scroll', updateProgress, { passive: true });
  updateProgress();

  if ('IntersectionObserver' in window) {
    const navLinks = $$('.side-nav a');
    const sectionObserver = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        navLinks.forEach((link) => link.classList.toggle('is-active', link.dataset.target === entry.target.id));
      });
    }, { rootMargin: '-45% 0px -45% 0px' });
    $$('main section[id]').forEach((section) => sectionObserver.observe(section));
  }

  /* ---------- Mouse-only effects: tilt cards and magnetic buttons ---------- */
  if (motionOn && fineMQ.matches) {
    $$('.service-card, .brand-tile').forEach((card) => {
      const lift = card.classList.contains('brand-tile') ? -6 : -8;
      card.addEventListener('pointermove', (e) => {
        const r = card.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width - 0.5;
        const py = (e.clientY - r.top) / r.height - 0.5;
        card.style.transform = `perspective(900px) rotateX(${(-py * 10).toFixed(2)}deg) rotateY(${(px * 12).toFixed(2)}deg) translateY(${lift}px)`;
      });
      card.addEventListener('pointerleave', () => { card.style.transform = ''; });
    });
  }
  if (animate && fineMQ.matches) {
    $$('.btn-primary, .contact-btn').forEach((el) => {
      const qx = gsap.quickTo(el, 'x', { duration: 0.5, ease: 'power3.out' });
      const qy = gsap.quickTo(el, 'y', { duration: 0.5, ease: 'power3.out' });
      el.addEventListener('pointermove', (e) => {
        const r = el.getBoundingClientRect();
        qx((e.clientX - (r.left + r.width / 2)) * 0.22);
        qy((e.clientY - (r.top + r.height / 2)) * 0.3);
      });
      el.addEventListener('pointerleave', () => { qx(0); qy(0); });
    });
  }

  /* ---------- Start the hero (after the intro, or straight away if none) ---------- */
  if (!intro || !document.body.contains(intro)) startHero();
})();
