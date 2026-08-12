// physics.js
// Shared physics core. Pure functions, no DOM, importable from node for testing.
// Every number the UI claims to derive is derived here from real constants.

// ---------------------------------------------------------------- constants

export const SIGMA = 5.670374419e-8;   // Stefan-Boltzmann, W m^-2 K^-4
export const G = 6.67430e-11;          // gravitational constant, m^3 kg^-1 s^-2
export const H_PLANCK = 6.62607015e-34;
export const C_LIGHT = 2.99792458e8;
export const K_BOLTZ = 1.380649e-23;

export const M_SUN = 1.98892e30;       // kg
export const R_SUN = 6.957e8;          // m
export const T_SUN = 5772;             // K, IAU nominal effective temperature
export const L_SUN = 4 * Math.PI * R_SUN * R_SUN * SIGMA * Math.pow(T_SUN, 4); // W, derived

export const AU = 1.495978707e11;      // m
export const R_EARTH = 6.371e6;        // m
export const R_JUPITER = 6.9911e7;     // m, mean radius
export const DAY = 86400;              // s
export const YEAR_DAYS = 365.25;

// ------------------------------------------------- main sequence relations

// Piecewise mass-luminosity relation for main sequence stars.
// M in solar masses, returns L in solar luminosities.
export function massToLuminosity(m) {
  if (m < 0.43) return 0.23 * Math.pow(m, 2.3);
  if (m < 2.0) return Math.pow(m, 4);
  return 1.4 * Math.pow(m, 3.5);
}

// Mass-radius relation for main sequence stars.
// M in solar masses, returns R in solar radii.
export function massToRadius(m) {
  if (m < 1) return Math.pow(m, 0.8);
  return Math.pow(m, 0.57);
}

// Effective temperature from L and R via Stefan-Boltzmann.
// Inputs in solar units, returns kelvin.
export function effectiveTemp(lSun, rSun) {
  return T_SUN * Math.pow(lSun / (rSun * rSun), 0.25);
}

// Convenience: full star model from mass alone.
export function starFromMass(m) {
  const lum = massToLuminosity(m);
  const radius = massToRadius(m);
  const teff = effectiveTemp(lum, radius);
  return { mass: m, lum, radius, teff };
}

// Luminosity from an observed radius and temperature (for catalog stars).
// Inputs: R in solar radii, T in kelvin. Returns L in solar luminosities.
export function luminosityFromRT(rSun, teff) {
  return rSun * rSun * Math.pow(teff / T_SUN, 4);
}

// ------------------------------------------------------------ temperatures

// Planet equilibrium temperature.
// T_eq = T_star * sqrt(R_star / (2 a)) * (1 - albedo)^(1/4)
// tStar in K, rStar in solar radii, aAU in AU, albedo 0..1. Returns K.
export function equilibriumTemp(tStar, rStarSun, aAU, albedo) {
  const rStar = rStarSun * R_SUN;
  const a = aAU * AU;
  return tStar * Math.sqrt(rStar / (2 * a)) * Math.pow(1 - albedo, 0.25);
}

// Surface temperature: equilibrium plus greenhouse warming in kelvin.
export function surfaceTemp(teq, greenhouse) {
  return teq + greenhouse;
}

// Stellar flux at the planet relative to Earth's insolation.
// L in solar luminosities, a in AU.
export function insolation(lSun, aAU) {
  return lSun / (aAU * aAU);
}

// ---------------------------------------------------------- habitable zone

// Habitable zone edges from effective flux limits (Kopparapu-style round
// numbers): runaway greenhouse near S = 1.1 S_earth, maximum greenhouse
// near S = 0.36 S_earth. L in solar luminosities, returns AU.
export const HZ_S_INNER = 1.1;
export const HZ_S_OUTER = 0.36;

export function habitableZone(lSun) {
  return {
    inner: Math.sqrt(lSun / HZ_S_INNER),
    outer: Math.sqrt(lSun / HZ_S_OUTER),
  };
}

// Water state for the legend: frozen, liquid, steam. T in kelvin.
export const T_FREEZE = 273.15;
export const T_BOIL = 373.15;

export function waterState(tK) {
  if (tK < T_FREEZE) return 'frozen';
  if (tK > T_BOIL) return 'steam';
  return 'liquid';
}

// -------------------------------------------------------------- orbits

// Kepler's third law. a in AU, star mass in solar masses. Returns days.
export function orbitalPeriodDays(aAU, mSun) {
  const a = aAU * AU;
  const gm = G * mSun * M_SUN;
  return 2 * Math.PI * Math.sqrt((a * a * a) / gm) / DAY;
}

// Circular orbital speed in m/s. a in AU, star mass in solar masses.
export function orbitalSpeed(aAU, mSun) {
  return Math.sqrt(G * mSun * M_SUN / (aAU * AU));
}

// Tidal locking distance, rule of thumb for a roughly 4.5 Gyr old system:
// planets inside about 0.5 AU * (M / M_sun)^(1/3) are expected to be locked.
// This is an estimate, not a sharp line.
export function tidalLockRadius(mSun) {
  return 0.5 * Math.cbrt(mSun);
}

// -------------------------------------------------------------- transits

