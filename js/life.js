// life.js
// Board 4: life without a golden ticket. The habitable zone only asks
// whether sunlight keeps surface water liquid; life needs a liquid, an
// energy source, and chemistry, and none of those have to be water, at
// the surface, or solar. Everything quantitative here is either
// laboratory phase data (solvent liquid ranges), published growth and
// survival records for real Earth organisms (tagged DATA), or derived
// live from the planet currently built on the System board: rock warms
// with depth, so a frozen world hides its liquid layer underground at a
// depth this board computes.

import { currentConditions } from './system.js';

// liquid ranges at Earth surface pressure; eutectics for the brines
const SOLVENTS = [
  { name: 'water', melt: 273, boil: 373, tone: 'kelp', note: 'the benchmark' },
  { name: 'salty brine', melt: 252, boil: 374, tone: 'kelp', note: 'sea salt eutectic' },
  { name: 'perchlorate brine', melt: 204, boil: 374, tone: 'kelp', note: 'found in Mars soil' },
  { name: 'ammonia-water', melt: 176, boil: 240, tone: 'floe', note: 'eutectic mix' },
  { name: 'ethane', melt: 90, boil: 185, tone: 'floe', note: 'fills Titan lakes' },
  { name: 'methane', melt: 91, boil: 112, tone: 'floe', note: 'fills Titan lakes' },
];

// published growth records; the tardigrade row is survival, not growth
const BUGS = [
  {
    id: 'kandleri', name: 'Methanopyrus kandleri', tLo: 357, tHi: 395,
    trick: 'grows at 395 K in vent water', diet: 'eats H2 + CO2, exhales methane, zero sunlight',
    breaks: 'too hot for us, no sun needed',
  },
  {
    id: 'halocryophilus', name: 'Planococcus halocryophilus', tLo: 258, tHi: 310,
    trick: 'divides at 258 K in Arctic brine veins', diet: 'ordinary chemistry, extraordinary antifreeze',
    breaks: 'below freezing, inside salt',
  },
  {
    id: 'torridus', name: 'Picrophilus torridus', tLo: 320, tHi: 338,
    trick: 'grows at pH 0, battery-acid strength', diet: 'scavenges organics in hot acid springs',
    breaks: 'chemistry hostile to our cells',
  },
  {
    id: 'radiodurans', name: 'Deinococcus radiodurans', tLo: 277, tHi: 310,
    trick: 'shrugs off 5000 gray of radiation', diet: 'ordinary food, extraordinary DNA repair',
    breaks: 'radiation that kills us 1000x over',
  },
  {
    id: 'audaxviator', name: 'Desulforudis audaxviator', tLo: 313, tHi: 333,
    trick: 'lives 2.8 km down a gold mine', diet: 'fed by uranium decay splitting water',
    breaks: 'no sun anywhere in its food chain',
  },
  {
    id: 'tardigrade', name: 'tardigrade (survival)', tLo: 1, tHi: 424,
    trick: 'survives vacuum and 1 K to 424 K, briefly', diet: 'moss juice, when awake',
    breaks: 'space itself, in short doses; survives, does not grow',
  },
];

const DEEPEST_LIFE_KM = 2.8;   // Desulforudis, Mponeng mine, published

const state = {
  grad: 25,          // K per km of depth, Earth's continental average
  bug: 'audaxviator',
  lastKey: '',
};

function solventVerdict(s, tsurf, grad) {
  if (tsurf >= s.boil) return { kind: 'boils' };
  if (tsurf >= s.melt) return { kind: 'surface' };
  return { kind: 'depth', km: (s.melt - tsurf) / grad };
}

// ------------------------------------------------------------- drawing

const T_LO = 80, T_HI = 450;

