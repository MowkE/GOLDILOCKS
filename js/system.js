// system.js
// Board 1: build a star from its mass, place a planet, find liquid water.

import * as P from './physics.js';

const state = {
  mass: 1.0,
  aAU: 1.0,
  albedo: 0.30,
  greenhouse: 33,
  phase: 0,
  d: null, // derived bundle
};

// log-scale distance slider mapping: 0..1000 -> 0.01..10 AU
const DIST_LO = -2, DIST_HI = 1;
function sliderToAU(v) { return Math.pow(10, DIST_LO + (v / 1000) * (DIST_HI - DIST_LO)); }
function auToSlider(a) {
  const t = (Math.log10(a) - DIST_LO) / (DIST_HI - DIST_LO);
  return Math.round(Math.min(1, Math.max(0, t)) * 1000);
}

/** the planet as currently built, for boards that inherit it */
export function currentConditions() {
  if (!state.d) derive();
  return {
    tsurf: state.d.tsurf,
    teq: state.d.teq,
    locked: state.d.locked,
    starTeff: state.d.star.teff,
    aAU: state.aAU,
    greenhouse: state.greenhouse,
  };
}

function derive() {
  const star = P.starFromMass(state.mass);
  const teq = P.equilibriumTemp(star.teff, star.radius, state.aAU, state.albedo);
  const tsurf = P.surfaceTemp(teq, state.greenhouse);
  state.d = {
    star,
    starColor: P.blackbodyCSS(star.teff),
    teq,
    tsurf,
    state: P.waterState(tsurf),
    hz: P.habitableZone(star.lum),
    insol: P.insolation(star.lum, state.aAU),
    period: P.orbitalPeriodDays(state.aAU, state.mass),
    lockR: P.tidalLockRadius(state.mass),
  };
  state.d.locked = state.aAU < state.d.lockR;
}

function refresh(app) {
  const d = state.d;
  document.getElementById('sys-mass-out').textContent = `${P.fmt(state.mass, 2)} x Sun`;
  document.getElementById('sys-dist-out').textContent =
    state.aAU < 0.1 ? `${P.fmt(state.aAU, 3)} AU` : `${P.fmt(state.aAU, 2)} AU`;
  document.getElementById('sys-albedo-out').textContent = P.fmt(state.albedo, 2);
  document.getElementById('sys-green-out').textContent = `+${Math.round(state.greenhouse)} K`;

  document.querySelectorAll('#sys-star-chips .chip').forEach(c => {
    c.classList.toggle('active', Math.abs(parseFloat(c.dataset.mass) - state.mass) < 0.01);
  });

  const verdictText = {
    liquid: 'liquid water possible',
    frozen: 'frozen, too cold',
    steam: 'too hot for liquid water',
  }[d.state];

  app.setReadouts([
    { label: 'star luminosity', value: `${P.fmt(d.star.lum, 3)} x Sun` },
    { label: 'star temperature', value: `${Math.round(d.star.teff)} K` },
    { label: 'star radius', value: `${P.fmt(d.star.radius, 2)} x Sun` },
    { label: 'starlight at planet', value: `${P.fmt(d.insol, 2)} x Earth` },
    { label: 'bare rock temp', value: `${P.fmt(d.teq, 1)} K` },
    { label: 'surface temp', value: `${P.fmt(d.tsurf, 1)} K`, verdict: d.state },
    { label: 'verdict', value: verdictText, verdict: d.state },
    { label: 'habitable zone', value: `${P.fmt(d.hz.inner, 2)} to ${P.fmt(d.hz.outer, 2)} AU` },
    {
      label: 'year length',
      value: d.period < 1200 ? `${P.fmt(d.period, 1)} days` : `${P.fmt(d.period / P.YEAR_DAYS, 2)} years`,
    },
    {
      label: 'tidal locking',
      value: d.locked ? `likely, inside ${P.fmt(d.lockR, 2)} AU` : `unlikely, outside ${P.fmt(d.lockR, 2)} AU`,
    },
  ]);
  app.setWaterLine(d.teq, d.tsurf);
}

function syncSliders() {
  document.getElementById('sys-mass').value = state.mass;
  document.getElementById('sys-dist').value = auToSlider(state.aAU);
  document.getElementById('sys-albedo').value = state.albedo;
  document.getElementById('sys-green').value = state.greenhouse;
}

// ------------------------------------------------------------- drawing

// radial map: log distance to pixels
function makeScale(w, h) {
  const maxR = Math.min(w, h) / 2 - 24;
  const r0 = 38;
  const lo = Math.log10(0.008), hi = Math.log10(12);
  return a => r0 + (maxR - r0) * (Math.log10(a) - lo) / (hi - lo);
}

