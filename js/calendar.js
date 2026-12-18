/*
 * The lab calendar: turns astronomical events into celebration dates.
 *
 * Dates are calendar days in the lab's time zone (Brighton, UK), so a full
 * moon at 00:30 BST counts for that day, not the day before (as it would in UTC).
 * Days are represented as integers: days since 1970-01-01.
 */
(function (root) {
  "use strict";

  var Astro = root.Astro || (typeof require !== "undefined" && require("./astro.js"));

  var TIME_ZONE = "Europe/London";
  var DAY_MS = 86400000;

  var partsFormat = new Intl.DateTimeFormat("en-GB", {
    timeZone: TIME_ZONE, year: "numeric", month: "numeric", day: "numeric"
  });

  // Instant -> lab calendar day (integer)
  function labDay(date) {
    var p = {};
    partsFormat.formatToParts(date).forEach(function (x) { p[x.type] = x.value; });
    return Math.round(Date.UTC(+p.year, +p.month - 1, +p.day) / DAY_MS);
  }

  // Lab calendar day -> Date at 00:00 UTC of that calendar day (for formatting with timeZone UTC)
  function dayToDate(day) { return new Date(day * DAY_MS); }

  function dayFromYMD(y, m, d) { return Math.round(Date.UTC(y, m - 1, d) / DAY_MS); }

  function midpoint(a, b) { return new Date((a.getTime() + b.getTime()) / 2); }

  // Cache: computing a year is cheap, but the dial asks for neighbours often.
  var seasonCache = {};
  function seasons(year) {
    if (!seasonCache[year]) seasonCache[year] = Astro.seasons(year);
    return seasonCache[year];
  }

  // ---------------------------------------------------------------------------
  // Celebrations of a given year
  // ---------------------------------------------------------------------------
  var yearCache = {};

  function celebrations(year) {
    if (yearCache[year]) return yearCache[year];

    var prev = seasons(year - 1);
    var s = seasons(year);

    var events = {
      Preparationday: { instant: midpoint(prev.decemberSolstice, s.marchEquinox), exact: false },
      Risefest: { instant: s.marchEquinox, exact: true },
      Flowerday: { instant: midpoint(s.marchEquinox, s.juneSolstice), exact: false },
      Sunfest: { instant: s.juneSolstice, exact: true },
      Harvestday: { instant: midpoint(s.juneSolstice, s.septemberEquinox), exact: false },
      Fallfest: { instant: s.septemberEquinox, exact: true },
      Rootday: { instant: midpoint(s.septemberEquinox, s.decemberSolstice), exact: false },
      Nightfest: { instant: s.decemberSolstice, exact: true }
    };
    Object.keys(events).forEach(function (k) { events[k].day = labDay(events[k].instant); });

    var moons = Astro.fullMoonsBetween(
      new Date(Date.UTC(year - 1, 10, 1)), new Date(Date.UTC(year + 1, 1, 1))
    ).map(function (d) { return { instant: d, day: labDay(d), exact: true }; });

    // Last full moon on a day strictly before the given celebration
    function fullMoonBefore(key) {
      var day = events[key].day, found = null;
      moons.forEach(function (m) { if (m.day < day) found = m; });
      return found;
    }
    // Full moon closest in time to the given celebration
    function fullMoonClosest(key) {
      var t = events[key].instant.getTime();
      return moons.reduce(function (best, m) {
        return Math.abs(m.instant - t) < Math.abs(best.instant - t) ? m : best;
      });
    }

    events.Winenight = fullMoonBefore("Preparationday");
    events.Innocentnight = fullMoonBefore("Risefest");
    events.Loversnight = fullMoonClosest("Flowerday");
    events.Deadsnight = fullMoonBefore("Rootday");
    events.Blacksun = fullMoonBefore("Nightfest");

    // Heritage celebrations: fixed calendar dates (noon UTC is the same day in the UK)
    var info = root.CELEBRATIONS || {};
    Object.keys(info).forEach(function (key) {
      var md = info[key].date;
      if (!md) return;
      var instant = new Date(Date.UTC(year, md[0] - 1, md[1], 12));
      events[key] = { instant: instant, day: labDay(instant), exact: false };
    });

    var list = Object.keys(events).map(function (key) {
      var e = events[key];
      var info = root.CELEBRATIONS ? root.CELEBRATIONS[key] : {};
      return {
        key: key,
        year: year,
        type: info.type,
        instant: e.instant,
        day: e.day,
        exact: e.exact
      };
    });
    list.sort(function (a, b) { return a.day - b.day || a.instant - b.instant; });

    yearCache[year] = list;
    return list;
  }

  // ---------------------------------------------------------------------------
  // Where are we in the year?
  // ---------------------------------------------------------------------------
  var QUARTERS = [
    { key: "Nightfest", season: "Winter", period: "Dark Nights", phase: "Rise" },
    { key: "Risefest", season: "Spring", period: "Bright Days", phase: "Rise" },
    { key: "Sunfest", season: "Summer", period: "Bright Days", phase: "Fall" },
    { key: "Fallfest", season: "Autumn", period: "Dark Nights", phase: "Fall" }
  ];

  // Solstices and equinoxes around a date, as [{instant, quarter}], ordered in time
  function cardinalEvents(year) {
    var out = [];
    for (var y = year - 1; y <= year + 1; y++) {
      var s = seasons(y);
      out.push({ instant: s.marchEquinox, quarter: 1 });
      out.push({ instant: s.juneSolstice, quarter: 2 });
      out.push({ instant: s.septemberEquinox, quarter: 3 });
      out.push({ instant: s.decemberSolstice, quarter: 0 });
    }
    return out;
  }

  function status(now) {
    var today = labDay(now);
    var year = +new Intl.DateTimeFormat("en-GB", { timeZone: TIME_ZONE, year: "numeric" }).format(now);

    // The season starts on the day of its solstice/equinox
    var current = null;
    cardinalEvents(year).forEach(function (e) {
      if (labDay(e.instant) <= today) current = e;
    });
    var q = QUARTERS[current.quarter];

    var upcoming = celebrations(year).concat(celebrations(year + 1))
      .filter(function (c) { return c.day >= today; });
    var todays = upcoming.filter(function (c) { return c.day === today; });
    var next = upcoming.filter(function (c) { return c.day > today; })[0];

    return {
      today: today,
      year: year,
      season: q.season,
      period: q.period,
      phase: q.phase,
      todays: todays,
      next: next,
      daysToNext: next.day - today
    };
  }

  // ---------------------------------------------------------------------------
  // Dial geometry: the year as a wheel
  // ---------------------------------------------------------------------------
  // Clockwise angle in degrees, 0 = top. Solstices and equinoxes sit on the
  // cardinal points: Nightfest at the bottom (180), Risefest on the left (270),
  // Sunfest at the top (0) and Fallfest on the right (90). Time is linear
  // within each quarter, so the days midway between sit on the diagonals.
  function angle(instant) {
    var t = instant.getTime();
    var y = instant.getUTCFullYear();
    var anchors = [];
    for (var yy = y - 1; yy <= y + 1; yy++) {
      var s = seasons(yy);
      anchors.push(s.marchEquinox, s.juneSolstice, s.septemberEquinox, s.decemberSolstice);
    }
    // anchors[3] is the December solstice of y - 1, which sits at 180 degrees
    for (var i = 3; i < anchors.length - 1; i++) {
      var a = anchors[i].getTime(), b = anchors[i + 1].getTime();
      if (t >= a && t < b) {
        return (180 + 90 * ((i - 3) + (t - a) / (b - a))) % 360;
      }
    }
    return NaN;
  }

  var Calendar = {
    TIME_ZONE: TIME_ZONE,
    DAY_MS: DAY_MS,
    labDay: labDay,
    dayToDate: dayToDate,
    dayFromYMD: dayFromYMD,
    celebrations: celebrations,
    status: status,
    angle: angle,
    QUARTERS: QUARTERS
  };

  if (typeof module !== "undefined" && module.exports) module.exports = Calendar;
  else root.Calendar = Calendar;
})(this);