function draw(app) {
  const { ctx, width: w, height: h } = app;
  const cond = currentConditions();
  ctx.clearRect(0, 0, w, h);

  const gut = 168, right = w - 24;
  const tx = t => gut + (t - T_LO) / (T_HI - T_LO) * (right - gut);

  // ── the solvent lines ──
  const top = 30;
  const rowH = 27;
  ctx.font = '8.5px "Martian Mono", monospace';
  ctx.textAlign = 'left';
  ctx.fillStyle = app.color.mist;
  ctx.fillText('LIQUID RANGES, LAB DATA, EARTH PRESSURE', 14, 16);

  for (const [t, lab] of [[100, '100 K'], [200, '200 K'], [300, '300 K'], [400, '400 K']]) {
    const x = tx(t);
    ctx.strokeStyle = 'rgba(234,244,241,0.07)';
    ctx.beginPath(); ctx.moveTo(x, top - 6); ctx.lineTo(x, top + SOLVENTS.length * rowH); ctx.stroke();
    ctx.fillStyle = app.color.mist;
    ctx.textAlign = 'center';
    ctx.fillText(lab, x, top + SOLVENTS.length * rowH + 12);
  }

  SOLVENTS.forEach((s, i) => {
    const cy = top + i * rowH + rowH * 0.5;
    ctx.textAlign = 'left';
    ctx.fillStyle = app.color.foam;
    ctx.font = '9px "Martian Mono", monospace';
    ctx.fillText(s.name, 14, cy + 1);
    ctx.fillStyle = app.color.mist;
    ctx.font = '7.5px "Martian Mono", monospace';
    ctx.fillText(s.note, 14, cy + 11);

    ctx.strokeStyle = 'rgba(143,179,190,0.18)';
    ctx.beginPath(); ctx.moveTo(gut, cy); ctx.lineTo(right, cy); ctx.stroke();

    const bx0 = tx(s.melt), bx1 = tx(s.boil);
    const tone = s.tone === 'kelp' ? app.color.kelp : app.color.floe;
    ctx.fillStyle = s.tone === 'kelp' ? 'rgba(63,217,164,0.30)' : 'rgba(156,207,242,0.24)';
    ctx.beginPath(); ctx.roundRect(bx0, cy - 6, bx1 - bx0, 12, 6); ctx.fill();
    ctx.strokeStyle = tone;
    ctx.stroke();
  });

  // the chosen organism's measured range, on its own rail under the solvents
  const bug = BUGS.find(b => b.id === state.bug);
  const bugY = top + SOLVENTS.length * rowH + 30;
  ctx.textAlign = 'left';
  ctx.fillStyle = app.color.foam;
  ctx.font = '9px "Martian Mono", monospace';
  ctx.fillText('earth life, measured', 14, bugY + 1);
  ctx.fillStyle = app.color.mist;
  ctx.font = '7.5px "Martian Mono", monospace';
  ctx.fillText(bug.name.slice(0, 24), 14, bugY + 11);
  ctx.strokeStyle = 'rgba(143,179,190,0.18)';
  ctx.beginPath(); ctx.moveTo(gut, bugY); ctx.lineTo(right, bugY); ctx.stroke();
  const ox0 = tx(Math.max(bug.tLo, T_LO)), ox1 = tx(Math.min(bug.tHi, T_HI));
  ctx.strokeStyle = app.color.magma;
  ctx.setLineDash([4, 3]);
  ctx.strokeRect(ox0, bugY - 6, Math.max(ox1 - ox0, 2), 12);
  ctx.setLineDash([]);
  ctx.fillStyle = app.color.magma;
  ctx.font = '8px "Martian Mono", monospace';
  ctx.textAlign = ox1 + 8 + 90 < right ? 'left' : 'right';
  ctx.fillText(`${Math.round(bug.tLo)} to ${Math.round(bug.tHi)} K`, ctx.textAlign === 'left' ? ox1 + 8 : ox0 - 8, bugY + 3);

  // your planet's surface, one line through everything above
  const px = tx(Math.min(Math.max(cond.tsurf, T_LO), T_HI));
  ctx.strokeStyle = app.color.foam;
  ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.moveTo(px, top - 8); ctx.lineTo(px, bugY + 12); ctx.stroke();
  ctx.lineWidth = 1;
  ctx.fillStyle = app.color.foam;
  ctx.font = '8.5px "Martian Mono", monospace';
  ctx.textAlign = px + 8 + 130 < right ? 'left' : 'right';
  ctx.fillText(`your planet, ${Math.round(cond.tsurf)} K`, ctx.textAlign === 'left' ? px + 7 : px - 7, top - 10);

  // ── the dig gauge ──
  const gy0 = bugY + 34, gy1 = h - 26;
  if (gy1 - gy0 < 70) return;
  const kmMax = 8;
  // the sky band holds up to three surface verdicts clear of the title
  const dy = km => gy0 + 48 + (km / kmMax) * (gy1 - gy0 - 48);

  ctx.textAlign = 'left';
  ctx.fillStyle = app.color.mist;
  ctx.font = '8.5px "Martian Mono", monospace';
  ctx.fillText(`THE DIG GAUGE, ROCK WARMS ${state.grad} K PER KM DOWN`, 14, gy0 + 2);

  // rock, warming with depth
  const grd = ctx.createLinearGradient(0, dy(0), 0, dy(kmMax));
  grd.addColorStop(0, 'rgba(30,66,88,0.30)');
  grd.addColorStop(1, 'rgba(255,122,92,0.16)');
  ctx.fillStyle = grd;
  ctx.fillRect(gut, dy(0), right - gut, dy(kmMax) - dy(0));

  // surface line and depth ruler
  ctx.strokeStyle = app.color.mist;
  ctx.beginPath(); ctx.moveTo(gut, dy(0)); ctx.lineTo(right, dy(0)); ctx.stroke();
  ctx.fillStyle = app.color.mist;
  ctx.font = '8px "Martian Mono", monospace';
  for (let km = 0; km <= kmMax; km += 2) {
    ctx.textAlign = 'right';
    ctx.fillText(km === 0 ? 'surface' : `${km} km`, gut - 8, dy(km) + 3);
    ctx.strokeStyle = 'rgba(234,244,241,0.07)';
    if (km > 0) { ctx.beginPath(); ctx.moveTo(gut, dy(km)); ctx.lineTo(right, dy(km)); ctx.stroke(); }
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(255,122,92,0.75)';
    ctx.fillText(`${Math.round(cond.tsurf + state.grad * km)} K`, right - 38, dy(km) + 3);
    ctx.fillStyle = app.color.mist;
  }

  // deepest known Earth life, a data tick
  ctx.strokeStyle = app.color.magma;
  ctx.setLineDash([2, 4]);
  ctx.beginPath(); ctx.moveTo(gut, dy(DEEPEST_LIFE_KM)); ctx.lineTo(right, dy(DEEPEST_LIFE_KM)); ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = app.color.magma;
  ctx.textAlign = 'left';
  ctx.fillText(`deepest known Earth life, ${DEEPEST_LIFE_KM} km, no sunlight`, gut + 8, dy(DEEPEST_LIFE_KM) - 5);

  // where each solvent turns liquid on this planet
  const show = [SOLVENTS[0], SOLVENTS[2], SOLVENTS[5]];   // water, Mars brine, methane
  show.forEach((s, i) => {
    const v = solventVerdict(s, cond.tsurf, state.grad);
    const tone = s.tone === 'kelp' ? app.color.kelp : app.color.floe;
    ctx.fillStyle = tone;
    ctx.strokeStyle = tone;
    ctx.textAlign = 'left';
    ctx.font = '8.5px "Martian Mono", monospace';
    if (v.kind === 'surface') {
      ctx.fillText(`${s.name}: liquid at the surface`, gut + 8, dy(0) - 6 - i * 11);
    } else if (v.kind === 'boils') {
      ctx.fillText(`${s.name}: boils away here`, gut + 8, dy(0) - 6 - i * 11);
    } else if (v.km <= kmMax) {
      ctx.beginPath(); ctx.moveTo(gut, dy(v.km)); ctx.lineTo(right, dy(v.km)); ctx.stroke();
      ctx.fillText(`${s.name} turns liquid, ${v.km.toFixed(1)} km down`, gut + 8, dy(v.km) + 12);
    } else {
      ctx.fillText(`${s.name}: liquid only below ${Math.ceil(v.km)} km`, gut + 8, dy(kmMax) + 14 - i * 11);
    }
  });
}

