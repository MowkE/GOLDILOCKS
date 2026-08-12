// worlds.js
// Board 3: real measured systems, with everything else derived live.
// Star and planet values below are observational data (published measurements,
// lightly rounded). They are the only numbers in this project that are typed
// in rather than computed, and the UI tags them DATA.

import * as P from './physics.js';

export const CATALOG = [
  {
    id: 'sun',
    star: { name: 'Sun', note: 'G2, our star', mass: 1.0, radius: 1.0, teff: 5772 },
    worlds: [
      { id: 'venus', name: 'Venus', aAU: 0.723, rEarth: 0.949, albedo: 0.77, albedoKnown: true, obsPeriod: 224.7, obsSurface: 737 },
      { id: 'earth', name: 'Earth', aAU: 1.0, rEarth: 1.0, albedo: 0.306, albedoKnown: true, obsPeriod: 365.25, obsSurface: 288, greenhouse: 33 },
      { id: 'mars', name: 'Mars', aAU: 1.524, rEarth: 0.532, albedo: 0.25, albedoKnown: true, obsPeriod: 687.0, obsSurface: 210 },
    ],
  },
  {
    id: 'trappist1',
    star: { name: 'TRAPPIST-1', note: 'M8 ultracool dwarf, 40 light years', mass: 0.089, radius: 0.119, teff: 2566 },
    worlds: [
      { id: 't1b', name: 'TRAPPIST-1 b', aAU: 0.01154, rEarth: 1.116, obsPeriod: 1.511 },
      { id: 't1c', name: 'TRAPPIST-1 c', aAU: 0.01580, rEarth: 1.097, obsPeriod: 2.422 },
      { id: 't1d', name: 'TRAPPIST-1 d', aAU: 0.02227, rEarth: 0.788, obsPeriod: 4.049 },
      { id: 't1e', name: 'TRAPPIST-1 e', aAU: 0.02925, rEarth: 0.920, obsPeriod: 6.101 },
      { id: 't1f', name: 'TRAPPIST-1 f', aAU: 0.03849, rEarth: 1.045, obsPeriod: 9.207 },
      { id: 't1g', name: 'TRAPPIST-1 g', aAU: 0.04683, rEarth: 1.129, obsPeriod: 12.352 },
      { id: 't1h', name: 'TRAPPIST-1 h', aAU: 0.06189, rEarth: 0.755, obsPeriod: 18.773 },
    ],
  },
  {
    id: 'proxima',
    star: { name: 'Proxima Centauri', note: 'M5.5, the closest star, 4.2 light years', mass: 0.122, radius: 0.154, teff: 3042 },
    worlds: [
      { id: 'proximab', name: 'Proxima b', aAU: 0.04857, rEarth: 1.1, rEstimated: true, obsPeriod: 11.19 },
    ],
  },
  {
    id: 'kepler452',
    star: { name: 'Kepler-452', note: 'G2, 1800 light years', mass: 1.037, radius: 1.11, teff: 5757 },
    worlds: [
      { id: 'kepler452b', name: 'Kepler-452b', aAU: 1.046, rEarth: 1.63, obsPeriod: 384.84 },
    ],
  },
  {
    id: 'toi700',
    star: { name: 'TOI-700', note: 'M2 dwarf, 101 light years', mass: 0.416, radius: 0.420, teff: 3480 },
    worlds: [
      { id: 'toi700d', name: 'TOI-700 d', aAU: 0.163, rEarth: 1.19, obsPeriod: 37.42 },
    ],
  },
];

// Everything below computes from the data above.
export function deriveSystem(sys) {
  const lum = P.luminosityFromRT(sys.star.radius, sys.star.teff);
  const hz = P.habitableZone(lum);
  const worlds = sys.worlds.map(wld => {
    const albedo = wld.albedoKnown ? wld.albedo : 0;
    const teq = P.equilibriumTemp(sys.star.teff, sys.star.radius, wld.aAU, albedo);
    const zone = wld.aAU < hz.inner ? 'hot' : (wld.aAU > hz.outer ? 'cold' : 'in');
    // within 4 percent of an edge counts as borderline, science is not a cliff
    const edge = Math.min(
      Math.abs(wld.aAU - hz.inner) / hz.inner,
      Math.abs(wld.aAU - hz.outer) / hz.outer) < 0.04;
    return {
      ...wld,
      albedoUsed: albedo,
      teq,
      zone,
      edge,
      period: P.orbitalPeriodDays(wld.aAU, sys.star.mass),
    };
  });
  return { ...sys, lum, hz, starColor: P.blackbodyCSS(sys.star.teff), worlds };
}

// ---------------------------------------------------------------- state

const state = {
  systems: CATALOG.map(deriveSystem),
  selected: 'earth',
  hits: [], // canvas hit areas
};