// Transit depth as a fraction of stellar flux, uniform disk.
// Radii in meters (or any matching units).
export function transitDepth(rPlanet, rStar) {
  const k = rPlanet / rStar;
  return k * k;
}

// Total transit duration for a central (b = 0) transit, first to last
// contact. periodDays in days, radii in meters, a in AU. Returns hours.
export function transitDurationHours(periodDays, aAU, rStar, rPlanet) {
  const a = aAU * AU;
  const x = (rStar + rPlanet) / a;
  if (x >= 1) return periodDays * 24; // planet skims the star, degenerate
  const p = periodDays * DAY;
  return (p / Math.PI) * Math.asin(x) / 3600;
}

// Linear limb darkening intensity profile. mu = cos(angle from disk center),
// equivalently mu = sqrt(1 - (r/R)^2). u = 0 is a uniform disk.
export function limbIntensity(rFrac, u) {
  const mu = Math.sqrt(Math.max(0, 1 - rFrac * rFrac));
  return 1 - u * (1 - mu);
}

// Relative flux during transit with the planet center at projected distance
// d (in stellar radii) from the star center. k = Rp/Rs. Numerical integration
// over the planet disk against the limb darkened star. Good to ~1e-4.
export function transitFlux(dFrac, k, u) {
  if (dFrac >= 1 + k) return 1;
  // total stellar flux for linear limb darkening: pi R^2 (1 - u/3)
  const total = Math.PI * (1 - u / 3);
  // integrate blocked intensity over the planet disk in polar coordinates
  const NR = 24, NA = 36;
  let blocked = 0;
  for (let i = 0; i < NR; i++) {
    const r = (i + 0.5) / NR * k;
    const dA = (2 * Math.PI * r) * (k / NR) / NA;
    for (let j = 0; j < NA; j++) {
      const th = (j + 0.5) / NA * 2 * Math.PI;
      const px = dFrac + r * Math.cos(th);
      const py = r * Math.sin(th);
      const rho = Math.sqrt(px * px + py * py);
      if (rho < 1) blocked += limbIntensity(rho, u) * dA;
    }
  }
  return 1 - blocked / total;
}

// ------------------------------------------------------- blackbody color

// Star color computed from first principles: Planck spectral radiance
// integrated against CIE 1931 color matching functions (multi-lobe Gaussian
// fits from Wyman, Sloan and Shirley 2013), then XYZ to sRGB.

function lobe(x, mu, s1, s2) {
  const s = x < mu ? s1 : s2;
  const t = (x - mu) / s;
  return Math.exp(-0.5 * t * t);
}
function cieX(l) {
  return 1.056 * lobe(l, 599.8, 37.9, 31.0)
       + 0.362 * lobe(l, 442.0, 16.0, 26.7)
       - 0.065 * lobe(l, 501.1, 20.4, 26.2);
}
function cieY(l) {
  return 0.821 * lobe(l, 568.8, 46.9, 40.5)
       + 0.286 * lobe(l, 530.9, 16.3, 31.1);
}
function cieZ(l) {
  return 1.217 * lobe(l, 437.0, 11.8, 36.0)
       + 0.681 * lobe(l, 459.0, 26.0, 13.8);
}

// Planck spectral radiance, lambda in nm, T in K. Arbitrary scale.
export function planckRadiance(lambdaNm, tK) {
  const l = lambdaNm * 1e-9;
  const a = 2 * H_PLANCK * C_LIGHT * C_LIGHT / Math.pow(l, 5);
  return a / Math.expm1(H_PLANCK * C_LIGHT / (l * K_BOLTZ * tK));
}

function srgbGamma(c) {
  c = Math.min(1, Math.max(0, c));
  return c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055;
}

// Returns { r, g, b } in 0..255 for a blackbody at T kelvin, normalized so
// the brightest channel is full. The hue is the physical hue.
export function blackbodyRGB(tK) {
  let X = 0, Y = 0, Z = 0;
  for (let l = 380; l <= 780; l += 5) {
    const b = planckRadiance(l, tK);
    X += b * cieX(l);
    Y += b * cieY(l);
    Z += b * cieZ(l);
  }
  // XYZ to linear sRGB (D65)
  let r = 3.2406 * X - 1.5372 * Y - 0.4986 * Z;
  let g = -0.9689 * X + 1.8758 * Y + 0.0415 * Z;
  let b = 0.0557 * X - 0.2040 * Y + 1.0570 * Z;
  r = Math.max(0, r); g = Math.max(0, g); b = Math.max(0, b);
  const m = Math.max(r, g, b);
  if (m > 0) { r /= m; g /= m; b /= m; }
  return {
    r: Math.round(255 * srgbGamma(r)),
    g: Math.round(255 * srgbGamma(g)),
    b: Math.round(255 * srgbGamma(b)),
  };
}

export function blackbodyCSS(tK) {
  const { r, g, b } = blackbodyRGB(tK);
  return `rgb(${r},${g},${b})`;
}

// ----------------------------------------------------------- formatting

export function fmt(x, digits = 2) {
  if (!isFinite(x)) return '?';
  if (x !== 0 && (Math.abs(x) < 0.01 || Math.abs(x) >= 1e5)) {
    return x.toExponential(digits);
  }
  return x.toLocaleString('en-US', {
    minimumFractionDigits: 0,
    maximumFractionDigits: digits,
  });
}