// ------------------------------------------------------------ readouts

function refresh(app) {
  const cond = currentConditions();
  const bug = BUGS.find(b => b.id === state.bug);
  const vWater = solventVerdict(SOLVENTS[0], cond.tsurf, state.grad);
  const vBrine = solventVerdict(SOLVENTS[2], cond.tsurf, state.grad);
  const vMeth = solventVerdict(SOLVENTS[5], cond.tsurf, state.grad);
  const say = v => v.kind === 'surface' ? 'liquid at the surface'
    : v.kind === 'boils' ? 'boils away'
    : `liquid ${v.km.toFixed(1)} km down`;
  const cls = v => v.kind === 'surface' ? 'liquid' : v.kind === 'boils' ? 'steam' : 'frozen';
  app.setReadouts([
    { label: 'your planet, from System', value: `${Math.round(cond.tsurf)} K surface` },
    { label: 'water', value: say(vWater), verdict: cls(vWater) },
    { label: 'Mars-style brine', value: say(vBrine), verdict: cls(vBrine) },
    { label: 'methane seas', value: vMeth.kind === 'surface' ? 'yes, at this surface' : vMeth.kind === 'boils' ? 'no, evaporated' : 'no, would need a colder world', verdict: vMeth.kind === 'surface' ? 'liquid' : 'frozen' },
    { label: 'crust gradient', value: `+${state.grad} K per km down` },
    { label: 'organism', value: bug.name, data: true },
    { label: 'its record', value: bug.trick, data: true },
    { label: 'its fuel', value: bug.diet, data: true },
    { label: 'the rule it breaks', value: bug.breaks },
    { label: 'deepest known life', value: `${DEEPEST_LIFE_KM} km down, fed by uranium decay`, data: true },
  ]);
  app.setWaterLine(cond.teq, cond.tsurf);
}

