// transit.js
// Board 2: edge-on transit with a live light curve.

import * as P from './physics.js';

const LIMB_U = 0.6; // linear limb darkening coefficient, close to the Sun's

const state = {
  mass: 1.0,
  rEarth: P.R_JUPITER / P.R_EARTH, // Jupiter preset by default
  aAU: 5.2,
  limb: true,
  phase: 0, // 0..1 animation progress
  d: null,
};

// log sliders
function logMap(v, lo, hi) { return Math.pow(10, lo + (v / 1000) * (hi - lo)); }
function logUnmap(x, lo, hi) {
  return Math.round(Math.min(1, Math.max(0, (Math.log10(x) - lo) / (hi - lo))) * 1000);
}
const R_LO = Math.log10(0.3), R_HI = Math.log10(25);
const A_LO = -2, A_HI = 1;

const PRESETS = {
  jupiter: { mass: 1.0, rEarth: P.R_JUPITER / P.R_EARTH, aAU: 5.2 },
  earth: { mass: 1.0, rEarth: 1.0, aAU: 1.0 },
  hot: { mass: 1.1, rEarth: 15.1, aAU: 0.047 },
};

function derive() {
  const star = P.starFromMass(state.mass);
  const rsM = star.radius * P.R_SUN;
  const rpM = state.rEarth * P.R_EARTH;
  const k = rpM / rsM;
  const u = state.limb ? LIMB_U : 0;
  const period = P.orbitalPeriodDays(state.aAU, state.mass);
  const duration = P.transitDurationHours(period, state.aAU, rsM, rpM);
  const speed = P.orbitalSpeed(state.aAU, state.mass);

  // light curve, numerically integrated over the crossing window
  const halfH = duration * 0.75 + 0.02;
  const N = 260;
  const curve = new Array(N);
  for (let i = 0; i < N; i++) {
    const tH = -halfH + (i / (N - 1)) * 2 * halfH;
    const dFrac = Math.abs(tH * 3600 * speed) / rsM;
    curve[i] = { tH, flux: P.transitFlux(dFrac, k, u) };
  }
  let minFlux = 1;
  for (const pt of curve) minFlux = Math.min(minFlux, pt.flux);

  state.d = {
    star,
    starRGB: P.blackbodyRGB(star.teff),
    starColor: P.blackbodyCSS(star.teff),
    k,
    depth: P.transitDepth(rpM, rsM),
    period,
    duration,
    speed,
    halfH,
    curve,
    minFlux,
    u,
    teqBare: P.equilibriumTemp(star.teff, star.radius, state.aAU, 0),
  };
}

function refresh(app) {
  const d = state.d;
  document.getElementById('tr-mass-out').textContent = `${P.fmt(state.mass, 2)} x Sun`;
  document.getElementById('tr-radius-out').textContent = `${P.fmt(state.rEarth, 2)} x Earth`;
  document.getElementById('tr-dist-out').textContent =
    state.aAU < 0.1 ? `${P.fmt(state.aAU, 3)} AU` : `${P.fmt(state.aAU, 2)} AU`;

  document.querySelectorAll('#tr-chips .chip').forEach(c => {
    const p = PRESETS[c.dataset.preset];
    c.classList.toggle('active',
      Math.abs(p.mass - state.mass) < 0.01 &&
      Math.abs(p.rEarth - state.rEarth) < 0.05 &&
      Math.abs(p.aAU - state.aAU) < 0.01);
  });

  const pct = d.depth * 100;
  const depthStr = d.k >= 1
    ? 'planet covers the star'
    : (pct >= 0.01 ? `${P.fmt(pct, 3)} %` : `${pct.toFixed(4)} %`);

  app.setReadouts([
    { label: 'star luminosity', value: `${P.fmt(d.star.lum, 3)} x Sun` },
    { label: 'star temperature', value: `${Math.round(d.star.teff)} K` },
    { label: 'star radius', value: `${P.fmt(d.star.radius, 2)} x Sun` },
    { label: 'size ratio Rp/Rs', value: P.fmt(d.k, 4) },
    { label: 'transit depth', value: depthStr },
    {
      label: 'orbital period',
      value: d.period < 1200 ? `${P.fmt(d.period, 1)} days` : `${P.fmt(d.period / P.YEAR_DAYS, 2)} years`,
    },
    { label: 'transit duration', value: `${P.fmt(d.duration, 1)} hours` },
    { label: 'orbital speed', value: `${P.fmt(d.speed / 1000, 1)} km/s` },
    { label: 'bare rock temp', value: `${P.fmt(d.teqBare, 0)} K` },
  ]);
  app.setWaterLine(d.teqBare, d.teqBare);
}

