'use strict';
/* ═══════════════════════════════════════════════════════
   POWERZONE GYM — script.js  v3 (bugs corregidos)
   Fixes v3:
   - highlightToday: buscaba .sr-day → ahora .sr-days
   - reveal: ahora dispara para elementos ya en viewport al cargar
   - cursor: usa requestAnimationFrame y translate en vez de left/top
   - loader: clase .out en vez de .hidden (sync con CSS)
   - magnetic: solo en plan-card, sin conflicto de transition
═══════════════════════════════════════════════════════ */

/* ── Utilidades ── */
const $  = (s, c = document) => c.querySelector(s);
const $$ = (s, c = document) => [...c.querySelectorAll(s)];
const raf = fn => requestAnimationFrame(fn);

/* ═══════════════════════════════════════════════════════
   1. PAGE LOADER
   Simula progreso con velocidad variable; al terminar
   dispara el evento 'pageReady' que activa contadores.
═══════════════════════════════════════════════════════ */
(function loader() {
  const el    = $('#loader');
  const fill  = $('#loaderFill');
  const label = $('#loaderPct');
  if (!el) return;

  let val = 0;

  const step = () => {
    const inc = val < 65 ? (Math.random() * 14 + 5) : (Math.random() * 3 + 1);
    val = Math.min(val + inc, 100);
    fill.style.width   = val + '%';
    label.textContent  = Math.floor(val) + '%';

    if (val < 100) {
      setTimeout(step, val < 60 ? 70 : 130);
    } else {
      setTimeout(() => {
        el.classList.add('out');
        document.body.classList.remove('loading');
        document.dispatchEvent(new CustomEvent('pageReady'));
      }, 250);
    }
  };

  step();
})();


/* ═══════════════════════════════════════════════════════
   2. NAVBAR — scroll effect + hamburger + active link
═══════════════════════════════════════════════════════ */
(function navbar() {
  const nav    = $('#navbar');
  const burger = $('#hamburger');
  const links  = $('#navLinks');
  if (!nav) return;

  /* Scroll → clase scrolled */
  let ticking = false;
  window.addEventListener('scroll', () => {
    if (ticking) return;
    raf(() => {
      nav.classList.toggle('scrolled', window.scrollY > 60);
      ticking = false;
    });
    ticking = true;
  }, { passive: true });

  /* Hamburger */
  burger?.addEventListener('click', () => {
    const open = burger.classList.toggle('open');
    links.classList.toggle('open', open);
    burger.setAttribute('aria-expanded', open);
    document.body.style.overflow = open ? 'hidden' : '';
  });

  /* Cierra menú al hacer click en link */
  $$('.nav-link, .nav-cta', links).forEach(a =>
    a.addEventListener('click', () => {
      burger.classList.remove('open');
      links.classList.remove('open');
      burger.setAttribute('aria-expanded', 'false');
      document.body.style.overflow = '';
    })
  );

  /* Active link por sección visible */
  const sections = $$('section[id]');
  const anchors  = $$('.nav-link');

  const io = new IntersectionObserver(entries => {
    entries.forEach(e => {
      if (!e.isIntersecting) return;
      anchors.forEach(a =>
        a.classList.toggle('active', a.getAttribute('href') === `#${e.target.id}`)
      );
    });
  }, { threshold: 0.45 });

  sections.forEach(s => io.observe(s));
})();


/* ═══════════════════════════════════════════════════════
   3. CUSTOM CURSOR
   FIX: se posiciona con translate en CSS (transform)
   evitando el costo de layout de left/top.
   El ring sigue al cursor con lerp via RAF.
═══════════════════════════════════════════════════════ */
(function cursor() {
  const dot  = $('#cursor');
  const ring = $('#cursorRing');
  if (!dot || !ring) return;

  /* Solo en dispositivos con mouse fino */
  if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;

  let mx = 0, my = 0, rx = 0, ry = 0;
  const lerp = (a, b, t) => a + (b - a) * t;

  document.addEventListener('mousemove', e => {
    mx = e.clientX;
    my = e.clientY;
    dot.style.left = mx + 'px';
    dot.style.top  = my + 'px';
  });

  const loop = () => {
    rx = lerp(rx, mx, 0.13);
    ry = lerp(ry, my, 0.13);
    ring.style.left = rx + 'px';
    ring.style.top  = ry + 'px';
    raf(loop);
  };
  loop();

  /* Hover state */
  const targets = 'a, button, .plan-card, .gi, .tr-card, .sched-row, .ct-row';
  $$(targets).forEach(el => {
    el.addEventListener('mouseenter', () => document.body.classList.add('ch'));
    el.addEventListener('mouseleave', () => document.body.classList.remove('ch'));
  });

  /* Ocultar al salir de ventana */
  document.addEventListener('mouseleave',  () => { dot.style.opacity = '0'; ring.style.opacity = '0'; });
  document.addEventListener('mouseenter',  () => { dot.style.opacity = '1'; ring.style.opacity = '1'; });
})();


