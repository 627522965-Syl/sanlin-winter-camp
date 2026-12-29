(() => {
  const canvas = document.getElementById('windCanvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const pageMode = document.body.dataset.windMode || 'main';

  const SCALE = pageMode === 'review' ? 0.48 : pageMode === 'member' ? 0.78 : 1.0;
  const PRESETS = {
    off:    { speed: 0,    ribbons: 0,  sparks: 0,   petals: 0,  alpha: 0 },
    breeze: { speed: 0.62, ribbons: 14, sparks: 46,  petals: 10, alpha: 0.75 },
    gale:   { speed: 1.15, ribbons: 24, sparks: 88,  petals: 18, alpha: 1.12 },
    storm:  { speed: 1.80, ribbons: 36, sparks: 132, petals: 28, alpha: 1.40 }
  };

  let level = localStorage.getItem('sanlin_wind_level') || (pageMode === 'review' ? 'breeze' : 'gale');
  if (!PRESETS[level]) level = 'gale';
  let scene = localStorage.getItem('sanlin_wind_scene_v6') || 'full';
  if (!['full', 'focus', 'none'].includes(scene)) scene = 'full';

  let W = 0, H = 0, DPR = 1;
  let ribbons = [], sparks = [], petals = [];
  const pointer = { x: -999, y: -999, active: false };

  function rand(a, b) { return a + Math.random() * (b - a); }
  function accentRgb() { return document.body.dataset.accentRgb || '22,210,198'; }

  function makeRibbon(randomX = true) {
    const mainRgb = accentRgb();
    const isLime = Math.random() < 0.25;
    return {
      x: randomX ? rand(-240, W + 120) : rand(-460, -140),
      y: rand(H * 0.05, H * 0.95),
      len: rand(180, 420),
      amp: rand(9, 30),
      freq: rand(0.005, 0.013),
      phase: rand(0, Math.PI * 2),
      vx: rand(2.2, 5.2),
      vy: rand(-0.48, -0.12),
      width: rand(1.0, 2.3),
      alpha: rand(0.16, 0.40),
      color: isLime ? '215,255,63' : mainRgb
    };
  }

  function makeSpark(randomX = true) {
    const mainRgb = accentRgb();
    const r = Math.random();
    const color = r < 0.56 ? mainRgb : r < 0.82 ? '215,255,63' : r < 0.94 ? '235,248,255' : '255,158,71';
    return {
      x: randomX ? rand(0, W) : rand(-60, -10),
      y: rand(0, H),
      vx: rand(1.2, 3.9),
      vy: rand(-0.52, 0.14),
      size: rand(1.2, 2.8),
      tail: rand(12, 40),
      alpha: rand(0.24, 0.72),
      wobble: rand(0, Math.PI * 2),
      color
    };
  }

  function makePetal(randomX = true) {
    const isLime = Math.random() < 0.35;
    return {
      x: randomX ? rand(0, W) : rand(-40, -10),
      y: rand(0, H),
      vx: rand(1.8, 3.8),
      vy: rand(-0.32, 0.32),
      rx: rand(4.2, 8.8),
      ry: rand(1.2, 2.4),
      rot: rand(-0.5, 0.5),
      vrot: rand(-0.022, 0.022),
      alpha: rand(0.14, 0.42),
      color: isLime ? '215,255,63' : '118,238,228'
    };
  }

  function initEntities() {
    const p = PRESETS[level];
    const factor = (W < 760 ? 0.52 : 1) * SCALE;
    ribbons = Array.from({ length: Math.round(p.ribbons * factor) }, () => makeRibbon(true));
    sparks  = Array.from({ length: Math.round(p.sparks * factor) }, () => makeSpark(true));
    petals  = Array.from({ length: Math.round(p.petals * factor) }, () => makePetal(true));
  }

  function resize() {
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth;
    H = window.innerHeight;
    canvas.width = Math.round(W * DPR);
    canvas.height = Math.round(H * DPR);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    initEntities();
  }

  function applyScene(mode) {
    scene = mode;
    localStorage.setItem('sanlin_wind_scene_v6', mode);
    document.body.classList.toggle('scene-focus', mode === 'focus');
    document.body.classList.toggle('scene-none', mode === 'none');
    document.querySelectorAll('button[data-scene]').forEach(b => {
      b.classList.toggle('active', b.dataset.scene === mode);
    });
  }

  function applyLevel(lv) {
    level = lv;
    localStorage.setItem('sanlin_wind_level', lv);
    document.querySelectorAll('button[data-level]').forEach(b => {
      b.classList.toggle('active', b.dataset.level === lv);
    });
    initEntities();
  }

  // Narrow-screen scroll auto-fade: clear at top, gently dimmed while reading tables
  function syncScroll() {
    document.body.classList.toggle('scrolled', window.scrollY > 160);
  }
  window.addEventListener('scroll', syncScroll, { passive: true });
  syncScroll();

  // Collapsible wind popover in topbar / sidebar
  document.querySelectorAll('.wind-menu-wrap').forEach(wrap => {
    const btn = wrap.querySelector('.wind-toggle');
    const pop = wrap.querySelector('.wind-popover');
    if (!btn || !pop) return;
    btn.addEventListener('click', ev => {
      ev.stopPropagation();
      const willOpen = !pop.classList.contains('open');
      document.querySelectorAll('.wind-popover.open').forEach(p => p.classList.remove('open'));
      document.querySelectorAll('.wind-toggle[aria-expanded="true"]').forEach(b => b.setAttribute('aria-expanded', 'false'));
      if (willOpen) {
        pop.classList.add('open');
        btn.setAttribute('aria-expanded', 'true');
      }
    });
    pop.addEventListener('click', ev => ev.stopPropagation());
  });
  document.addEventListener('click', () => {
    document.querySelectorAll('.wind-popover.open').forEach(p => p.classList.remove('open'));
    document.querySelectorAll('.wind-toggle[aria-expanded="true"]').forEach(b => b.setAttribute('aria-expanded', 'false'));
  });
  document.addEventListener('keydown', ev => {
    if (ev.key === 'Escape') {
      document.querySelectorAll('.wind-popover.open').forEach(p => p.classList.remove('open'));
      document.querySelectorAll('.wind-toggle[aria-expanded="true"]').forEach(b => b.setAttribute('aria-expanded', 'false'));
    }
  });

  window.addEventListener('resize', resize);
  window.addEventListener('pointermove', e => { pointer.x = e.clientX; pointer.y = e.clientY; pointer.active = true; });
  window.addEventListener('pointerleave', () => { pointer.active = false; });

  document.querySelectorAll('button[data-level]').forEach(b => {
    b.addEventListener('click', () => applyLevel(b.dataset.level));
  });
  document.querySelectorAll('button[data-scene]').forEach(b => {
    b.addEventListener('click', () => applyScene(b.dataset.scene));
  });

  resize();
  applyLevel(level);
  applyScene(scene);

  let t = 0;
  function frame() {
    ctx.clearRect(0, 0, W, H);
    const p = PRESETS[level];
    if (p.speed > 0 && !reduced) {
      t += 0.016 * p.speed;
      for (const r of ribbons) {
        r.x += r.vx * p.speed;
        r.y += r.vy * p.speed;
        if (r.x > W + 160 || r.y < -80) Object.assign(r, makeRibbon(false));
        const g = ctx.createLinearGradient(r.x, r.y, r.x + r.len, r.y);
        const a = Math.min(0.65, r.alpha * p.alpha);
        g.addColorStop(0, `rgba(${r.color},0)`);
        g.addColorStop(0.5, `rgba(${r.color},${a})`);
        g.addColorStop(1, `rgba(${r.color},0)`);
        ctx.strokeStyle = g;
        ctx.lineWidth = r.width;
        ctx.beginPath();
        const segs = 12;
        for (let i = 0; i <= segs; i++) {
          const f = i / segs;
          const px = r.x + r.len * f;
          const py = r.y + Math.sin(px * r.freq + r.phase + t * 2.2) * r.amp;
          if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.stroke();
      }
      for (const s of sparks) {
        s.x += s.vx * p.speed;
        s.y += (s.vy + Math.sin(t * 2 + s.wobble) * 0.25) * p.speed;
        if (pointer.active) {
          const dx = s.x - pointer.x, dy = s.y - pointer.y;
          const d2 = dx * dx + dy * dy;
          if (d2 < 15000 && d2 > 1) { s.x += (dx / Math.sqrt(d2)) * 1.4; s.y += (dy / Math.sqrt(d2)) * 1.4; }
        }
        if (s.x > W + 40 || s.y < -30 || s.y > H + 30) Object.assign(s, makeSpark(false));
        const a = Math.min(0.85, s.alpha * p.alpha);
        const g = ctx.createLinearGradient(s.x - s.tail, s.y, s.x, s.y);
        g.addColorStop(0, `rgba(${s.color},0)`);
        g.addColorStop(1, `rgba(${s.color},${a})`);
        ctx.strokeStyle = g;
        ctx.lineWidth = s.size;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(s.x - s.tail, s.y - s.vy * 4);
        ctx.lineTo(s.x, s.y);
        ctx.stroke();
      }
      for (const pt of petals) {
        pt.x += pt.vx * p.speed;
        pt.y += (pt.vy + Math.sin(t * 1.6 + pt.rot) * 0.35) * p.speed;
        pt.rot += pt.vrot * p.speed;
        if (pt.x > W + 40 || pt.y < -30 || pt.y > H + 30) Object.assign(pt, makePetal(false));
        ctx.save();
        ctx.translate(pt.x, pt.y);
        ctx.rotate(pt.rot);
        ctx.fillStyle = `rgba(${pt.color},${Math.min(0.6, pt.alpha * p.alpha)})`;
        ctx.beginPath();
        ctx.ellipse(0, 0, pt.rx, pt.ry, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
    requestAnimationFrame(frame);
  }
  frame();
})();