function syncSliders() {
  document.getElementById('tr-mass').value = state.mass;
  document.getElementById('tr-radius').value = logUnmap(state.rEarth, R_LO, R_HI);
  document.getElementById('tr-dist').value = logUnmap(state.aAU, A_LO, A_HI);
  document.getElementById('tr-limb').checked = state.limb;
}

// ------------------------------------------------------------- drawing

function niceStep(raw) {
  for (const s of [0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50, 100, 500, 2000]) {
    if (raw <= s) return s;
  }
  return 5000;
}

function draw(app) {
  const { ctx, width: w, height: h } = app;
  const d = state.d;
  ctx.clearRect(0, 0, w, h);

  // ---- star view, top
  const cy1 = h * 0.30;
  const rsPx = Math.min(h * 0.22, w * 0.18);
  const kPx = Math.max(1, d.k * rsPx);

  // limb darkened disk in the star's true color
  const grad = ctx.createRadialGradient(w / 2, cy1, 0, w / 2, cy1, rsPx);
  for (let i = 0; i <= 8; i++) {
    const rf = i / 8;
    const inten = P.limbIntensity(rf * 0.999, d.u);
    grad.addColorStop(rf,
      `rgb(${Math.round(d.starRGB.r * inten)},${Math.round(d.starRGB.g * inten)},${Math.round(d.starRGB.b * inten)})`);
  }
  ctx.fillStyle = grad;
  ctx.beginPath(); ctx.arc(w / 2, cy1, rsPx, 0, 7); ctx.fill();

  // transit path
  ctx.strokeStyle = 'rgba(143,179,190,0.35)';
  ctx.setLineDash([3, 5]);
  ctx.beginPath();
  ctx.moveTo(w / 2 - rsPx * 1.6 - kPx, cy1);
  ctx.lineTo(w / 2 + rsPx * 1.6 + kPx, cy1);
  ctx.stroke();
  ctx.setLineDash([]);

  // planet; with reduced motion it rests at mid transit and the curve is complete
  const lim = 1.35 * (1 + d.k);
  const xFrac = app.reducedMotion ? 0 : -lim + state.phase * 2 * lim;
  const px = w / 2 + xFrac * rsPx;
  ctx.fillStyle = '#06141f';
  ctx.beginPath(); ctx.arc(px, cy1, kPx, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(156,207,242,0.55)';
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.arc(px, cy1, kPx, 0, 7); ctx.stroke();

  ctx.fillStyle = app.color.mist;
  ctx.font = '8.5px "Martian Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('STAR AND PLANET AT TRUE RELATIVE SCALE, CROSSING SLOWED FOR YOUR EYES',
    w / 2, cy1 + rsPx + 18);

  // ---- light curve, bottom
  const gx0 = 64, gx1 = w - 24;
  const gy0 = h * 0.56, gy1 = h - 34;
  const depthFrac = Math.max(1 - d.minFlux, 1e-7);
  const fLo = 1 - depthFrac * 1.25;
  const fHi = 1 + depthFrac * 0.18;
  const fy = f => gy1 + (f - fLo) / (fHi - fLo) * (gy0 - gy1);
  const tx = tH => gx0 + (tH + d.halfH) / (2 * d.halfH) * (gx1 - gx0);

  // frame
  ctx.strokeStyle = 'rgba(30,66,88,0.9)';
  ctx.strokeRect(gx0, gy0, gx1 - gx0, gy1 - gy0);

  // baseline at 100 percent
  ctx.strokeStyle = 'rgba(234,244,241,0.25)';
  ctx.setLineDash([4, 4]);
  ctx.beginPath(); ctx.moveTo(gx0, fy(1)); ctx.lineTo(gx1, fy(1)); ctx.stroke();
  ctx.setLineDash([]);
  ctx.textAlign = 'right';
  ctx.fillStyle = app.color.mist;
  ctx.fillText('100%', gx0 - 6, fy(1) + 3);

  // depth guide from the numeric curve floor
  const floorPct = 100 * (1 - depthFrac);
  ctx.fillText(
    depthFrac * 100 >= 0.01 ? `${floorPct.toFixed(3)}%` : `${floorPct.toFixed(5)}%`,
    gx0 - 6, fy(d.minFlux) + 3);

  // x ticks in derived hours
  const step = niceStep((2 * d.halfH) / 5);
  ctx.textAlign = 'center';
  for (let tH = 0; tH <= d.halfH; tH += step) {
    for (const s of tH === 0 ? [0] : [-1, 1]) {
      const x = tx(s * tH);
      ctx.strokeStyle = 'rgba(143,179,190,0.4)';
      ctx.beginPath(); ctx.moveTo(x, gy1); ctx.lineTo(x, gy1 + 4); ctx.stroke();
      const lab = parseFloat(Math.abs(s * tH).toPrecision(3));
      ctx.fillText(`${s * tH < 0 ? '−' : ''}${lab}`, x, gy1 + 14);
    }
  }
  ctx.fillText('HOURS FROM MID TRANSIT', (gx0 + gx1) / 2, gy1 + 26);
  ctx.save();
  ctx.translate(16, (gy0 + gy1) / 2);
  ctx.rotate(-Math.PI / 2);
  ctx.fillText('BRIGHTNESS', 0, 0);
  ctx.restore();

  // curve drawn live, synced to the crossing
  const tNowH = app.reducedMotion
    ? Infinity
    : xFrac * (d.star.radius * P.R_SUN) / d.speed / 3600;
  ctx.strokeStyle = app.color.kelp;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  let headX = null, headY = null;
  for (const pt of d.curve) {
    if (pt.tH > tNowH) break;
    const x = tx(pt.tH), y = fy(pt.flux);
    if (headX === null) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    headX = x; headY = y;
  }
  ctx.stroke();
  ctx.lineWidth = 1;
  if (headX !== null) {
    ctx.fillStyle = app.color.foam;
    ctx.beginPath(); ctx.arc(headX, headY, 3, 0, 7); ctx.fill();
  }
}