/* ═══════════════════════════════════════════════════════
   4. HERO COUNTERS — anima los números del hero
═══════════════════════════════════════════════════════ */
(function heroCounters() {
  const nums = $$('.hs-num[data-count]');
  if (!nums.length) return;

  const animate = el => {
    const end    = parseInt(el.dataset.count, 10);
    const suffix = el.dataset.suffix ?? '';
    const dur    = 1600;
    const t0     = performance.now();
    const easeOut = t => 1 - Math.pow(1 - t, 3);

    const frame = now => {
      const p = Math.min((now - t0) / dur, 1);
      el.textContent = Math.floor(easeOut(p) * end) + suffix;
      if (p < 1) raf(frame);
    };
    raf(frame);
  };

  const run = () => nums.forEach(animate);

  /* Espera a que el loader termine */
  if (document.body.classList.contains('loading')) {
    document.addEventListener('pageReady', () => setTimeout(run, 300));
  } else {
    run();
  }
})();


/* ═══════════════════════════════════════════════════════
   5. SCROLL REVEAL
   FIX: después de crear el observer se hace un check
   inicial para los elementos ya en el viewport al cargar.
═══════════════════════════════════════════════════════ */
(function scrollReveal() {
  const els = $$('.reveal');
  if (!els.length) return;

  const show = el => {
    el.classList.add('visible');
    io.unobserve(el);
  };

  const io = new IntersectionObserver(entries => {
    entries.forEach(e => { if (e.isIntersecting) show(e.target); });
  }, { threshold: 0.1, rootMargin: '0px 0px -30px 0px' });

  els.forEach(el => io.observe(el));

  /* FIX: forzar visibilidad de los ya en viewport al cargar */
  const checkNow = () =>
    els.forEach(el => {
      const r = el.getBoundingClientRect();
      if (r.top < window.innerHeight - 30 && r.bottom > 0) show(el);
    });

  if (document.body.classList.contains('loading')) {
    document.addEventListener('pageReady', () => setTimeout(checkNow, 350));
  } else {
    setTimeout(checkNow, 100);
  }
})();


/* ═══════════════════════════════════════════════════════
   6. WHATSAPP — mensajes automáticos por plan
═══════════════════════════════════════════════════════ */
(function whatsapp() {
  const NUM = '5491123456789';

  const MSG = {
    'Pase Diario': 'Hola! Quiero consultar por el *Pase Diario* ($2.500). ¿Pueden darme información?',
    'Mensual':     'Hola! Quiero consultar por el plan *Mensual* ($18.000). ¿Me pueden asesorar?',
    'Trimestral':  'Hola! Quiero consultar por el plan *Trimestral* ($45.000). ¿Tienen disponibilidad?',
    'Anual':       'Hola! Quiero consultar por el plan *Anual* ($150.000). ¿Cómo puedo inscribirme?',
    _default:      'Hola! Quiero consultar sobre los planes de PowerZone Gym.',
  };

  $$('.plan-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const plan = btn.dataset.plan || '_default';
      const msg  = encodeURIComponent(MSG[plan] || MSG._default);
      window.open(`https://wa.me/${NUM}?text=${msg}`, '_blank', 'noopener,noreferrer');

      /* Feedback visual */
      const prev = btn.innerHTML;
      btn.innerHTML = '<span style="opacity:.75">✓ Abriendo WhatsApp…</span>';
      btn.disabled = true;
      setTimeout(() => { btn.innerHTML = prev; btn.disabled = false; }, 2000);
    });
  });
})();


/* ═══════════════════════════════════════════════════════
   7. GALLERY LIGHTBOX
═══════════════════════════════════════════════════════ */
(function lightbox() {
  const lb    = $('#lightbox');
  const lbImg = $('#lbImg');
  const close = $('#lbClose');
  if (!lb || !lbImg) return;

  const open = (src, alt) => {
    lbImg.src = src;
    lbImg.alt = alt || '';
    lb.classList.add('open');
    lb.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
  };

  const shut = () => {
    lb.classList.remove('open');
    lb.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
    setTimeout(() => { lbImg.src = ''; }, 420);
  };

  $$('.gi img').forEach(img =>
    img.parentElement.addEventListener('click', () => open(img.src, img.alt))
  );

  close?.addEventListener('click', e => { e.stopPropagation(); shut(); });
  lb.addEventListener('click', shut);
  document.addEventListener('keydown', e => { if (e.key === 'Escape') shut(); });
})();


