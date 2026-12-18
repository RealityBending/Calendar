/*
 * Astronomical events: equinoxes, solstices and lunar phases.
 *
 * Algorithms from Jean Meeus, "Astronomical Algorithms" (2nd ed., 1998):
 *   - Chapter 27: equinoxes and solstices (accurate to ~1 minute, 1951-2050)
 *   - Chapter 49: phases of the Moon (accurate to a few seconds)
 * Results are converted from Dynamical Time (TT) to UTC using the
 * Espenak & Meeus polynomial approximation of Delta T.
 *
 * All functions return JavaScript Date objects (absolute instants).
 */
(function (root) {
  "use strict";

  var RAD = Math.PI / 180;

  function sin(deg) { return Math.sin(deg * RAD); }
  function cos(deg) { return Math.cos(deg * RAD); }

  // Delta T = TT - UT, in seconds (Espenak & Meeus, NASA eclipse site).
  function deltaT(year) {
    var t;
    if (year < 2005) {
      t = year - 2000;
      return 63.86 + 0.3345 * t - 0.060374 * t * t + 0.0017275 * t * t * t;
    }
    if (year < 2050) {
      t = year - 2000;
      return 62.92 + 0.32217 * t + 0.005589 * t * t;
    }
    if (year < 2150) {
      return -20 + 32 * Math.pow((year - 1820) / 100, 2) - 0.5628 * (2150 - year);
    }
    return -20 + 32 * Math.pow((year - 1820) / 100, 2);
  }

  // Julian Ephemeris Day (TT) -> Date (UTC)
  function jdeToDate(jde) {
    var approxYear = 2000 + (jde - 2451545.0) / 365.25;
    var jdUT = jde - deltaT(approxYear) / 86400;
    return new Date((jdUT - 2440587.5) * 86400000);
  }

  // ---------------------------------------------------------------------------
  // Equinoxes and solstices (Meeus, chapter 27)
  // ---------------------------------------------------------------------------

  // Table 27.C: periodic terms [A, B, C]
  var SEASON_TERMS = [
    [485, 324.96, 1934.136], [203, 337.23, 32964.467], [199, 342.08, 20.186],
    [182, 27.85, 445267.112], [156, 73.14, 45036.886], [136, 171.52, 22518.443],
    [77, 222.54, 65928.934], [74, 296.72, 3034.906], [70, 243.58, 9037.513],
    [58, 119.81, 33718.147], [52, 297.17, 150.678], [50, 21.02, 2281.226],
    [45, 247.54, 29929.562], [44, 325.15, 31555.956], [29, 60.93, 4443.417],
    [18, 155.12, 67555.328], [17, 288.79, 4562.452], [16, 198.04, 62894.029],
    [14, 199.76, 31436.921], [12, 95.39, 14577.848], [12, 287.11, 31931.756],
    [12, 320.81, 34777.259], [9, 227.73, 1222.114], [8, 15.45, 16859.074]
  ];

  // Table 27.B: mean instants for years 1000-3000, Y = (year - 2000) / 1000
  var SEASON_MEAN = {
    march: [2451623.80984, 365242.37404, 0.05169, -0.00411, -0.00057],
    june: [2451716.56767, 365241.62603, 0.00325, 0.00888, -0.00030],
    september: [2451810.21715, 365242.01767, -0.11575, 0.00337, 0.00078],
    december: [2451900.05952, 365242.74049, -0.06223, -0.00823, 0.00032]
  };

  // Returns the JDE (TT) of the given season start ("march", "june", ...)
  function seasonJDE(year, which) {
    var c = SEASON_MEAN[which];
    var Y = (year - 2000) / 1000;
    var jde0 = c[0] + c[1] * Y + c[2] * Y * Y + c[3] * Y * Y * Y + c[4] * Y * Y * Y * Y;
    var T = (jde0 - 2451545.0) / 36525;
    var W = 35999.373 * T - 2.47;
    var dL = 1 + 0.0334 * cos(W) + 0.0007 * cos(2 * W);
    var S = 0;
    for (var i = 0; i < SEASON_TERMS.length; i++) {
      var t = SEASON_TERMS[i];
      S += t[0] * cos(t[1] + t[2] * T);
    }
    return jde0 + (0.00001 * S) / dL;
  }

  // { marchEquinox, juneSolstice, septemberEquinox, decemberSolstice } as Dates
  function seasons(year) {
    return {
      marchEquinox: jdeToDate(seasonJDE(year, "march")),
      juneSolstice: jdeToDate(seasonJDE(year, "june")),
      septemberEquinox: jdeToDate(seasonJDE(year, "september")),
      decemberSolstice: jdeToDate(seasonJDE(year, "december"))
    };
  }

  // ---------------------------------------------------------------------------
  // Moon phases (Meeus, chapter 49)
  // ---------------------------------------------------------------------------

  // k: integer -> new moon, integer + 0.5 -> full moon. Returns JDE (TT).
  function moonPhaseJDE(k) {
    var full = Math.abs(k - Math.floor(k) - 0.5) < 1e-9;
    var T = k / 1236.85;
    var T2 = T * T, T3 = T2 * T, T4 = T3 * T;

    var jde = 2451550.09766 + 29.530588861 * k + 0.00015437 * T2 -
      0.00000015 * T3 + 0.00000000073 * T4;
    var E = 1 - 0.002516 * T - 0.0000074 * T2;
    var M = 2.5534 + 29.1053567 * k - 0.0000014 * T2 - 0.00000011 * T3;
    var Mp = 201.5643 + 385.81693528 * k + 0.0107582 * T2 + 0.00001238 * T3 -
      0.000000058 * T4;
    var F = 160.7108 + 390.67050284 * k - 0.0016118 * T2 - 0.00000227 * T3 +
      0.000000011 * T4;
    var Om = 124.7746 - 1.56375588 * k + 0.0020672 * T2 + 0.00000215 * T3;

    var c;
    if (full) {
      c = -0.40614 * sin(Mp) + 0.17302 * E * sin(M) + 0.01614 * sin(2 * Mp) +
        0.01043 * sin(2 * F) + 0.00734 * E * sin(Mp - M) - 0.00515 * E * sin(Mp + M) +
        0.00209 * E * E * sin(2 * M);
    } else {
      c = -0.4072 * sin(Mp) + 0.17241 * E * sin(M) + 0.01608 * sin(2 * Mp) +
        0.01039 * sin(2 * F) + 0.00739 * E * sin(Mp - M) - 0.00514 * E * sin(Mp + M) +
        0.00208 * E * E * sin(2 * M);
    }
    c += -0.00111 * sin(Mp - 2 * F) - 0.00057 * sin(Mp + 2 * F) +
      0.00056 * E * sin(2 * Mp + M) - 0.00042 * sin(3 * Mp) +
      0.00042 * E * sin(M + 2 * F) + 0.00038 * E * sin(M - 2 * F) -
      0.00024 * E * sin(2 * Mp - M) - 0.00017 * sin(Om) -
      0.00007 * sin(Mp + 2 * M) + 0.00004 * sin(2 * Mp - 2 * F) +
      0.00004 * sin(3 * M) + 0.00003 * sin(Mp + M - 2 * F) +
      0.00003 * sin(2 * Mp + 2 * F) - 0.00003 * sin(Mp + M + 2 * F) +
      0.00003 * sin(Mp - M + 2 * F) - 0.00002 * sin(Mp - M - 2 * F) -
      0.00002 * sin(3 * Mp + M) + 0.00002 * sin(4 * Mp);

    // Additional corrections for all phases (planetary arguments)
    var A = [
      [0.000325, 299.77 + 0.107408 * k - 0.009173 * T2],
      [0.000165, 251.88 + 0.016321 * k],
      [0.000164, 251.83 + 26.651886 * k],
      [0.000126, 349.42 + 36.412478 * k],
      [0.00011, 84.66 + 18.206239 * k],
      [0.000062, 141.74 + 53.303771 * k],
      [0.00006, 207.14 + 2.453732 * k],
      [0.000056, 154.84 + 7.30686 * k],
      [0.000047, 34.52 + 27.261239 * k],
      [0.000042, 207.19 + 0.121824 * k],
      [0.00004, 291.34 + 1.844379 * k],
      [0.000037, 161.72 + 24.198154 * k],
      [0.000035, 239.56 + 25.513099 * k],
      [0.000023, 331.55 + 3.592518 * k]
    ];
    for (var i = 0; i < A.length; i++) c += A[i][0] * sin(A[i][1]);

    return jde + c;
  }

  // All new moons and full moons whose instants fall within [start, end] (Dates)
  function moonPhasesBetween(start, end) {
    var y0 = start.getUTCFullYear() + start.getUTCMonth() / 12;
    var k = Math.floor((y0 - 2000) * 12.3685) - 1;
    var out = [];
    for (; ; k += 0.5) {
      var d = jdeToDate(moonPhaseJDE(k));
      if (d > end) break;
      if (d >= start) {
        out.push({ type: Number.isInteger(k) ? "new" : "full", date: d });
      }
    }
    return out;
  }

  function fullMoonsBetween(start, end) {
    return moonPhasesBetween(start, end).filter(function (p) { return p.type === "full"; })
      .map(function (p) { return p.date; });
  }

  // Current lunar state: phase angle in [0, 1) (0 = new, 0.5 = full),
  // illuminated fraction, waxing flag, and the surrounding phase instants.
  function moonState(date) {
    var span = 40 * 86400000;
    var phases = moonPhasesBetween(new Date(date - span), new Date(+date + span));
    var prev = null, next = null;
    for (var i = 0; i < phases.length; i++) {
      if (phases[i].date <= date) prev = phases[i];
      else { next = phases[i]; break; }
    }
    // Between a new and a full moon, the phase angle goes 0 -> 0.5 (and on).
    var frac = (date - prev.date) / (next.date - prev.date);
    var phase = (prev.type === "new" ? 0 : 0.5) + frac * 0.5;
    return {
      phase: phase,
      illumination: (1 - Math.cos(2 * Math.PI * phase)) / 2,
      waxing: phase < 0.5,
      previous: prev,
      next: next
    };
  }

  var Astro = {
    seasons: seasons,
    seasonJDE: seasonJDE,
    moonPhaseJDE: moonPhaseJDE,
    jdeToDate: jdeToDate,
    deltaT: deltaT,
    moonPhasesBetween: moonPhasesBetween,
    fullMoonsBetween: fullMoonsBetween,
    moonState: moonState
  };

  if (typeof module !== "undefined" && module.exports) module.exports = Astro;
  else root.Astro = Astro;
})(this);