// -------------------------------------------------------------- board API

export const transitBoard = {
  id: 'transit',
  hint: 'Pick a preset, then stretch the planet or its orbit. The dip and its clock are computed, never drawn by hand.',

  init(app) {
    derive();
    syncSliders();
    const on = (id, fn) => document.getElementById(id).addEventListener('input', e => {
      fn(e.target);
      derive();
      refresh(app);
    });
    on('tr-mass', el => { state.mass = parseFloat(el.value); });
    on('tr-radius', el => { state.rEarth = logMap(parseFloat(el.value), R_LO, R_HI); });
    on('tr-dist', el => { state.aAU = logMap(parseFloat(el.value), A_LO, A_HI); });
    on('tr-limb', el => { state.limb = el.checked; });

    document.querySelectorAll('#tr-chips .chip').forEach(chip => {
      chip.addEventListener('click', () => {
        Object.assign(state, PRESETS[chip.dataset.preset]);
        state.phase = 0;
        syncSliders();
        derive();
        refresh(app);
      });
    });
  },

  enter(app) {
    app.setHint(this.hint);
    derive();
    refresh(app);
  },

  frame(app, dt) {
    // one crossing every few seconds, with a short hold before it repeats
    state.phase += dt / 7;
    if (state.phase > 1.18) state.phase = 0;
    draw(app);
  },
};