function findWorld(id) {
  for (const sys of state.systems) {
    for (const wld of sys.worlds) {
      if (wld.id === id) return { sys, wld };
    }
  }
  return null;
}

const ZONE_STATE = { in: 'liquid', hot: 'steam', cold: 'frozen' };
const ZONE_TEXT = {
  in: 'in the habitable zone',
  hot: 'too close, too hot',
  cold: 'too far, frozen',
};

function refresh(app) {
  const { sys, wld } = findWorld(state.selected);

  document.querySelectorAll('.world-btn').forEach(b => {
    b.classList.toggle('active', b.dataset.world === state.selected);
  });

  const rows = [
    { label: 'world', value: wld.name },
    { label: 'its star', value: `${P.fmt(sys.star.mass, 3)} x Sun, ${sys.star.teff} K`, data: true },
    { label: 'star radius', value: `${P.fmt(sys.star.radius, 3)} x Sun`, data: true },
    { label: 'star luminosity', value: `${P.fmt(sys.lum, 3)} x Sun` },
    { label: 'habitable zone', value: `${P.fmt(sys.hz.inner, 2)} to ${P.fmt(sys.hz.outer, 2)} AU` },
    { label: 'orbit distance', value: `${P.fmt(wld.aAU, 3)} AU`, data: true },
    {
      label: 'planet size',
      value: wld.rEstimated ? `~${P.fmt(wld.rEarth, 2)} x Earth, estimate` : `${P.fmt(wld.rEarth, 2)} x Earth`,
      data: !wld.rEstimated,
    },
    {
      label: 'albedo used',
      value: wld.albedoKnown ? P.fmt(wld.albedoUsed, 2) : '0, bare rock',
      data: wld.albedoKnown,
    },
    { label: 'equilibrium temp', value: `${P.fmt(wld.teq, 0)} K` },
  ];
  if (wld.obsSurface) {
    rows.push({ label: 'real surface temp', value: `${wld.obsSurface} K`, data: true });
  }
  rows.push(
    { label: 'year, derived', value: `${P.fmt(wld.period, wld.period < 30 ? 2 : 1)} days` },
    { label: 'year, measured', value: `${P.fmt(wld.obsPeriod, wld.obsPeriod < 30 ? 2 : 1)} days`, data: true },
    {
      label: 'verdict',
      value: wld.edge ? 'borderline, right on the zone edge' : ZONE_TEXT[wld.zone],
      verdict: ZONE_STATE[wld.zone],
    },
  );
  app.setReadouts(rows);
  app.setWaterLine(wld.teq, wld.obsSurface ?? wld.teq);
}

function select(app, id, announce) {
  state.selected = id;
  const { sys, wld } = findWorld(id);
  app.loadIntoSystem({
    mass: sys.star.mass,
    aAU: wld.aAU,
    albedo: wld.albedoUsed,
    greenhouse: wld.greenhouse ?? 0,
  });
  refresh(app);
  if (announce) {
    app.setHint(`${wld.name} is loaded into the System board. Open the System tab to experiment on it.`);
  }
}

// ------------------------------------------------------------- drawing

const A_LO = Math.log10(0.008), A_HI = Math.log10(3);

/** greedy two-line wrap on comma boundaries, sized to the label column */
function wrapNote(note) {
  const parts = note.split(', ');
  const lines = [''];
  for (const p of parts) {
    const probe = lines[lines.length - 1] ? lines[lines.length - 1] + ', ' + p : p;
    if (probe.length <= 26 || !lines[lines.length - 1]) lines[lines.length - 1] = probe;
    else lines.push(p);
  }
  return lines.slice(0, 2);
}

