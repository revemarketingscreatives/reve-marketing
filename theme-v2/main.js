/* ==========================================================
   REVE: main.js
   Works without GSAP or Lenis (the page simply shows plainly).
   Respects prefers-reduced-motion and the "Pause motion" switch.
   ========================================================== */
(() => {
  'use strict';

  const root = document.documentElement;
  const $ = (sel, ctx = document) => ctx.querySelector(sel);
  const $$ = (sel, ctx = document) => Array.from(ctx.querySelectorAll(sel));

  const reduceMQ = window.matchMedia('(prefers-reduced-motion: reduce)');
  const fineMQ = window.matchMedia('(hover: hover) and (pointer: fine)');

  /* ---------- Motion preference ----------
     An explicit choice from the "Pause motion" switch wins.
     Otherwise follow the operating system's reduce-motion setting. */
  const saved = localStorage.getItem('reve-motion'); // 'on' | 'paused' | null
  const motionOn = saved === 'on' ? true : saved === 'paused' ? false : !reduceMQ.matches;
  const hasGSAP = typeof window.gsap !== 'undefined' && typeof window.ScrollTrigger !== 'undefined';
  const animate = motionOn && hasGSAP;

  if (animate) {
    gsap.registerPlugin(ScrollTrigger);
    root.classList.add('has-gsap');
  }
  if (!motionOn) root.classList.add('motion-paused');
  if (fineMQ.matches) root.classList.add('has-cursor');

  /* ---------- Pause motion toggle ---------- */
  const motionToggle = $('#motion-toggle');
  motionToggle.setAttribute('aria-pressed', String(!motionOn));
  motionToggle.textContent = motionOn ? 'Pause motion' : 'Resume motion';
  motionToggle.addEventListener('click', () => {
    localStorage.setItem('reve-motion', motionOn ? 'paused' : 'on');
    location.reload();
  });

  /* ---------- Smooth scrolling (Lenis) ---------- */
  let lenis = null;
  if (animate && typeof window.Lenis !== 'undefined') {
    root.classList.add('lenis');
    lenis = new Lenis({ lerp: 0.085, smoothWheel: true });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add((time) => lenis.raf(time * 1000));
    gsap.ticker.lagSmoothing(0);
  }

  /* ---------- Heading split ----------
     Serif words go behind a line; the handwritten word stays whole so it can "write" itself. */
  function splitWords(el) {
    const inners = [];
    Array.from(el.childNodes).forEach((node) => {
      if (node.nodeType !== Node.TEXT_NODE) return;
      const frag = document.createDocumentFragment();
      node.textContent.split(/(\s+)/).forEach((token) => {
        if (!token) return;
        if (/^\s+$/.test(token)) { frag.appendChild(document.createTextNode(' ')); return; }
        const word = document.createElement('span');
        const inner = document.createElement('span');
        word.className = 'word';
        inner.className = 'inner';
        inner.textContent = token;
        word.appendChild(inner);
        frag.appendChild(word);
        inners.push(inner);
      });
      el.replaceChild(frag, node);
    });
    return { inners, hand: $('.hand', el) };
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

  function startHero() {
    if (heroStarted) return;
    heroStarted = true;
    startTyping();
    if (animate) {
      gsap.from('.hero-logo img', { opacity: 0, filter: 'blur(22px)', y: 30, duration: 1.8, ease: 'power3.out', clearProps: 'all' });
      gsap.from(['.hero-type-static', '.hero-type-dynamic', '.hero-actions .btn'], {
        opacity: 0, y: 24, stagger: 0.15, delay: 0.5, duration: 1.1, ease: 'power3.out', clearProps: 'all'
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
        if (i === word.length) { deleting = true; return setTimeout(tick, 1800); }
        return setTimeout(tick, 70 + Math.random() * 40);
      }
      i--;
      el.textContent = word.slice(0, i);
      if (i === 0) { deleting = false; p = (p + 1) % phrases.length; return setTimeout(tick, 350); }
      return setTimeout(tick, 32);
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
    if (lenis) lenis[open ? 'stop' : 'start']();
    if (open) {
      const first = menu.querySelector('a');
      if (first) first.focus();
    } else {
      menuBtn.focus({ preventScroll: true });
    }
  }
  menuBtn.addEventListener('click', () => setMenu(!menuOpen));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && menuOpen) setMenu(false); });

  /* ---------- In-page links: a quick scene cut instead of racing past every section ---------- */
  const cut = $('.cut');
  let cutting = false;

  function jumpTo(target) {
    const y = target.id === 'home' ? 0 : target.getBoundingClientRect().top + window.scrollY;
    if (lenis) lenis.scrollTo(y, { immediate: true, force: true });
    else window.scrollTo(0, y);
    target.setAttribute('tabindex', '-1');
    target.focus({ preventScroll: true });
    history.replaceState(null, '', '#' + target.id);
  }

  document.addEventListener('click', (e) => {
    const link = e.target.closest('a[href^="#"]');
    if (!link || e.ctrlKey || e.metaKey || e.shiftKey) return;
    const target = document.getElementById(link.hash.slice(1));
    if (!target) return;
    e.preventDefault();
    if (cutting) return;
    if (!animate) {
      if (menuOpen) setMenu(false);
      jumpTo(target);
      return;
    }
    if (link.classList.contains('scroll-cue') && lenis) {
      lenis.scrollTo(target, { duration: 2.6, easing: (t) => 1 - Math.pow(1 - t, 3) });
      return;
    }
    cutting = true;
    const layers = ['.cut-edge', '.cut-panel'];
    gsap.timeline({ onComplete: () => { cutting = false; gsap.set(cut, { visibility: 'hidden' }); } })
      .set(cut, { visibility: 'visible' })
      .fromTo(layers, { y: 0, yPercent: 101 }, { yPercent: 0, duration: 0.65, ease: 'power3.inOut', stagger: 0.09 })
      .fromTo('.cut-panel img', { opacity: 0, scale: 0.9 }, { opacity: 1, scale: 1, duration: 0.4, ease: 'power2.out' }, 0.45)
      .add(() => { if (menuOpen) setMenu(false); jumpTo(target); ScrollTrigger.update(); })
      .to(['.cut-panel', '.cut-edge'], { yPercent: -101, duration: 0.75, ease: 'power3.inOut', stagger: 0.09 }, '+=0.12');
  });

  /* ---------- Custom cursor (fine pointers only) ---------- */
  if (fineMQ.matches) {
    const dot = $('.cursor-dot');
    const ring = $('.cursor-ring');
    const label = $('.cursor-label');
    let mx = window.innerWidth / 2, my = window.innerHeight / 2;
    let rx = mx, ry = my;

    window.addEventListener('pointermove', (e) => {
      mx = e.clientX; my = e.clientY;
      if (!root.classList.contains('cursor-live')) { rx = mx; ry = my; root.classList.add('cursor-live'); }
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

    // Service cards: purple light follows the cursor
    $$('.service-card').forEach((card) => card.addEventListener('pointermove', (e) => {
      const box = card.getBoundingClientRect();
      card.style.setProperty('--mx', (e.clientX - box.left) + 'px');
      card.style.setProperty('--my', (e.clientY - box.top) + 'px');
    }, { passive: true }));
  }

  /* ---------- GSAP scenes ----------
     Everything is built in page order and then sorted, so the long pinned scenes
     (Home, Designs) push the sections below them to the right start points. */
  if (animate) {
    const mm = gsap.matchMedia();
    const WIDE = '(min-width: 900px)';
    const NARROW = '(max-width: 899.98px)';

    // Header colours follow the scene behind it
    const lightScenes = new Set();
    const paintHeader = () => header.classList.toggle('on-light', lightScenes.size > 0);
    const markLight = (key, on) => { lightScenes[on ? 'add' : 'delete'](key); paintHeader(); };

    // HOME: fly through the solid white part of the logo, into the white About scene
    const heroLogo = $('.hero-logo');
    const V = { x: 0.606, y: 0.727, r: 42 / 900 }; // middle of the V, and how far its white reaches
    const layoutPos = (el) => {
      let x = 0, y = 0;
      for (let n = el; n && n !== document.body; n = n.offsetParent) {
        if (n.id === 'home') break;
        x += n.offsetLeft; y += n.offsetTop;
      }
      return { x, y };
    };
    const home = $('#home');
    gsap.timeline({
      scrollTrigger: {
        trigger: home, start: 'top top', end: () => '+=' + window.innerHeight * 1.3,
        pin: true, scrub: 0.5, anticipatePin: 1, invalidateOnRefresh: true,
        onUpdate: (self) => markLight('home', self.progress > 0.8 && self.progress < 1)
      }
    })
      .to(['.hero-type', '.hero-actions', '.scroll-cue'], { opacity: 0, y: 50, duration: 0.3, ease: 'power1.in' }, 0)
      .to(heroLogo, {
        x: () => home.offsetWidth / 2 - (layoutPos(heroLogo).x + heroLogo.offsetWidth * V.x),
        y: () => home.offsetHeight / 2 - (layoutPos(heroLogo).y + heroLogo.offsetHeight * V.y),
        duration: 0.8, ease: 'power2.inOut'
      }, 0)
      .to(heroLogo, {
        scale: () => Math.hypot(home.offsetWidth, home.offsetHeight) / 2 / (heroLogo.offsetWidth * V.r),
        duration: 1, ease: 'power3.in'
      }, 0)
      .to('.hero-white', { opacity: 1, duration: 0.2, ease: 'none' }, 0.8);

    // Every other scene
    $$('.scene').forEach((scene) => {
      if (scene === home) return;

      if (scene.classList.contains('scene-light')) {
        ScrollTrigger.create({
          trigger: scene, end: 'bottom 38px',
          start: scene.id === 'about' ? 'top bottom' : 'top 38px', // About follows the white end of Home
          onToggle: (self) => markLight(scene.id, self.isActive)
        });
      }

      // Headings: serif words rise, the handwritten word writes itself
      $$('[data-split]', scene).forEach((el) => {
        const { inners, hand } = splitWords(el);
        const tl = gsap.timeline({ scrollTrigger: { trigger: el, start: 'top 84%', once: true } });
        if (inners.length) tl.from(inners, { yPercent: 135, duration: 1.2, ease: 'power4.out', stagger: 0.08 });
        if (hand) {
          tl.fromTo(hand,
            { clipPath: 'inset(-60% 105% -60% -15%)' },
            { clipPath: 'inset(-60% -25% -60% -15%)', duration: 1.3, ease: 'power2.inOut', clearProps: 'clipPath' },
            inners.length ? 0.35 : 0);
        }
        const lede = el.parentElement.querySelector('.section-lede');
        if (lede) tl.from(lede, { opacity: 0, y: 24, duration: 1, ease: 'power3.out' }, 0.6);
      });

      // Words light up as you read
      $$('[data-scrub-words]', scene).forEach((el) => {
        gsap.fromTo(wrapWords(el), { opacity: 0.14 }, {
          opacity: 1, duration: 1, stagger: 0.5, ease: 'none',
          scrollTrigger: { trigger: el, start: 'top 78%', end: 'bottom 52%', scrub: 0.4 }
        });
      });

      // Cards, steps and tiles: each kind has its own entrance, one after another
      const items = $$('[data-reveal]', scene);
      if (items.length) {
        const from = (el) => {
          if (el.matches('.service-card')) return { opacity: 0, y: 90, rotationX: -32, transformPerspective: 900, transformOrigin: '50% 100%' };
          if (el.matches('.brand-tile')) return { clipPath: 'inset(100% 0% 0% 0% round 24px)' };
          if (el.matches('.growth-card')) return { opacity: 0, y: 120, rotationX: -14, transformPerspective: 1200, transformOrigin: '50% 100%' };
          if (el.matches('.contact-btn')) return { opacity: 0, y: 60, scale: 0.94 };
          if (el.matches('.phone')) return { opacity: 0 }; // the film phone also tilts, below
          return { opacity: 0, y: 44 };
        };
        items.forEach((el) => {
          gsap.set(el, from(el));
          const img = el.matches('.brand-tile') && $('img', el);
          if (img) gsap.set(img, { scale: 1.35 });
        });
        ScrollTrigger.batch(items, {
          start: (self) => (self.trigger.matches('.brand-tile') ? 'top 82%' : 'top 92%'),
          once: true,
          onEnter: (batch) => batch.forEach((el, i) => {
            const delay = i * 0.1;
            const to = el.matches('.brand-tile')
              ? { clipPath: 'inset(0% 0% 0% 0% round 24px)', duration: 1.3, ease: 'power4.inOut' }
              : { opacity: 1, y: 0, scale: 1, rotationX: 0, duration: 1.2, ease: 'power3.out' };
            gsap.to(el, {
              ...to, delay, clearProps: el.matches('.phone') ? 'opacity' : 'all',
              onStart: () => { if (el.matches('.step')) el.classList.add('is-in'); },
              onComplete: () => el.classList.add('is-in')
            });
            const img = el.matches('.brand-tile') && $('img', el);
            if (img) gsap.to(img, { scale: 1, delay, duration: 1.7, ease: 'power3.out', clearProps: 'transform' });
          })
        });
      }

      // Leaving: the scene sinks back while the next one slides over it
      const inner = $('.scene-inner', scene);
      if (inner && scene.id !== 'contact') {
        gsap.fromTo(inner, { y: 0, opacity: 1 }, {
          y: () => window.innerHeight * 0.2, opacity: 0.15, ease: 'power1.in',
          scrollTrigger: { trigger: scene, start: 'bottom 80%', end: 'bottom top', scrub: true, invalidateOnRefresh: true }
        });
      }

      if (scene.id === 'designs') buildTunnel();
      if (scene.id === 'edits') buildEdits();
      if (scene.id === 'website') buildMockups(scene);
      if (scene.id === 'growth') buildGrowth(scene);
    });

    // DESIGNS: zoom tunnel on wide screens. Phones use the swipe layout from CSS.
    function buildTunnel() {
      const cards = $$('.design-card');
      const STEP = 1.5; // timeline length of one poster
      mm.add(WIDE, () => {
        const tl = gsap.timeline({
          scrollTrigger: {
            trigger: '.designs-pin', start: 'top top',
            end: () => '+=' + cards.length * window.innerHeight * 0.95,
            pin: true, scrub: 0.6, anticipatePin: 1, invalidateOnRefresh: true
          }
        });
        gsap.set(cards, { xPercent: -50, yPercent: -50, zIndex: (i) => cards.length - i });
        // first you pass through the title
        tl.to('.designs-head', { scale: 3.4, opacity: 0, duration: 1.1, ease: 'power2.in' }, 0);
        cards.forEach((card, i) => {
          const at = 0.6 + i * STEP;
          const last = i === cards.length - 1;
          tl.fromTo(card, { scale: 0.12, opacity: 0 }, { scale: 1, opacity: 1, duration: 1.1, ease: 'power2.out' }, at);
          // the last poster stays, so the scene never ends on an empty screen
          if (last) tl.to({}, { duration: 0.5 });
          else tl.to(card, { scale: 3, opacity: 0, duration: 0.9, ease: 'power2.in' }, at + STEP - 0.1);
        });
        // only the poster in front can be clicked
        const setActive = () => cards.forEach((card) => {
          const s = gsap.getProperty(card, 'scale'), o = gsap.getProperty(card, 'opacity');
          card.style.pointerEvents = o > 0.5 && s > 0.6 && s < 1.6 ? 'auto' : 'none';
        });
        tl.eventCallback('onUpdate', setActive);
        setActive();
        // keyboard: bring the focused poster to the front
        const onFocus = (e) => {
          if (!e.target.matches(':focus-visible')) return;
          const i = cards.indexOf(e.target.closest('.design-card'));
          const st = tl.scrollTrigger;
          const y = st.start + (st.end - st.start) * Math.min(1, (0.6 + i * STEP + 1.2) / tl.duration());
          if (i >= 0) { lenis ? lenis.scrollTo(y) : window.scrollTo(0, y); }
        };
        const list = $('.design-list');
        list.addEventListener('focusin', onFocus);
        return () => {
          list.removeEventListener('focusin', onFocus);
          cards.forEach((card) => { card.style.pointerEvents = ''; });
        };
      });
      mm.add(NARROW, () => {
        gsap.from('.design-list', {
          x: () => window.innerWidth * 0.6, ease: 'power2.out',
          scrollTrigger: { trigger: '.design-list', start: 'top 95%', end: 'top 35%', scrub: 0.6 }
        });
      });
    }

    // OUR EDITS: the film phone tilts upright, then the glimpses fan out
    function buildEdits() {
      const filmPhone = $('.edits-film .phone');
      gsap.fromTo(filmPhone, { y: 120, rotationX: 24, rotationY: -22, scale: 0.86 }, {
        y: 0, rotationX: 0, rotationY: 0, scale: 1, ease: 'power1.out',
        scrollTrigger: { trigger: '.edits-film', start: 'top 92%', end: 'top 18%', scrub: 0.6 }
      });

      const stage = $('#glimpse-stage');
      const phones = $$('.glimpse-stack .glimpse');
      const mid = (phones.length - 1) / 2;
      const fan = (spread) => {
        gsap.set(phones, { xPercent: -50, yPercent: -50 });
        gsap.fromTo(phones,
          { x: (i) => (i - mid) * 14, y: (i) => Math.abs(i - mid) * 12, rotation: (i) => (i - mid) * 7, scale: 0.86 },
          { ...spread, rotation: 0, scale: 1, ease: 'power1.inOut',
            scrollTrigger: { trigger: stage, start: 'top 72%', end: 'center 50%', scrub: 0.7, invalidateOnRefresh: true } });
      };
      const w = () => phones[0].offsetWidth, h = () => phones[0].offsetHeight;
      mm.add(WIDE, () => fan({ x: (i) => (i - mid) * (w() + 22), y: 0 }));
      mm.add(NARROW, () => fan({
        x: (i) => (i % 2 ? 1 : -1) * (w() + 14) / 2,
        y: (i) => (i < 2 ? -1 : 1) * (h() + 14) / 2
      }));
    }

    // WEBSITE DESIGN: laptop and phone swing in with the scroll
    function buildMockups(scene) {
      $$('.web-project', scene).forEach((project) => {
        const st = { trigger: project, start: 'top 92%', end: 'top 22%', scrub: 0.7, invalidateOnRefresh: true };
        gsap.from($('[data-slide="left"]', project), { x: () => -window.innerWidth * 0.3, rotationY: 34, opacity: 0, ease: 'power2.out', scrollTrigger: st });
        gsap.from($('[data-slide="right"]', project), { x: () => window.innerWidth * 0.25, y: 140, rotationY: -40, opacity: 0, ease: 'power2.out', scrollTrigger: { ...st } });
        gsap.from($('.web-caption', project).children, {
          opacity: 0, y: 30, duration: 1, stagger: 0.1, ease: 'power3.out', clearProps: 'all',
          scrollTrigger: { trigger: $('.web-caption', project), start: 'top 92%', once: true }
        });
      });
    }

    // GROWTH: numbers count up and the line draws itself when you reach them
    function buildGrowth(scene) {
      $$('[data-count-to]', scene).forEach((el) => {
        const target = parseFloat(el.dataset.countTo);
        const mode = el.dataset.fmt || '';
        const obj = { v: 0 };
        el.textContent = formatNumber(0, mode);
        ScrollTrigger.create({
          trigger: el, start: 'top 88%', once: true,
          onEnter: () => gsap.to(obj, {
            v: target, duration: 2.4, ease: 'power3.out',
            onUpdate: () => { el.textContent = formatNumber(obj.v, mode); }
          })
        });
      });
      $$('[data-draw]', scene).forEach((path) => {
        gsap.fromTo(path, { strokeDashoffset: 1 }, {
          strokeDashoffset: 0, duration: 2.4, ease: 'power2.inOut',
          scrollTrigger: { trigger: path, start: 'top 88%', once: true }
        });
      });
    }

    ScrollTrigger.sort();
    ScrollTrigger.refresh();
    // the new fonts change text heights, so measure again once they are ready
    if (document.fonts) document.fonts.ready.then(() => ScrollTrigger.refresh());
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
      if (lenis) lenis.stop();
    });
  });
  $('#lightbox-close').addEventListener('click', () => lightbox.close());
  lightbox.addEventListener('click', (e) => { if (e.target === lightbox) lightbox.close(); });
  lightbox.addEventListener('close', () => { lightboxImg.removeAttribute('src'); if (lenis) lenis.start(); });

  /* ---------- Start the hero (after the intro, or straight away if none) ---------- */
  if (!intro || !document.body.contains(intro)) startHero();
})();