// -------------------------------------------------------------- board API

export const lifeBoard = {
  id: 'life',
  hint: 'Pick an organism, set the crust dial, and dig. The planet here is whichever one you built in System.',

  init(app) {
    const list = document.getElementById('bug-list');
    const group = document.createElement('div');
    group.className = 'world-group';
    for (const bug of BUGS) {
      const btn = document.createElement('button');
      btn.className = 'world-btn';
      btn.dataset.bug = bug.id;
      const dot = document.createElement('i');
      dot.className = 'dot magma';
      btn.appendChild(dot);
      btn.appendChild(document.createTextNode(bug.name));
      btn.addEventListener('click', () => {
        state.bug = bug.id;
        list.querySelectorAll('.world-btn').forEach(b => b.classList.toggle('active', b.dataset.bug === bug.id));
        refresh(app);
        app.setHint(`${bug.name}: ${bug.trick}. Its measured range is the dashed box on the chart.`);
      });
      group.appendChild(btn);
    }
    list.appendChild(group);
    list.querySelector(`[data-bug="${state.bug}"]`).classList.add('active');

    const dial = document.getElementById('life-grad');
    dial.addEventListener('input', () => {
      state.grad = parseInt(dial.value, 10);
      document.getElementById('life-grad-out').textContent = `+${state.grad} K per km`;
      refresh(app);
    });
  },

  enter(app) {
    app.setHint(this.hint);
    refresh(app);
  },

  frame(app) {
    const cond = currentConditions();
    const key = `${Math.round(cond.tsurf)}|${state.grad}|${state.bug}`;
    if (key !== state.lastKey) { state.lastKey = key; refresh(app); }
    draw(app);
  },
};
