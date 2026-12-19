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
  try { localStorage.removeItem('reve-motion'); } catch (e) { /* storage blocked: nothing to clear */ }
  const motionOn = !reduceMQ.matches;
  const hasGSAP = typeof window.gsap !== 'undefined' && typeof window.ScrollTrigger !== 'undefined';
  const animate = motionOn && hasGSAP;

  if (animate) {
    gsap.registerPlugin(ScrollTrigger);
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

  /* ---------- Letters: one span per character (for the hero tagline) ---------- */
  function splitChars(el) {
    const text = el.textContent;
    const srCopy = document.createElement('span');
    srCopy.className = 'sr-only';
    srCopy.textContent = text;
    el.textContent = '';
    el.appendChild(srCopy);
    // Keep each word together so the line breaks between words, never inside one
    const chars = [];
    text.split(/(\s+)/).forEach((part) => {
      if (!part) return;
      if (/^\s+$/.test(part)) { el.appendChild(document.createTextNode(' ')); return; }
      const word = document.createElement('span');
      word.className = 'word';
      Array.from(part).forEach((c) => {
        const span = document.createElement('span');
        span.className = 'ch';
        span.setAttribute('aria-hidden', 'true');
        span.textContent = c;
        word.appendChild(span);
        chars.push(span);
      });
      el.appendChild(word);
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

  /* ---------- Hero start (runs once, after the opening scene) ---------- */
  const cinema = $('#cinema');
  const portal = $('#portal');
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
      gsap.fromTo('.hero-logo img', { opacity: 0, filter: 'blur(22px)', y: 30 },
        { opacity: 1, filter: 'blur(0px)', y: 0, duration: 1.8, ease: 'power3.out', clearProps: 'all' });
      gsap.from(['.hero-tagline', '.hero-type', '.hero-actions'], {
        opacity: 0, y: 20, stagger: 0.15, delay: 0.5, duration: 1, ease: 'power3.out', clearProps: 'all'
      });
    }
  }

  /* ---------- Opening: the film plays outside, then the screen opens into the site ----------
     The film is scrubbed with the scroll. Near its end a hole opens in the middle of the
     picture, where the TV screen is, and the hero shows through it like a portal.
     If the film can't load, the opening is removed and the hero shows straight away. */
  function makeStatic() {
    if (cinema) cinema.remove();
    if (portal) portal.classList.add('is-static');
    startHero();
  }

  function startCinema() {
    const button = $('#tv-enter');
    const frame = $('#tv-frame');
    const glow = $('#tv-glow');
    if (!button || !frame) return makeStatic();

    // Where the TV screen sits in the picture (fractions of its width and height)
    const SCREEN_X = 0.459, SCREEN_Y = 0.47, SCREEN_W = 0.33;
    const origin = { x: SCREEN_X * 100 + '%', y: SCREEN_Y * 100 + '%' };
    let entered = false;

    gsap.set([frame, glow], { xPercent: -50, yPercent: -50 });
    gsap.set(frame, { transformOrigin: origin.x + ' ' + origin.y });
    gsap.set(glow, { transformOrigin: '50% 50%' });
    // The site's logo stays hidden until its entrance starts, so it never shows twice with the TV's picture
    gsap.set('.hero-logo img', { opacity: 0 });

    // Keep the page still until the visitor clicks the TV
    root.classList.add('cinema-on', 'tv-locked');
    if (lenis) lenis.stop();

    const finish = () => {
      cinema.remove();
      root.classList.remove('cinema-on', 'tv-locked');
      if (lenis) lenis.start();
      portal.classList.add('is-open');
      ScrollTrigger.refresh();
    };

    const enter = () => {
      if (entered) return;
      entered = true;
      button.setAttribute('tabindex', '-1');
      button.classList.add('is-entering');
      const vw = window.innerWidth, vh = window.innerHeight;
      // Scale so the TV screen grows to cover the whole window
      const scale = (Math.max(vw, vh) * 1.15) / (SCREEN_W * frame.getBoundingClientRect().width);
      const hero = $('#home');
  
      // Shorter zoom, then a simple fade into the site: cheaper to draw, so it runs smoothly
      // Longer, evenly eased zoom (no hard stop); the site fades in underneath on opacity only,
      // so the browser never has to scale the whole page while the zoom is still running
      const tl = gsap.timeline({ onComplete: finish });
      tl.to(glow, { opacity: 1, scale: 2, duration: 1.4, ease: 'sine.inOut' }, 0)
        .to(frame, { scale, duration: 2, ease: 'power2.inOut' }, 0.05)
        .add(() => portal.classList.add('is-open'), 1.2)
        .fromTo(hero, { opacity: 0 }, { opacity: 1, duration: 1.1, ease: 'sine.inOut', clearProps: 'opacity' }, 1.2)
        .to(frame, { opacity: 0, duration: 0.6, ease: 'sine.inOut' }, 1.4)
        .add(() => startHero(), 1.9)
        .to(cinema, { opacity: 0, duration: 0.5, ease: 'sine.inOut' }, 1.8);
    };

    button.addEventListener('click', enter);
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

  // Start the intro now that the typing code above is defined (reduced motion calls startHero right away)
  if (cinema) {
    if (animate) startCinema();
    else makeStatic(); // reduced motion or no GSAP: go straight to the hero
  } else {
    startHero();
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
    // Stop smooth scrolling underneath the open menu, so the page cannot move behind it
    if (lenis) { if (open) lenis.stop(); else lenis.start(); }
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
    // Each section heading has its own effect. Shared helpers first.
    const headingStart = { trigger: null, start: 'top 88%', once: true };
    // Room around the heading so clipping never cuts ascenders or descenders; returns a cleanup
    function headingRoom(el) {
      el.style.position = 'relative';
      el.style.padding = '0.12em 0 0.2em';
      el.style.margin = '-0.12em 0 -0.2em';
      return () => { el.style.position = ''; el.style.padding = ''; el.style.margin = ''; el.style.clipPath = ''; };
    }
    // Wraps every letter (keeping accent words such as "us" intact) so each one can move on its own
    function splitLetters(root) {
      const letters = [];
      const walk = (node) => {
        Array.from(node.childNodes).forEach((child) => {
          if (child.nodeType === Node.TEXT_NODE) {
            const frag = document.createDocumentFragment();
            child.textContent.split('').forEach((c) => {
              if (c === ' ') { frag.appendChild(document.createTextNode(' ')); return; }
              const s = document.createElement('span');
              s.className = 'hl-ch';
              s.style.display = 'inline-block';
              s.textContent = c;
              frag.appendChild(s);
              letters.push(s);
            });
            child.replaceWith(frag);
          } else if (child.nodeType === Node.ELEMENT_NODE) {
            walk(child);
          }
        });
      };
      walk(root);
      return letters;
    }

    // 1. About: mask wipe. A thin red bar sweeps across and uncovers the text behind it.
    function headingWipe(el) {
      const done = headingRoom(el);
      const bar = document.createElement('span');
      bar.className = 'heading-wipe-bar';
      bar.setAttribute('aria-hidden', 'true');
      el.appendChild(bar);
      const wipe = { p: 0 };
      const draw = () => {
        el.style.clipPath = `inset(0 ${100 - wipe.p}% 0 0)`;
        bar.style.left = `calc(${wipe.p}% - 4px)`;
      };
      draw();
      gsap.to(wipe, {
        p: 100, duration: 1.2, ease: 'power3.inOut', onUpdate: draw,
        scrollTrigger: { ...headingStart, trigger: el },
        onComplete: () => { bar.remove(); done(); }
      });
    }

    // 2. Services: letters tumble in from below, one by one, like flipping cards
    function headingLetters(el) {
      el.style.perspective = '700px';
      const letters = splitLetters(el);
      gsap.fromTo(letters, { yPercent: 120, rotateX: -95, opacity: 0, transformOrigin: '50% 100%' }, {
        yPercent: 0, rotateX: 0, opacity: 1, duration: 1, ease: 'back.out(1.5)', stagger: 0.035,
        clearProps: 'transform,opacity',
        scrollTrigger: { ...headingStart, trigger: el }
      });
    }

    // 3. Brands: the letters spread wide, then pull together as the blur clears
    function headingSpread(el) {
      gsap.fromTo(el, { filter: 'blur(18px)', opacity: 0, letterSpacing: '0.45em' }, {
        filter: 'blur(0px)', opacity: 1, letterSpacing: '0em', duration: 1.8, ease: 'power2.out',
        clearProps: 'filter,opacity,letterSpacing',
        scrollTrigger: { ...headingStart, trigger: el }
      });
    }

    // 4. Design works: a circle opens from the middle of the heading
    function headingIris(el) {
      const done = headingRoom(el);
      gsap.fromTo(el, { clipPath: 'circle(0px at 50% 50%)' }, {
        clipPath: 'circle(80vw at 50% 50%)', duration: 1.4, ease: 'expo.out',
        scrollTrigger: { ...headingStart, trigger: el },
        onComplete: done
      });
    }

    // 5. Our Edits: a fast slide from the right with a slant that straightens out
    function headingSlide(el) {
      gsap.fromTo(el, { x: 180, skewX: -14, opacity: 0 }, {
        x: 0, skewX: 0, opacity: 1, duration: 1.1, ease: 'power4.out', clearProps: 'transform,opacity',
        scrollTrigger: { ...headingStart, trigger: el }
      });
    }

    // 6. Website Design: the heading starts huge and blurred, then settles to size
    function headingZoom(el) {
      gsap.fromTo(el, { scale: 1.7, opacity: 0, filter: 'blur(10px)' }, {
        scale: 1, opacity: 1, filter: 'blur(0px)', duration: 1.4, ease: 'power3.out',
        clearProps: 'transform,opacity,filter',
        scrollTrigger: { ...headingStart, trigger: el }
      });
    }

    // 7. Social Media Growth: the heading rises slowly with the scroll, tied to your scrolling
    function headingScrub(el) {
      gsap.fromTo(el, { y: 90, opacity: 0.15 }, {
        y: 0, opacity: 1, ease: 'none',
        scrollTrigger: { trigger: el, start: 'top 98%', end: 'top 55%', scrub: true }
      });
    }

    // 8. Contact: the heading flickers on like a screen powering up, with a red and neon glitch
    function headingFlicker(el) {
      gsap.set(el, { opacity: 0 });
      const tl = gsap.timeline({ scrollTrigger: { ...headingStart, trigger: el } });
      [0.15, 0.9, 0.25, 1, 0.45, 1].forEach((o, i) => {
        const side = i % 2 ? 1 : -1;
        tl.to(el, {
          opacity: o, x: 6 * side,
          textShadow: `${3 * side}px 0 0 rgba(220, 20, 60, 0.9), ${-3 * side}px 0 0 rgba(215, 255, 0, 0.5)`,
          duration: 0.07
        });
      });
      tl.set(el, { opacity: 1, x: 0, textShadow: 'none' });
    }

    const headingEffects = {
      about: headingWipe,
      services: headingLetters,
      brands: headingSpread,
      designs: headingIris,
      edits: headingSlide,
      website: headingZoom,
      growth: headingScrub,
      contact: headingFlicker
    };
    $$('[data-split]').forEach((el) => {
      const section = el.closest('section[id]');
      (headingEffects[section && section.id] || headingWipe)(el);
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
    }

    // Hero film strip: the tape runs sideways as you scroll through the hero.
    // The frames repeat twice, so moving by half the track width loops seamlessly.
    const stripTrack = $('.strip-track');
    if (stripTrack) {
      gsap.to(stripTrack, {
        xPercent: -50, ease: 'none',
        scrollTrigger: { trigger: '#portal', start: 'top top', end: '+=100%', scrub: true }
      });
    }

    // Iris transition: the Our Edits and Design works sections open outward from a circle as you scroll into them.
    // Only the reveal changes: nothing is covered with a colour panel, and nothing moves position.
    ['#edits', '#designs'].forEach((sel) => {
      const section = $(sel);
      if (!section) return;
      gsap.fromTo(section, { clipPath: 'circle(0% at 50% 40%)' }, {
        clipPath: 'circle(150% at 50% 40%)', ease: 'none', clearProps: 'clipPath',
        scrollTrigger: { trigger: section, start: 'top 90%', end: 'top 20%', scrub: 0.6 }
      });
    });

    // About: each paragraph is wiped in from the top, like a TV scanning it in
    $$('.about-text p').forEach((p, i) => {
      gsap.fromTo(p, { clipPath: 'inset(0 0 100% 0)' }, {
        clipPath: 'inset(0 0 0% 0)', duration: 1.2, ease: 'power2.out', delay: i * 0.15, clearProps: 'clipPath',
        scrollTrigger: { trigger: p, start: 'top 88%', once: true }
      });
    });

    // Section intro lines: soft blur-in as they arrive
    $$('.section-lede').forEach((p) => {
      gsap.fromTo(p, { opacity: 0, y: 14, filter: 'blur(8px)' }, {
        opacity: 1, y: 0, filter: 'blur(0px)', duration: 1.1, ease: 'power2.out', clearProps: 'filter',
        scrollTrigger: { trigger: p, start: 'top 90%', once: true }
      });
    });

    // Growth screenshots: the picture drifts slightly against the scroll, like looking through a window
    $$('.growth-shot img').forEach((img) => {
      gsap.set(img, { scale: 1.12 });
      gsap.fromTo(img, { yPercent: -6 }, {
        yPercent: 6, ease: 'none',
        scrollTrigger: { trigger: img.parentElement, start: 'top bottom', end: 'bottom top', scrub: true }
      });
    });

    // Services: each card's crimson outline is traced around its edge, then the outline fades away
    $$('.service-card').forEach((card) => {
      const trace = document.createElement('span');
      trace.className = 'card-trace';
      trace.setAttribute('aria-hidden', 'true');
      card.appendChild(trace);
      gsap.timeline({ scrollTrigger: { trigger: card, start: 'top 90%', once: true } })
        .fromTo(trace, { clipPath: 'inset(0 100% 100% 0)' }, { clipPath: 'inset(0 0% 0% 0)', duration: 1, ease: 'power2.inOut' })
        .to(trace, { opacity: 0, duration: 0.7, ease: 'power1.out' }, '+=0.15');
    });

    // Brands: each logo starts out of focus and pulls into focus, like a camera lens (rack focus)
    $$('.brand-tile').forEach((tile) => {
      gsap.fromTo(tile, { filter: 'blur(14px)' }, {
        filter: 'blur(0px)', duration: 1.4, ease: 'power2.out', clearProps: 'filter',
        scrollTrigger: { trigger: tile, start: 'top 88%', once: true }
      });
    });

    // Brands: click or tap a brand and it shatters like glass, then the pieces fly back together
    const brandTiles = $$('.brand-grid > .brand-tile');
    const SHARDS = 12;
    const edgePoint = (cx, cy, ang) => {
      const dx = Math.cos(ang), dy = Math.sin(ang);
      const tx = dx > 0 ? (1 - cx) / dx : dx < 0 ? -cx / dx : Infinity;
      const ty = dy > 0 ? (1 - cy) / dy : dy < 0 ? -cy / dy : Infinity;
      const t = Math.min(tx, ty);
      return [(cx + dx * t) * 100, (cy + dy * t) * 100];
    };
    const shatter = (tile) => {
      if (tile.dataset.busy) return;
      tile.dataset.busy = '1';
      const cx = 0.3 + Math.random() * 0.4, cy = 0.3 + Math.random() * 0.4;
      const pts = [];
      for (let k = 0; k < SHARDS; k++) {
        pts.push(edgePoint(cx, cy, (k / SHARDS) * Math.PI * 2 + (Math.random() - 0.5) * 0.3));
      }
      const contents = Array.from(tile.children);
      const kind = tile.classList.contains('brand-tile-logo') ? 'brand-tile-logo' : 'brand-tile-photo';
      const set = document.createElement('div');
      set.className = 'shard-set';
      const outX = [], outY = [], outR = [];
      const shards = [];
      for (let k = 0; k < SHARDS; k++) {
        const a = pts[k], b = pts[(k + 1) % SHARDS];
        const shard = document.createElement('div');
        shard.className = 'shard ' + kind;
        shard.style.clipPath = 'polygon(' + cx * 100 + '% ' + cy * 100 + '%, ' + a[0] + '% ' + a[1] + '%, ' + b[0] + '% ' + b[1] + '%)';
        contents.forEach((c) => shard.appendChild(c.cloneNode(true)));
        set.appendChild(shard);
        shards.push(shard);
        // Each piece flies outward from the crack and falls
        const gx = (cx * 100 + a[0] + b[0]) / 3 - 50, gy = (cy * 100 + a[1] + b[1]) / 3 - 50;
        const len = Math.hypot(gx, gy) || 1;
        const dist = 140 + Math.random() * 120;
        outX.push((gx / len) * dist);
        outY.push((gy / len) * dist + 120 + Math.random() * 100);
        outR.push((Math.random() < 0.5 ? -1 : 1) * (15 + Math.random() * 35));
      }
      tile.classList.add('shattering');
      tile.appendChild(set);
      const tl = gsap.timeline({
        onComplete: () => {
          set.remove();
          tile.classList.remove('shattering');
          delete tile.dataset.busy;
        }
      });
      tl.fromTo(shards, { x: 0, y: 0, rotation: 0, opacity: 1 }, {
        x: (i) => outX[i], y: (i) => outY[i], rotation: (i) => outR[i], opacity: 0,
        duration: 1, ease: 'power2.in'
      }).fromTo(shards, { x: (i) => outX[i], y: (i) => outY[i], rotation: (i) => outR[i], opacity: 0 }, {
        x: 0, y: 0, rotation: 0, opacity: 1, duration: 0.9, ease: 'power3.inOut', immediateRender: false
      }, '+=0.9');
    };
    brandTiles.forEach((tile) => {
      if (!tile.classList.contains('brand-tile-next')) tile.addEventListener('click', () => shatter(tile));
    });


    // Design works: each poster opens from the middle, like a shutter
    const designList = $('.design-list');
    if (designList) {
      gsap.fromTo($('.design-open'), { clipPath: 'inset(50% 0 50% 0)' }, {
        clipPath: 'inset(0% 0% 0% 0%)', duration: 1.1, ease: 'power3.out', stagger: 0.15, clearProps: 'clipPath',
        scrollTrigger: { trigger: designList, start: 'top 88%', once: true }
      });
    }

    // Our Edits: each phone flickers with static, like changing channels, then the clip appears
    $$('.edits-film .phone, .edits-glimpses .phone').forEach((phone) => {
      const screen = phone.querySelector('.phone-screen');
      if (!screen) return;
      const staticLayer = document.createElement('div');
      staticLayer.className = 'channel-static';
      staticLayer.setAttribute('aria-hidden', 'true');
      screen.appendChild(staticLayer);
      gsap.timeline({ scrollTrigger: { trigger: phone, start: 'top 88%', once: true } })
        .to(staticLayer, { opacity: 1, duration: 0.06 })
        .to(staticLayer, { opacity: 0.25, duration: 0.1 })
        .to(staticLayer, { opacity: 0.9, duration: 0.08 })
        .to(staticLayer, { opacity: 0, duration: 0.45 });
    });

    // Website design: each laptop lid opens as you arrive
    $$('.laptop-screen').forEach((screen) => {
      gsap.fromTo(screen, { rotationX: 82, transformOrigin: '50% 100%' }, {
        rotationX: 0, duration: 1.4, ease: 'power3.out', clearProps: 'transform',
        scrollTrigger: { trigger: screen, start: 'top 85%', once: true }
      });
    });

    // Growth: the numbers roll like a slot machine and lock in from left to right
    const slotText = (final, p) => [...final].map((ch, i) => {
      if (!/\d/.test(ch)) return ch;
      const lockAt = 0.25 + (i / final.length) * 0.6;
      return p >= lockAt ? ch : String(Math.floor(Math.random() * 10));
    }).join('');
    $$('[data-count-to]').forEach((el) => {
      const target = parseFloat(el.dataset.countTo);
      const final = formatNumber(target, el.dataset.fmt || '');
      const obj = { p: 0 };
      ScrollTrigger.create({
        trigger: el, start: 'top 90%', once: true,
        onEnter: () => gsap.to(obj, {
          p: 1, duration: 1.9, ease: 'power1.out',
          onUpdate: () => { el.textContent = slotText(final, obj.p); },
          onComplete: () => { el.textContent = final; }
        })
      });
    });

    // Contact: each name scrambles through random letters and locks on, like a radio dial finding a station
    $$('.contact-name').forEach((el) => {
      const final = el.textContent;
      const pool = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
      const obj = { p: 0 };
      ScrollTrigger.create({
        trigger: el, start: 'top 90%', once: true,
        onEnter: () => gsap.to(obj, {
          p: 1, duration: 1.1, ease: 'none',
          onUpdate: () => {
            el.textContent = [...final].map((ch, i) =>
              (ch === ' ' || obj.p >= ((i + 1) / final.length) * 0.9) ? ch : pool[Math.floor(Math.random() * 26)]
            ).join('');
          },
          onComplete: () => { el.textContent = final; }
        })
      });
    });

    // Cinematic section entrance: each section's content rises, brightens and grows into place as you scroll.
    // Tied to the scroll, so it reverses smoothly. Hero, Designs and Our Edits keep their own effects.
    $$('main section.scene:not(.hero):not(#designs):not(#edits)').forEach((section) => {
      const inner = section.querySelector(':scope > .wrap');
      if (!inner) return;
      gsap.fromTo(inner, { y: 160, opacity: 0, scale: 0.94 }, {
        y: 0, opacity: 1, scale: 1, ease: 'power2.out',
        scrollTrigger: { trigger: section, start: 'top 95%', end: 'top 35%', scrub: 0.8 }
      });
    });

    // Thin red light sweep drawn across the top edge of each section as it arrives
    $$('main section.scene:not(.hero)').forEach((section) => {
      const sweep = document.createElement('div');
      sweep.className = 'scene-wipe';
      sweep.setAttribute('aria-hidden', 'true');
      section.prepend(sweep);
      gsap.fromTo(sweep, { scaleX: 0 }, {
        scaleX: 1, ease: 'none',
        scrollTrigger: { trigger: section, start: 'top 100%', end: 'top 70%', scrub: true }
      });
    });

    // Diagonal clip reveal: each section wipes in along a slanted edge as it scrolls up.
    // Designs and Our Edits keep their own clip effects, so they are left out.
    $$('main section.scene:not(.hero):not(#designs):not(#edits)').forEach((section) => {
      gsap.fromTo(section, {
        clipPath: 'polygon(0% 0%, 0% 0%, 0% 100%, 0% 100%)'
      }, {
        clipPath: 'polygon(0% 0%, 130% 0%, 100% 100%, 0% 100%)',
        ease: 'none',
        scrollTrigger: { trigger: section, start: 'top 100%', end: 'top 45%', scrub: 0.6 }
      });
    });

    // Cursor glare on brand posters (hover-capable devices only)
    if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
      $$('.brand-tile').forEach((tile) => {
        tile.addEventListener('pointermove', (e) => {
          const r = tile.getBoundingClientRect();
          tile.style.setProperty('--mx', ((e.clientX - r.left) / r.width * 100).toFixed(1) + '%');
          tile.style.setProperty('--my', ((e.clientY - r.top) / r.height * 100).toFixed(1) + '%');
        });
      });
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

    // Website mockups slide in
    $$('[data-slide]').forEach((el) => {
      gsap.from(el, {
        x: el.dataset.slide === 'left' ? -120 : 120, opacity: 0, duration: 1.4, ease: 'power3.out',
        clearProps: 'transform,opacity',
        scrollTrigger: { trigger: el, start: 'top 85%', once: true }
      });
    });



    // Glimpses: phone stack fans out into a grid
    const stage = $('#glimpse-stage');
    const phones = $$('.glimpse-stack .glimpse');
    if (stage && phones.length) {
      const phoneH = phones[0].offsetHeight || 280;
      stage.style.height = Math.max(440, 2 * phoneH + 60) + 'px';
      gsap.set(phones, { xPercent: -50, yPercent: -50 });
      const grid = (i) => {
        const w = phones[0].offsetWidth, h = phones[0].offsetHeight, gap = 14;
        const col = i % 2 ? 1 : -1;
        const row = i < 2 ? -1 : 1;
        return { x: col * (w / 2 + gap / 2), y: row * (h / 2 + gap / 2), rotation: 0 };
      };
      // Fan out: the phones start stacked in the middle and spread into the grid as you scroll.
      // Scrolling back up folds them together again.
      gsap.set(phones, { x: 0, y: 0, rotation: (i) => [-5, 4, -3, 6][i % 4] });
      gsap.timeline({
        scrollTrigger: { trigger: stage, start: 'top 80%', end: 'center 45%', scrub: 0.6 }
      }).to(phones, {
        x: (i) => grid(i).x, y: (i) => grid(i).y, rotation: 0, ease: 'power2.out', stagger: 0.06
      });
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

  /* ---------- Go back: smooth scroll to the top ---------- */
  const backTop = $('#back-top');
  if (backTop) {
    backTop.addEventListener('click', () => {
      if (lenis) lenis.scrollTo(0, { duration: 1.6 });
      else window.scrollTo({ top: 0, behavior: 'smooth' });
    });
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
    $$('.btn-primary').forEach((el) => {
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


  /* ---------- Illuminating gradient: a slow glow drifts behind each section ---------- */
  $$('.scene').forEach((scene) => {
    const glow = document.createElement('div');
    glow.className = 'aurora';
    glow.setAttribute('aria-hidden', 'true');
    scene.prepend(glow);
  });

})();
