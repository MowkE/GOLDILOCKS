// main.js
// App shell: shared canvas, mode tabs, water line, readouts, render loop.

import * as P from './physics.js';
import { systemBoard } from './system.js';
import { transitBoard } from './transit.js';
import { worldsBoard } from './worlds.js';
import { lifeBoard } from './life.js';

const boards = { system: systemBoard, transit: transitBoard, worlds: worldsBoard, life: lifeBoard };

// Water line scale in kelvin.
const WL_MIN = 150, WL_MAX = 450;

const app = {
  canvas: document.getElementById('board'),
  ctx: document.getElementById('board').getContext('2d'),
  width: 0,
  height: 0,
  dpr: 1,
  mode: 'system',
  reducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches,

  // palette mirror for canvas drawing
  color: {
    foam: '#eaf4f1',
    mist: '#8fb3be',
    line: '#1e4258',
    kelp: '#3fd9a4',
    kelpDeep: '#1f8a68',
    magma: '#ff7a5c',
    floe: '#9ccff2',
  },

  stateColor(state) {
    if (state === 'liquid') return this.color.kelp;
    if (state === 'frozen') return this.color.floe;
    return this.color.magma;
  },

  setHint(text) {
    document.getElementById('hint').textContent = text;
  },

  // rows: [{ label, value, data?, verdict? }]
  setReadouts(rows) {
    const dl = document.getElementById('readouts');
    dl.textContent = '';
    for (const row of rows) {
      const dt = document.createElement('dt');
      dt.textContent = row.label;
      if (row.data) {
        const b = document.createElement('span');
        b.className = 'badge';
        b.textContent = 'DATA';
        dt.appendChild(b);
      }
      const dd = document.createElement('dd');
      dd.textContent = row.value;
      if (row.verdict) dd.className = 'verdict-' + row.verdict;
      dl.appendChild(dt);
      dl.appendChild(dd);
    }
  },

  // The signature strip. teq: bare rock kelvin, tsurf: with greenhouse.
  setWaterLine(teq, tsurf) {
    const pos = t => Math.min(100, Math.max(0, (t - WL_MIN) / (WL_MAX - WL_MIN) * 100));
    const pEq = pos(teq), pSurf = pos(tsurf);
    document.getElementById('wl-eq').style.left = pEq + '%';
    document.getElementById('wl-surf').style.left = pSurf + '%';
    const link = document.getElementById('wl-link');
    link.style.left = Math.min(pEq, pSurf) + '%';
    link.style.width = Math.abs(pSurf - pEq) + '%';
    const state = P.waterState(tsurf);
    const reading = document.getElementById('wl-reading');
    reading.textContent =
      `bare rock ${Math.round(teq)} K, surface ${Math.round(tsurf)} K, ${state}`;
    reading.className = state;
  },

  switchMode(mode) {
    if (!boards[mode]) return;
    this.mode = mode;
    document.body.dataset.mode = mode;
    document.querySelectorAll('#tabs .tab').forEach(t => {
      t.classList.toggle('active', t.dataset.mode === mode);
    });
    document.querySelectorAll('.ctl-group, .lesson').forEach(el => {
      el.hidden = el.dataset.mode !== mode;
    });
    boards[mode].enter(this);
  },

  // Worlds board hands parameters to the system builder through this.
  loadIntoSystem(params) {
    systemBoard.load(this, params);
  },
};

// ------------------------------------------------------------- resizing

function resize() {
  const wrap = document.getElementById('canvas-wrap');
  const rect = wrap.getBoundingClientRect();
  app.dpr = window.devicePixelRatio || 1;
  app.width = Math.max(1, Math.round(rect.width));
  app.height = Math.max(1, Math.round(rect.height));
  app.canvas.width = Math.round(app.width * app.dpr);
  app.canvas.height = Math.round(app.height * app.dpr);
  app.ctx.setTransform(app.dpr, 0, 0, app.dpr, 0, 0);
}
new ResizeObserver(resize).observe(document.getElementById('canvas-wrap'));
resize();

// ---------------------------------------------------------------- tabs

document.querySelectorAll('#tabs .tab').forEach(btn => {
  btn.addEventListener('click', () => app.switchMode(btn.dataset.mode));
});

// ---------------------------------------------------------------- loop

for (const board of Object.values(boards)) board.init(app);
app.switchMode('system');

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  boards[app.mode].frame(app, app.reducedMotion ? 0 : dt);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