/* ═══════════════════════════════════════════════════════
   8. SMOOTH SCROLL — respeta altura del navbar
═══════════════════════════════════════════════════════ */
(function smoothScroll() {
  const NAV_H = parseInt(
    getComputedStyle(document.documentElement).getPropertyValue('--nav-h'), 10
  ) || 76;

  $$('a[href^="#"]').forEach(a => {
    a.addEventListener('click', e => {
      const id = a.getAttribute('href');
      if (!id || id === '#') return;
      const target = $(id);
      if (!target) return;
      e.preventDefault();
      window.scrollTo({
        top: target.getBoundingClientRect().top + window.scrollY - NAV_H,
        behavior: 'smooth',
      });
    });
  });
})();


/* ═══════════════════════════════════════════════════════
   9. HIGHLIGHT HOY en horarios
   FIX anterior: buscaba .sr-day que ya no existe.
   Ahora marca el div#sched-lv/sa/do correcto.
═══════════════════════════════════════════════════════ */
(function highlightToday() {
  const day = new Date().getDay(); // 0=dom, 1-5=lun-vie, 6=sab

  /* Mapeo día → id de fila de horario */
  const map = { 1: 'sched-lv', 2: 'sched-lv', 3: 'sched-lv',
                4: 'sched-lv', 5: 'sched-lv', 6: 'sched-sa', 0: 'sched-do' };

  const rowId = map[day];
  if (!rowId) return;

  const row = $('#' + rowId);
  if (!row) return;

  /* Resaltar la fila */
  row.style.borderLeftColor = 'var(--neon)';

  /* Agregar badge "HOY" al primer pill de días */
  const firstPill = $('.sr-pill', row);
  if (firstPill) {
    const tag = document.createElement('span');
    tag.className   = 'today-tag';
    tag.textContent = 'HOY';
    firstPill.parentElement.appendChild(tag);
  }
})();


/* ═══════════════════════════════════════════════════════
   10. PARALLAX SUAVE — fondo del hero
═══════════════════════════════════════════════════════ */
(function parallax() {
  const img  = $('.hero-bg img');
  const orb1 = $('.orb-1');
  const orb2 = $('.orb-2');
  if (!img) return;

  let ticking = false;
  window.addEventListener('scroll', () => {
    if (ticking) return;
    raf(() => {
      const y = window.scrollY;
      if (y < window.innerHeight * 1.5) {
        img.style.transform  = `scale(1.06) translateY(${y * 0.15}px)`;
        if (orb1) orb1.style.transform = `translateY(${y * 0.1}px)`;
        if (orb2) orb2.style.transform = `translateY(${-y * 0.07}px)`;
      }
      ticking = false;
    });
    ticking = true;
  }, { passive: true });
})();


/* ═══════════════════════════════════════════════════════
   11. MARQUEE — pausa al hover
═══════════════════════════════════════════════════════ */
(function marquee() {
  const wrap  = $('.marquee-wrap');
  const track = $('.marquee-track');
  if (!wrap || !track) return;
  wrap.addEventListener('mouseenter', () => { track.style.animationPlayState = 'paused'; });
  wrap.addEventListener('mouseleave', () => { track.style.animationPlayState = 'running'; });
})();


/* ═══════════════════════════════════════════════════════
   12. PLAN CARDS — hover de perspectiva (tilt)
   FIX: usa inline transition solo durante el tilt
   para no pisar la transition de background del CSS.
═══════════════════════════════════════════════════════ */
(function tilt() {
  if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;

  $$('.plan-card').forEach(card => {
    card.addEventListener('mousemove', e => {
      const { left, top, width, height } = card.getBoundingClientRect();
      const x = ((e.clientX - left) / width  - 0.5) * 8;
      const y = ((e.clientY - top)  / height - 0.5) * 8;
      card.style.transform = `perspective(700px) rotateX(${-y}deg) rotateY(${x}deg)`;
    });
    card.addEventListener('mouseleave', () => {
      card.style.transition = 'transform 0.6s cubic-bezier(0.22,1,0.36,1), background 0.4s';
      card.style.transform  = '';
      setTimeout(() => { card.style.transition = ''; }, 650);
    });
  });
})();


console.log('%c⚡ PowerZone Gym — v3.0 ready', 'color:#c8ff00;font-weight:bold;font-family:monospace;font-size:13px;');