function draw(app) {
  const { ctx, width: w, height: h } = app;
  const d = state.d;
  const cx = w / 2, cy = h / 2;
  const rpx = makeScale(w, h);
  const maxR = Math.min(w, h) / 2 - 24;

  ctx.clearRect(0, 0, w, h);

  // temperature regions: hot inside the zone, cold beyond it
  const rIn = rpx(d.hz.inner), rOut = Math.min(rpx(d.hz.outer), maxR);
  ctx.globalAlpha = 0.07;
  ctx.fillStyle = app.color.magma;
  ctx.beginPath(); ctx.arc(cx, cy, rIn, 0, 7); ctx.fill();
  if (maxR > rOut) {
    ctx.globalAlpha = 0.05;
    ctx.strokeStyle = app.color.floe;
    ctx.lineWidth = maxR - rOut;
    ctx.beginPath(); ctx.arc(cx, cy, (maxR + rOut) / 2, 0, 7); ctx.stroke();
  }
  // the habitable zone band
  if (rOut > rIn) {
    ctx.globalAlpha = 0.17;
    ctx.strokeStyle = app.color.kelp;
    ctx.lineWidth = rOut - rIn;
    ctx.beginPath(); ctx.arc(cx, cy, (rIn + rOut) / 2, 0, 7); ctx.stroke();
    ctx.globalAlpha = 0.5;
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(cx, cy, rIn, 0, 7); ctx.stroke();
    ctx.beginPath(); ctx.arc(cx, cy, rOut, 0, 7); ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // habitable zone label
  ctx.font = '9px "Martian Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillStyle = app.color.kelp;
  ctx.fillText('HABITABLE ZONE', cx, cy - (rIn + rOut) / 2 + 3);

  // distance axis with log ticks
  ctx.strokeStyle = 'rgba(143,179,190,0.3)';
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(cx + 30, cy); ctx.lineTo(cx + maxR, cy); ctx.stroke();
  ctx.fillStyle = app.color.mist;
  ctx.font = '8.5px "Martian Mono", monospace';
  for (const [a, label] of [[0.01, '0.01'], [0.1, '0.1'], [1, '1'], [10, '10 AU']]) {
    const x = cx + rpx(a);
    ctx.strokeStyle = 'rgba(143,179,190,0.5)';
    ctx.beginPath(); ctx.moveTo(x, cy - 4); ctx.lineTo(x, cy + 4); ctx.stroke();
    ctx.fillText(label, x, cy + 15);
  }

  // tidal lock circle, an estimate
  const rLock = rpx(d.lockR);
  ctx.strokeStyle = 'rgba(255,122,92,0.45)';
  ctx.setLineDash([4, 5]);
  ctx.beginPath(); ctx.arc(cx, cy, rLock, 0, 7); ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = 'rgba(255,122,92,0.75)';
  ctx.fillText('TIDAL LOCK (EST.)', cx - rLock * 0.71, cy + rLock * 0.71 + 12);

  // orbit
  const rOrb = rpx(state.aAU);
  ctx.strokeStyle = 'rgba(234,244,241,0.3)';
  ctx.beginPath(); ctx.arc(cx, cy, rOrb, 0, 7); ctx.stroke();

  // star, its true blackbody color
  const rs = Math.min(30, 7 + 15 * Math.sqrt(d.star.radius));
  const glow = ctx.createRadialGradient(cx, cy, rs * 0.4, cx, cy, rs * 3.4);
  glow.addColorStop(0, d.starColor);
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.globalAlpha = 0.35;
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(cx, cy, rs * 3.4, 0, 7); ctx.fill();
  ctx.globalAlpha = 1;
  ctx.fillStyle = d.starColor;
  ctx.beginPath(); ctx.arc(cx, cy, rs, 0, 7); ctx.fill();

  // planet, colored by the water verdict, lit side facing the star
  const px = cx + rOrb * Math.cos(state.phase);
  const py = cy + rOrb * Math.sin(state.phase);
  const pr = 7;
  ctx.fillStyle = app.stateColor(d.state);
  ctx.beginPath(); ctx.arc(px, py, pr, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(4,12,18,0.45)';
  ctx.beginPath();
  ctx.arc(px, py, pr, state.phase - Math.PI / 2, state.phase + Math.PI / 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(234,244,241,0.8)';
  ctx.beginPath(); ctx.arc(px, py, pr, 0, 7); ctx.stroke();

  if (d.locked) {
    ctx.fillStyle = app.color.magma;
    ctx.textAlign = px > cx ? 'left' : 'right';
    ctx.fillText('TIDALLY LOCKED', px + (px > cx ? 12 : -12), py - 10);
    ctx.textAlign = 'center';
  }
}

// -------------------------------------------------------------- board API

export const systemBoard = {
  id: 'system',
  hint: 'Slide the star, drag the planet. Chips are shortcuts. Nothing here is typed in, every readout is derived live.',

  init(app) {
    derive();
    const on = (id, fn) => document.getElementById(id).addEventListener('input', e => {
      fn(parseFloat(e.target.value));
      derive();
      refresh(app);
    });
    on('sys-mass', v => { state.mass = v; });
    on('sys-dist', v => { state.aAU = sliderToAU(v); });
    on('sys-albedo', v => { state.albedo = v; });
    on('sys-green', v => { state.greenhouse = v; });

    document.querySelectorAll('#sys-star-chips .chip').forEach(chip => {
      chip.addEventListener('click', () => {
        state.mass = parseFloat(chip.dataset.mass);
        document.getElementById('sys-mass').value = state.mass;
        derive();
        refresh(app);
      });
    });

    document.getElementById('sys-earth').addEventListener('click', () => {
      this.load(app, { mass: 1.0, aAU: 1.0, albedo: 0.30, greenhouse: 33 });
    });
  },

  // called by the worlds board and the Earth preset
  load(app, p) {
    state.mass = Math.min(2, Math.max(0.08, p.mass));
    state.aAU = Math.min(10, Math.max(0.01, p.aAU));
    state.albedo = p.albedo ?? 0.30;
    state.greenhouse = p.greenhouse ?? 0;
    syncSliders();
    derive();
    if (app.mode === 'system') refresh(app);
  },

  enter(app) {
    app.setHint(this.hint);
    derive();
    refresh(app);
  },

  frame(app, dt) {
    // animation is sped up for visibility; readout numbers are the truth
    const visSec = Math.min(45, Math.max(2.5, 8 * Math.sqrt(state.d.period / P.YEAR_DAYS)));
    state.phase += dt * 2 * Math.PI / visSec;
    draw(app);
  },
};