function draw(app) {
  const { ctx, width: w, height: h } = app;
  ctx.clearRect(0, 0, w, h);
  state.hits = [];

  const x0 = 214, x1 = w - 26;
  const ax = a => x0 + (Math.log10(a) - A_LO) / (A_HI - A_LO) * (x1 - x0);
  const top = 14, bottom = h - 26;
  const rowH = (bottom - top) / state.systems.length;

  // shared distance grid
  ctx.font = '8.5px "Martian Mono", monospace';
  ctx.textAlign = 'center';
  for (const [a, label] of [[0.01, '0.01 AU'], [0.1, '0.1 AU'], [1, '1 AU']]) {
    const x = ax(a);
    ctx.strokeStyle = 'rgba(234,244,241,0.07)';
    ctx.beginPath(); ctx.moveTo(x, top); ctx.lineTo(x, bottom); ctx.stroke();
    ctx.fillStyle = app.color.mist;
    ctx.fillText(label, x, bottom + 14);
  }

  state.systems.forEach((sys, i) => {
    const cy = top + i * rowH + rowH * 0.52;

    if (i > 0) {
      ctx.strokeStyle = 'rgba(30,66,88,0.6)';
      ctx.beginPath(); ctx.moveTo(14, top + i * rowH); ctx.lineTo(w - 14, top + i * rowH); ctx.stroke();
    }

    // star name and note, wrapped clear of the star dot
    ctx.textAlign = 'left';
    ctx.fillStyle = app.color.foam;
    ctx.font = '10px "Martian Mono", monospace';
    ctx.fillText(sys.star.name.toUpperCase(), 14, cy - 12);
    ctx.fillStyle = app.color.mist;
    ctx.font = '8px "Martian Mono", monospace';
    wrapNote(sys.star.note).forEach((line, k) => ctx.fillText(line, 14, cy + 1 + k * 11));

    // axis
    ctx.strokeStyle = 'rgba(143,179,190,0.25)';
    ctx.beginPath(); ctx.moveTo(x0, cy); ctx.lineTo(x1, cy); ctx.stroke();

    // habitable zone band, derived
    const bx0 = ax(sys.hz.inner), bx1 = ax(sys.hz.outer);
    ctx.fillStyle = 'rgba(63,217,164,0.16)';
    ctx.beginPath();
    ctx.roundRect(bx0, cy - 9, bx1 - bx0, 18, 9);
    ctx.fill();
    ctx.strokeStyle = 'rgba(63,217,164,0.45)';
    ctx.stroke();

    // the star itself, true blackbody color
    const rs = 4 + 6 * Math.sqrt(sys.star.radius);
    ctx.fillStyle = sys.starColor;
    ctx.beginPath(); ctx.arc(x0 - 26, cy, rs, 0, 7); ctx.fill();

    // planets
    sys.worlds.forEach((wld, j) => {
      const x = ax(wld.aAU);
      const r = 3 + 2.5 * Math.sqrt(wld.rEarth);
      const zoneColor = wld.zone === 'in' ? app.color.kelp
        : wld.zone === 'hot' ? app.color.magma : app.color.floe;
      ctx.fillStyle = zoneColor;
      ctx.beginPath(); ctx.arc(x, cy, r, 0, 7); ctx.fill();

      if (wld.id === state.selected) {
        ctx.strokeStyle = app.color.foam;
        ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.arc(x, cy, r + 3.5, 0, 7); ctx.stroke();
        ctx.lineWidth = 1;
      }

      // short label, alternating above and below to avoid collisions
      const short = wld.name.includes('TRAPPIST') ? wld.name.slice(-1) : wld.name.split(' ')[0];
      ctx.fillStyle = wld.id === state.selected ? app.color.foam : app.color.mist;
      ctx.textAlign = 'center';
      ctx.font = '8px "Martian Mono", monospace';
      ctx.fillText(short, x, cy + (j % 2 === 0 ? r + 12 : -r - 6));

      state.hits.push({ x, y: cy, r: Math.max(r + 5, 9), id: wld.id });
    });
  });
}

// -------------------------------------------------------------- board API

export const worldsBoard = {
  id: 'worlds',
  hint: 'Click any world, on the chart or in the list. Its real numbers load into the System board.',

  init(app) {
    // build the world list buttons
    const list = document.getElementById('world-list');
    for (const sys of state.systems) {
      const group = document.createElement('div');
      group.className = 'world-group';
      const head = document.createElement('h3');
      head.textContent = sys.star.name;
      group.appendChild(head);
      for (const wld of sys.worlds) {
        const btn = document.createElement('button');
        btn.className = 'world-btn';
        btn.dataset.world = wld.id;
        const dot = document.createElement('i');
        dot.className = 'dot ' + (wld.zone === 'in' ? 'kelp' : wld.zone === 'hot' ? 'magma' : 'floe');
        btn.appendChild(dot);
        btn.appendChild(document.createTextNode(wld.name));
        btn.addEventListener('click', () => select(app, wld.id, true));
        group.appendChild(btn);
      }
      list.appendChild(group);
    }

    document.getElementById('worlds-open').addEventListener('click', () => {
      app.switchMode('system');
    });

    // canvas picking
    app.canvas.addEventListener('click', e => {
      if (app.mode !== 'worlds') return;
      const hit = this.pick(e);
      if (hit) select(app, hit.id, true);
    });
    app.canvas.addEventListener('mousemove', e => {
      if (app.mode !== 'worlds') return;
      app.canvas.style.cursor = this.pick(e) ? 'pointer' : 'default';
    });
  },

  pick(e) {
    const rect = e.target.getBoundingClientRect();
    const x = e.clientX - rect.left, y = e.clientY - rect.top;
    let best = null, bestD = Infinity;
    for (const hit of state.hits) {
      const dd = Math.hypot(x - hit.x, y - hit.y);
      if (dd < hit.r && dd < bestD) { best = hit; bestD = dd; }
    }
    return best;
  },

  enter(app) {
    app.setHint(this.hint);
    refresh(app);
  },

  frame(app) {
    draw(app);
  },
};
