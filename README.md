# GOLDILOCKS (working title)

An exoplanet habitability lab. Build a star, place a planet, and find out if water stays liquid. Every number on screen is derived live from real physical constants, never typed in as an answer.

Live at: (GitHub Pages link goes here)

<!-- SCREENSHOTS: add board screenshots here, one per board -->

## Boards

- **System**: one slider sets a star's mass; the lab derives its luminosity, radius, temperature, and true blackbody color, then computes the habitable zone and your planet's surface temperature from distance, albedo, and greenhouse warming. Tidal locking flagged with a rule-of-thumb radius.
- **Transit**: an edge-on crossing drawn at true relative scale, with the light curve numerically integrated live. Depth from the size ratio, period from Kepler's third law, optional linear limb darkening.
- **Worlds**: a small catalog of measured systems (Sun, TRAPPIST-1 b through h, Proxima b, Kepler-452b, TOI-700 d). Measurements are tagged DATA; everything else, luminosities, habitable zones, temperatures, and periods, is derived from them and checked against the measured values.

The signature strip under the canvas is the water line: 273 K and 373 K marked on a temperature scale, an open ring for the bare rock temperature, a droplet for the surface with greenhouse. Habitability is the droplet sitting in the green.

## Receipts

Numbers below are produced by the same functions the UI calls, verified against reality with standalone node scripts.

| Quantity | Derived here | Accepted value |
| --- | --- | --- |
| Earth bare rock T_eq (G star, 1 AU, albedo 0.30) | 254.6 K | about 255 K |
| Earth surface with +33 K greenhouse | 287.6 K | 288 K |
| Solar habitable zone (1.1 to 0.36 S_earth) | 0.953 to 1.667 AU | about 0.95 to 1.7 AU |
| Earth year from Kepler's third law | 365.2 days | 365.25 days |
| TRAPPIST-1e year (a = 0.02925 AU, M = 0.089 M_sun) | 6.12 days | 6.10 days measured |
| TRAPPIST-1 luminosity from measured R and T_eff | 5.53e-4 L_sun | 5.5e-4 L_sun |
| TRAPPIST-1e T_eq (albedo 0) | 249.6 K | about 250 K published |
| Venus T_eq (albedo 0.77) | 226.7 K | about 227 K |
| Jupiter transit depth across the Sun | 1.010 percent | about 1 percent |
| Earth transit depth across the Sun | 0.0084 percent | about 0.008 percent |
| Star color at 2566 K / 9500 K | orange-red / blue-white | Planck integration against CIE curves |

Catalog periods derived from Kepler's law agree with the measured periods to better than 0.5 percent for all 13 worlds.

## Run locally

ES modules need a server, any static one works:

```
python3 -m http.server 8000
```

Then open http://localhost:8000

No dependencies, no build step. Vanilla ES modules and Canvas2D; Google Fonts is the only external resource.

## License

MIT, see LICENSE.
