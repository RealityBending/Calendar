/*
 * Renders the calendar page: status line, the year wheel and the list of celebrations.
 */
(function () {
  "use strict";

  var C = window.Calendar, A = window.Astro, INFO = window.CELEBRATIONS;
  var SVGNS = "http://www.w3.org/2000/svg";
  var DAY_MS = C.DAY_MS;
  var REDUCED_MOTION = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // ---------------------------------------------------------------------------
  // "Now" is the real time, unless previewing another day with ?date=YYYY-MM-DD
  // ---------------------------------------------------------------------------
  function getNow() {
    var m = /[?&]date=(\d{4})-(\d{2})-(\d{2})/.exec(location.search);
    if (m) return new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], 12));
    return new Date();
  }

  // ---------------------------------------------------------------------------
  // Formatting (calendar days are formatted in UTC: they are already lab-local)
  // ---------------------------------------------------------------------------
  function fmt(opts) { return new Intl.DateTimeFormat("en-GB", opts); }
  // Fixed three-letter months (some browsers' en-GB gives "Sept")
  var MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  function short(f) { return { format: function (d) { return f(d); } }; }
  var F = {
    full: fmt({ timeZone: "UTC", weekday: "long", day: "numeric", month: "long", year: "numeric" }),
    dayMonth: fmt({ timeZone: "UTC", day: "numeric", month: "long" }),
    dayMon: short(function (d) { return d.getUTCDate() + " " + MONTHS[d.getUTCMonth()]; }),
    day: fmt({ timeZone: "UTC", day: "numeric" }),
    mon: short(function (d) { return MONTHS[d.getUTCMonth()]; }),
    weekday: fmt({ timeZone: "UTC", weekday: "long" }),
    time: fmt({ timeZone: C.TIME_ZONE, hour: "2-digit", minute: "2-digit", timeZoneName: "short" })
  };
  function dayText(day, f) { return f.format(C.dayToDate(day)); }

  function relative(diff) {
    if (diff === 0) return "Today";
    if (diff === 1) return "Tomorrow";
    if (diff === -1) return "Yesterday";
    return diff > 0 ? "in " + diff + " days" : -diff + " days ago";
  }

  function moonPhaseName(p) {
    var d = 1 / 29.53; // one day, in phase units
    if (p < d || p > 1 - d) return "New moon";
    if (Math.abs(p - 0.25) < d) return "First quarter";
    if (Math.abs(p - 0.5) < d) return "Full moon";
    if (Math.abs(p - 0.75) < d) return "Last quarter";
    if (p < 0.25) return "Waxing crescent";
    if (p < 0.5) return "Waxing gibbous";
    if (p < 0.75) return "Waning gibbous";
    return "Waning crescent";
  }

  // ---------------------------------------------------------------------------
  // SVG helpers. Angles are clockwise degrees with 0 at the top.
  // ---------------------------------------------------------------------------
  function el(name, attrs, parent) {
    var e = document.createElementNS(SVGNS, name);
    for (var k in attrs) if (attrs[k] !== undefined) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  function polar(r, deg) {
    var a = (deg - 90) * Math.PI / 180;
    return [+(r * Math.cos(a)).toFixed(2), +(r * Math.sin(a)).toFixed(2)];
  }
  // Arc from angle a to angle b; clockwise unless ccw
  function arcPath(r, a, b, ccw) {
    var p0 = polar(r, a), p1 = polar(r, b);
    var span = ccw ? ((a - b) % 360 + 360) % 360 : ((b - a) % 360 + 360) % 360;
    return "M" + p0 + "A" + r + "," + r + " 0 " + (span > 180 ? 1 : 0) + " " + (ccw ? 0 : 1) + " " + p1;
  }
  // Lit part of the moon for phase p (0 new, 0.5 full), radius r, centred on 0,0
  function moonPath(p, r) {
    var rx = Math.abs(Math.cos(2 * Math.PI * p)) * r;
    if (p < 0.5) {
      return "M0," + -r + "A" + r + "," + r + " 0 0 1 0," + r +
        "A" + rx + "," + r + " 0 0 " + (p < 0.25 ? 0 : 1) + " 0," + -r + "Z";
    }
    return "M0," + -r + "A" + r + "," + r + " 0 0 0 0," + r +
      "A" + rx + "," + r + " 0 0 " + (p < 0.75 ? 0 : 1) + " 0," + -r + "Z";
  }
  function noonOf(day) { return new Date(day * DAY_MS + DAY_MS / 2); }

  // ---------------------------------------------------------------------------
  // State
  // ---------------------------------------------------------------------------
  var now = getNow();
  var st = C.status(now);
  var state = { year: st.year };

  document.documentElement.setAttribute("data-period", st.period === "Dark Nights" ? "dark" : "bright");

  // ---------------------------------------------------------------------------
  // Status line
  // ---------------------------------------------------------------------------
  function celebrationLink(c) {
    return '<a href="#' + c.key + '" data-key="' + c.key + '" data-year="' + c.year + '" class="cel-link ' +
      c.type + '">' + c.key + "</a>";
  }

  function renderStatus() {
    var html = "";
    if (st.todays.length) {
      html += '<span class="today-is">Today is ' + st.todays.map(celebrationLink).join(" and ") + ".</span> ";
    }
    html += "We are in <b>" + st.season + "</b>. The <b>" + st.period +
      "</b> are upon us, and we are in the time of the <b>" + st.phase + "</b>. ";
    html += "The next celebration is " + celebrationLink(st.next) + ", " +
      (st.daysToNext === 1 ? "<b>tomorrow</b>." : "in <b>" + st.daysToNext + "&nbsp;days</b>.");
    document.getElementById("status").innerHTML = html;
  }

  // ---------------------------------------------------------------------------
  // The wheel, drawn as a medieval astronomical clock: a painted face (lapis for
  // the Bright Days, night for the Dark Nights), a golden ouroboros as the rim,
  // celebrations set on the gold as red suns (solar), blue-violet moons (lunar)
  // and green crowns (heritage),
  // and a gilded sun on the hand.
  // ---------------------------------------------------------------------------
  var DEG = 180 / Math.PI;
  var R = 450;                   // the rim: the spine of the ouroboros
  var SNAKE_W = 12;              // half-width of the snake's body
  var R_FACE = R - SNAKE_W + 1;  // the painted face, under the rim
  var R_CYCLE = 285;             // ring of cycle labels
  var R_HUB = 150;               // hub, where the spokes and the hand start

  // Points along a cubic Bezier (for shapes that are then bent along the rim)
  function cubic(p0, p1, p2, p3, n) {
    var out = [];
    for (var i = 1; i <= n; i++) {
      var t = i / n, u = 1 - t;
      out.push([
        u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0],
        u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1]
      ]);
    }
    return out;
  }

  // Points along a quadratic Bezier
  function quadratic(p0, c, p1, n) {
    var out = [];
    for (var i = 1; i <= n; i++) {
      var t = i / n, u = 1 - t;
      out.push([u * u * p0[0] + 2 * u * t * c[0] + t * t * p1[0], u * u * p0[1] + 2 * u * t * c[1] + t * t * p1[1]]);
    }
    return out;
  }

  // A polyline moved sideways by d, to the right of its direction of travel
  function offsetLine(pts, d) {
    return pts.map(function (p, i) {
      var a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
      var dx = b[0] - a[0], dy = b[1] - a[1], n = Math.hypot(dx, dy) || 1;
      return [p[0] + d * dy / n, p[1] - d * dx / n];
    });
  }

  // A local frame on the rim at angle a0: x runs along the rim (clockwise, user
  // units), y runs outwards from the spine. Returns a function mapping [x, y].
  function rimFrame(a0, scale) {
    scale = scale || 1;
    return function (p) { return polar(R + p[1] * scale, a0 + p[0] * scale / R * DEG); };
  }

  function defsFor(defs) {
    function gradient(type, id, stops, attrs) {
      var g = el(type, Object.assign({ id: id }, attrs || {}), defs);
      stops.forEach(function (s, i) { el("stop", { offset: s, class: id + "-" + i }, g); });
    }
    // Gold, bevelled across the width of the rim (a radial gradient centred on the wheel)
    var rg = R + 36;
    gradient("radialGradient", "gold-bevel",
      [R - 36, R - SNAKE_W, R - 3, R + 4, R + SNAKE_W, R + 36].map(function (r) { return (r / rg).toFixed(4); }),
      { gradientUnits: "userSpaceOnUse", cx: 0, cy: 0, r: rg });
    // ...and lit from the top left
    gradient("linearGradient", "gold-sheen", [0, 0.47, 0.53, 1],
      { gradientUnits: "userSpaceOnUse", x1: -R, y1: -R, x2: R, y2: R });
    gradient("linearGradient", "gold-bar", [0, 0.5, 1], { x1: 0, y1: 0, x2: 1, y2: 0 });
    gradient("radialGradient", "sun-disc", [0, 0.6, 1], { cx: 0.4, cy: 0.38, r: 0.65 });
    gradient("linearGradient", "enamel-solar", [0, 1], { x1: 0, y1: 0, x2: 1, y2: 1 });
    gradient("radialGradient", "enamel-solar-disc", [0, 0.55, 1], { cx: 0.38, cy: 0.35, r: 0.7 });
    gradient("linearGradient", "enamel-lunar", [0, 1], { x1: 0, y1: 0, x2: 1, y2: 1 });
    gradient("linearGradient", "enamel-heritage", [0, 1], { x1: 0, y1: 0, x2: 1, y2: 1 });
    gradient("radialGradient", "pearl", [0, 0.35, 0.8, 1], { cx: 0.38, cy: 0.34, r: 0.7 });
    gradient("radialGradient", "snake-iris", [0, 0.55, 1], { cx: 0.4, cy: 0.36, r: 0.7 });
    gradient("linearGradient", "face-day", [0, 1], { x1: 0, y1: 0, x2: 0, y2: 1 });
    gradient("linearGradient", "face-night", [0, 1], { x1: 0, y1: 0, x2: 0, y2: 1 });
    gradient("radialGradient", "hub", [0, 1]);
  }

  // The rim as an ouroboros. Its body is the year, and it closes at the winter
  // solstice: the head runs from Blacksun (aNeck) to Nightfest (aSun), its jaws
  // wide open around Nightfest's sun as if eating it, with the tail entering the
  // mouth beneath, so the end swallows the beginning. Blacksun falls anywhere
  // from 1 to 30 days before the solstice: the neck stretches to reach it, and
  // when it is close the head shrinks (down to about half) so that the neck
  // still starts at Blacksun.
  function drawOuroboros(parent, aNeck, aSun) {
    var FACE = 46;                          // back of the skull to the hinge of the jaws, full size
    var NAPE = SNAKE_W + 1.5;               // half-width of the neck where it meets the skull
    var H = aSun - 26 / R * DEG;            // local x = 0: the hinge; the sun sits 26 ahead
    var avail = (H - aNeck) / DEG * R;      // room from Blacksun to the hinge, along the rim
    var f = Math.max(0.55, Math.min(1, avail / (FACE + 8)));  // head length scale
    var fw = 0.55 + 0.45 * f;               // head width scale
    var faceL = FACE * f;
    var S = Math.max(faceL + 8, avail);     // neck to hinge
    var tail = H - 3 * f / R * DEG;         // tip of the tail, at the back of the open mouth
    var neck = H - S / R * DEG + 360 + 0.8; // the body runs on under the neck
    function F(p) { return [p[0] * f, p[1] * fw]; }
    function bez(p0, p1, p2, p3, n) { return cubic(F(p0), F(p1), F(p2), F(p3), n); }
    function halfWidth(a) {
      var t = a - tail;
      return t < 50 ? 1.4 + (SNAKE_W - 1.4) * Math.sin(Math.PI / 2 * t / 50) : SNAKE_W;
    }

    var outer = [], inner = [];
    for (var a = tail; a < neck; a += 0.5) {
      outer.push(polar(R + halfWidth(a), a));
      inner.push(polar(R - halfWidth(a), a));
    }
    outer.push(polar(R + SNAKE_W, neck));
    inner.push(polar(R - SNAKE_W, neck));
    var body = "M" + outer.join("L") + "L" + inner.reverse().join("L") + "Z";

    // Head, in a local frame (x along the rim towards the jaws, y towards the
    // centre of the wheel), bent onto the circle. The snake is seen from the
    // side, the top of its head turned to the centre, so that at the bottom of
    // the wheel it is upright. The neck swells a little from the body to the
    // nape; then the skull: a crown with a ridge over the eye, jowls bulging
    // behind the jaws (the triangular head of a viper), and the jaws, open from
    // the hinge (x = 0), wide enough to take the sun between them.
    var frame = rimFrame(H);
    function bend(p) { return frame([p[0], -p[1]]); }
    function smooth(u) { u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u); }
    function neckW(x) { return SNAKE_W + (NAPE - SNAKE_W) * smooth((x + S) / (S - faceL)); }
    var neckTop = [], neckBottom = [], i, x;
    for (i = 0; i <= 30; i++) { x = -S + (S - faceL) * i / 30; neckTop.push([x, neckW(x)]); }
    for (i = 1; i <= 30; i++) { x = -faceL - (S - faceL) * i / 30; neckBottom.push([x, -neckW(x)]); }
    var crown = cubic([-faceL, NAPE], F([-41, 16]), F([-38, 21.6]), F([-30, 22.8]), 10)
      .concat(bez([-30, 22.8], [-24, 23.6], [-19, 26], [-13, 26], 8))
      .concat(bez([-13, 26], [-9, 26], [-8, 25.4], [-6, 25.4], 4));
    var upperOuter = bez([-6, 25.4], [6, 26.4], [18, 31], [27, 35], 12);
    var snout = bez([27, 35], [31.5, 37], [36, 34.5], [34, 29], 6);
    var upperInner = bez([34, 29], [26, 26], [12, 16.5], [-5, 0.5], 14);
    var lowerInner = bez([-5, 0.5], [8, -8], [19, -16], [28, -24], 14);
    var chin = bez([28, -24], [30.5, -25.6], [30.6, -28.6], [27, -28.6], 5);
    var lowerOuter = bez([27, -28.6], [17, -25.2], [3, -22.4], [-10, -22.6], 12);
    var jowl = bez([-10, -22.6], [-18, -22.6], [-25, -26.2], [-32, -23.6], 8)
      .concat(cubic(F([-32, -23.6]), F([-38, -21.6]), F([-41.5, -16]), [-faceL, -NAPE], 8));
    var head = "M" + neckTop.concat(crown, upperOuter, snout, upperInner, lowerInner, chin,
      lowerOuter, jowl, neckBottom).map(bend).join("L");
    // The inside of the mouth, dark behind the sun, the tail running into it
    var mouth = [F([-5, 0.5])].concat(lowerInner, bez([28, -24], [21, -9], [23, 15], [34, 29], 10), upperInner);

    // Two curved ivory fangs, one on each jaw, raked back into the mouth.
    // edge: the lip, i: where the fang sits on it
    function fang(edge, i, len, base) {
      var p = edge[i], a = edge[i - 1], b = edge[i + 1];
      var ux = b[0] - a[0], uy = b[1] - a[1], n = Math.hypot(ux, uy);
      if (ux < 0) n = -n;                   // u: along the lip, towards the tip of the jaw
      ux /= n; uy /= n;
      var nx = -uy, ny = ux;                // across the lip, into the mouth
      if (nx * (14 * f - p[0]) - ny * p[1] < 0) { nx = -nx; ny = -ny; }
      function at(along, into) { return [p[0] + ux * along + nx * into, p[1] + uy * along + ny * into]; }
      var b0 = at(base / 2, 0), b1 = at(-base / 2, 0), tipPt = at(-0.3 * base, len);
      var pts = [b0].concat(quadratic(b0, at(0.45 * base, 0.6 * len), tipPt, 6),
        quadratic(tipPt, at(-0.25 * base, 0.45 * len), b1, 6));
      return "M" + pts.map(bend).join("L") + "Z";
    }
    var fangs = fang(upperInner, 4, 9 * fw, 4.4 * fw) + fang(lowerInner, 10, 7.5 * fw, 4 * fw);

    // Engraving: each cut is a dark line with a lit edge
    var cuts = "";
    function curve(p0, c, p1) { return "M" + p0 + "Q" + c + " " + p1; }

    // Borders running just inside both edges of the body
    var b1 = [], b2 = [];
    for (a = tail + 4; a < neck - 0.4; a += 0.5) {
      var hw = halfWidth(a) - 3.2;
      if (hw < 1.5) continue;
      b1.push(polar(R + hw, a));
      b2.push(polar(R - hw, a));
    }
    cuts += "M" + b1.join("L") + "M" + b2.join("L");

    // Scales: two staggered rows of scallops, bulging towards the head
    var stepDeg = SNAKE_W * 1.15 / R * DEG;
    var row = 0;
    for (var s = tail + 3; s < neck - stepDeg * 1.2; s += stepDeg / 2, row++) {
      var w = halfWidth(s) - 3.2;
      if (w < 2.5) continue;
      var half = w / 2, vc = (row % 2 ? 1 : -1) * half;
      cuts += curve(polar(R + vc - half * 0.92, s), polar(R + vc, s + stepDeg * 1.15), polar(R + vc + half * 0.92, s));
    }

    // Head: a double collar at the neck, then along the neck the same borders
    // and scales as the body; on the skull, the borders run on along the crown
    // and the jowls, with a row of large plates on the crown, a ridge over the
    // eye, and the fold at the corner of the mouth
    function polyline(pts) { return pts.length > 1 ? "M" + pts.map(bend).join("L") : ""; }
    function within(x0, x1) { return function (p) { return p[0] >= x0 && p[0] <= x1; }; }
    // The eye (kept clear of the jaws, which are drawn again on top, when the head is small)
    var ex = Math.min(-13 * f, -9.5), ey = 13.5 * fw, er = 4.6 * Math.sqrt(f * fw);
    var crownLine = offsetLine(neckTop.concat(crown), 3.2);
    var brow = er + 2.8;
    var headCuts =
      curve(bend([-S + 8, 12.5]), bend([-S + 12.5, 0]), bend([-S + 8, -12.5])) +
      curve(bend([-S + 4, 12.3]), bend([-S + 8.5, 0]), bend([-S + 4, -12.3])) +
      polyline(crownLine.filter(within(-S + 10, ex - brow))) +
      polyline(offsetLine(jowl.concat(neckBottom), 3.2).filter(within(-S + 10, -14 * f))) +
      curve(bend([ex - brow, ey + 0.8]), bend([ex - 0.3, ey + 2 * brow - 1]), bend([ex + 0.9 * brow, ey + 1.6])) +
      curve(bend(F([-5, 0.5])), bend(F([-14, -1.5])), bend(F([-22, 3])));
    // Plates on the crown, from behind the eye back to the nape, each running
    // up to the border
    var px = ex - er - 5.2, base = ey - 2;
    if (px > -faceL + 5) headCuts += polyline([[px, base], [-faceL + 2, base]]);
    for (; px > -faceL + 5; px -= 7) {
      var rim = crownLine.reduce(function (b, p) { return Math.abs(p[0] - px) < Math.abs(b[0] - px) ? p : b; });
      headCuts += curve(bend([px, rim[1]]), bend([px + 5 * f, (rim[1] + base) / 2]), bend([px, base]));
    }
    var hStep = SNAKE_W * 1.15;
    row = 0;
    for (x = -S + 14; x < -faceL - hStep; x += hStep / 2, row++) {
      var hh = (neckW(x) - 3.2) / 2, cy = row % 2 ? hh : -hh;
      headCuts += curve(bend([x, cy - hh * 0.92]), bend([x + hStep * 1.15, cy]), bend([x, cy + hh * 0.92]));
    }

    // Jaws: a row of scales along each lip
    function lipScales(edge, from, to, d) {
      var lip = offsetLine(edge, 0.9 * fw), line = offsetLine(edge, d);
      var out = polyline(line.slice(from, to + 1));
      for (var k = from + 1; k < to; k += 2) out += polyline([lip[k], line[k]]);
      return out;
    }
    var jawCuts = lipScales(upperInner, 1, 11, 3.8 * fw) + lipScales(lowerInner, 2, 12, 3.4 * fw);

    var g = el("g", { class: "ouroboros" }, parent);
    el("path", { d: "M" + mouth.map(bend).join("L") + "Z", class: "snake-mouth" }, g);
    el("path", { d: body, fill: "url(#gold-bevel)" }, g);
    el("path", { d: body, fill: "url(#gold-sheen)" }, g);
    el("path", { d: cuts, class: "engrave-lit" }, g);
    el("path", { d: cuts, class: "engrave" }, g);
    el("path", { d: body, class: "gold-edge" }, g);

    el("path", { d: head + "Z", fill: "url(#gold-bevel)" }, g);
    el("path", { d: head + "Z", fill: "url(#gold-sheen)" }, g);
    el("path", { d: headCuts, class: "engrave-lit" }, g);
    el("path", { d: headCuts, class: "engrave" }, g);
    el("path", { d: head, class: "gold-edge" }, g);  // open at the neck, so it flows into the body

    // The eye: an amber jewel with a slit pupil, set under the ridge, lit from the top left
    var ec = [ex, ey], eye = bend(ec);
    el("circle", { cx: eye[0], cy: eye[1], r: er + 1.2, class: "snake-socket" }, g);
    el("circle", { cx: eye[0], cy: eye[1], r: er, fill: "url(#snake-iris)" }, g);
    var pk = 0.8 * er, pw = 0.3 * er;  // half-length and control width of the pupil
    var pupil = [[ec[0], ec[1] - pk]]
      .concat(cubic([ec[0], ec[1] - pk], [ec[0] + pw, ec[1] - pk / 2], [ec[0] + pw, ec[1] + pk / 2], [ec[0], ec[1] + pk], 6))
      .concat(cubic([ec[0], ec[1] + pk], [ec[0] - pw, ec[1] + pk / 2], [ec[0] - pw, ec[1] - pk / 2], [ec[0], ec[1] - pk], 6));
    el("path", { d: "M" + pupil.map(bend).join("L") + "Z", class: "snake-pupil" }, g);
    el("circle", { cx: eye[0] - 0.38 * er, cy: eye[1] - 0.38 * er, r: Math.max(0.8, 0.28 * er), class: "snake-glint" }, g);

    // The jaws again, drawn later on top of the celebrations, so that
    // Nightfest's sun (mouthful) sits inside the open mouth. Both are clipped
    // at the hinge: the shadow of the jaws does not fall back across the head,
    // and the rays of the sun do not poke out of the back of the mouth.
    return function drawJaws(layer, mouthful) {
      var clip = el("clipPath", { id: "jaws-clip" }, layer);
      el("path", {
        d: "M" + [F([-6, 70]), F([-6, 25.4]), F([-5, 0.5]), F([-10, -22.6]), F([-10, -70]), [90, -70], [90, 70]]
          .map(bend).join("L") + "Z"
      }, clip);
      if (mouthful) mouthful.setAttribute("clip-path", "url(#jaws-clip)");
      var jaws = el("g", { class: "ouroboros jaws", "clip-path": "url(#jaws-clip)" }, layer);
      var upper = [F([-6, 25.4])].concat(upperOuter, snout, upperInner).map(bend);
      var lower = [F([-5, 0.5])].concat(lowerInner, chin, lowerOuter).map(bend);
      var fill = "M" + upper.join("L") + "ZM" + lower.join("L") + "Z";
      el("path", { d: fill, fill: "url(#gold-bevel)" }, jaws);
      el("path", { d: fill, fill: "url(#gold-sheen)" }, jaws);
      el("path", { d: jawCuts, class: "engrave-lit" }, jaws);
      el("path", { d: jawCuts, class: "engrave" }, jaws);
      el("path", { d: "M" + upper.join("L") + "M" + lower.join("L"), class: "gold-edge" }, jaws);
      el("path", { d: fangs, class: "snake-fang" }, jaws);
      var nostril = bend(F([31.5, 32.2]));
      el("circle", { cx: nostril[0], cy: nostril[1], r: Math.max(0.9, 1.4 * fw), class: "snake-nostril" }, jaws);
    };
  }

  function pt(x, y) { return x.toFixed(2) + "," + y.toFixed(2); }

  // Rays of a sun centred on (cx, cy): n triangles, alternately long and short
  function sunRays(cx, cy, n, base, long, short, spread) {
    var d = "";
    for (var i = 0; i < n; i++) {
      var a = i * 360 / n;
      var p0 = polar(base, a - spread), p1 = polar(i % 2 ? short : long, a), p2 = polar(base, a + spread);
      d += "M" + pt(cx + p0[0], cy + p0[1]) + "L" + pt(cx + p1[0], cy + p1[1]) + "L" + pt(cx + p2[0], cy + p2[1]) + "Z";
    }
    return d;
  }

  // A crescent moon centred on (cx, cy): a disc of radius r, minus the same disc
  // shifted aside. Unrotated, its horns point right; rot turns it clockwise (degrees).
  // Only the two horn tips need rotating: the arcs are circles.
  function crescentPath(cx, cy, r, rot) {
    var shift = 0.62 * r, ix = shift / 2, iy = Math.sqrt(r * r - ix * ix), x = ix + 0.3 * r;
    var t = (rot || 0) * Math.PI / 180, c = Math.cos(t), s = Math.sin(t);
    function at(px, py) { return pt(cx + px * c - py * s, cy + px * s + py * c); }
    return "M" + at(x, -iy) + "A" + r + "," + r + " 0 1 0 " + at(x, iy) +
      "A" + r + "," + r + " 0 0 1 " + at(x, -iy) + "Z";
  }

  // A three-pointed crown centred on (cx, cy), rotated clockwise by rot degrees
  // (0: upright), scaled by s
  function crownShape(cx, cy, rot, s) {
    var t = rot * Math.PI / 180, c = Math.cos(t), sn = Math.sin(t);
    function at(p) { var x = p[0] * s, y = p[1] * s; return pt(cx + x * c - y * sn, cy + x * sn + y * c); }
    return {
      body: "M" + [[-12, 9], [-13.5, -6], [-6.5, 0], [0, -10], [6.5, 0], [13.5, -6], [12, 9]].map(at).join("L") + "Z",
      band: "M" + at([-12.3, 4]) + "L" + at([12.3, 4]),
      jewels: [[-13.5, -8.2], [0, -12.4], [13.5, -8.2]].map(function (p) { return at(p).split(","); }),
      r: 2.4 * s
    };
  }

  // A small eight-pointed star, painted on the night half of the face
  function starPath(x, y, s) {
    var pts = [];
    for (var i = 0; i < 16; i++) {
      var r = i % 2 ? s * 0.38 : (i % 4 ? s * 0.6 : s);
      var t = i * Math.PI / 8;
      pts.push([(x + r * Math.sin(t)).toFixed(1), (y - r * Math.cos(t)).toFixed(1)]);
    }
    return "M" + pts.join("L") + "Z";
  }

  function renderDial() {
    var year = state.year;
    var svg = document.getElementById("dial");
    while (svg.lastChild) svg.removeChild(svg.lastChild);
    hideTip();

    el("title", {}, svg).textContent = "The year " + year + " as a wheel";
    var defs = el("defs", {}, svg);
    defsFor(defs);

    var isCurrentYear = year === st.year;
    var events = C.celebrations(year);
    var first = C.dayFromYMD(year, 1, 1);

    // The painted face: lapis above the horizon (Bright Days), night below (Dark Nights)
    el("path", { d: "M" + -R_FACE + ",0A" + R_FACE + "," + R_FACE + " 0 0 1 " + R_FACE + ",0Z", fill: "url(#face-day)" }, svg);
    el("path", { d: "M" + R_FACE + ",0A" + R_FACE + "," + R_FACE + " 0 0 1 " + -R_FACE + ",0Z", fill: "url(#face-night)" }, svg);

    // A few gold stars in the night, clear of the spokes and of each other
    var seed = 11, stars = "", placed = [];
    function rand() { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }
    for (var tries = 0; placed.length < 11 && tries < 400; tries++) {
      var sa = 100 + rand() * 160, sr = 178 + rand() * 80;
      var offSpoke = Math.abs(((sa % 45) + 45) % 45 - 22.5);
      if (offSpoke > 15) continue;
      var sp = polar(sr, sa);
      if (placed.some(function (q) { return Math.hypot(q[0] - sp[0], q[1] - sp[1]) < 46; })) continue;
      placed.push(sp);
      stars += starPath(sp[0], sp[1], 5 + rand() * 4);
    }
    el("path", { d: stars, class: "face-star" }, svg);

    // Hub, and spokes connecting each solar celebration to it. Spokes break
    // around the labels of the ring of cycles.
    events.forEach(function (c) {
      if (c.type !== "solar") return;
      var a = C.angle(c.instant);
      [[R_HUB, R_CYCLE - 19], [R_CYCLE + 19, R_FACE - 1]].forEach(function (seg) {
        var p0 = polar(seg[0], a), p1 = polar(seg[1], a);
        el("line", { x1: p0[0], y1: p0[1], x2: p1[0], y2: p1[1], class: "spoke" + (c.exact ? " spoke-main" : "") }, svg);
      });
    });
    el("circle", { r: R_HUB, fill: "url(#hub)", class: "hub" }, svg);
    el("circle", { r: R_HUB - 8, class: "hub-inner" }, svg);

    // Months: a notch on the face at the start of each, its name outside the rim
    for (var m = 0; m < 12; m++) {
      var start = C.dayFromYMD(year, m + 1, 1);
      var am = C.angle(C.dayToDate(start));
      var q0 = polar(R_FACE - 1, am), q1 = polar(R_FACE - 15, am);
      el("line", { x1: q0[0], y1: q0[1], x2: q1[0], y2: q1[1], class: "month-notch" }, svg);
      var pm = polar(R + 40, C.angle(noonOf(start + 14)));
      el("text", { x: pm[0], y: pm[1], class: "month" }, svg).textContent = MONTHS[m];
    }

    // Ring of cycles: the seasons, Rise / Fall and Bright Days / Dark Nights
    [
      { a: 0, text: "Bright Days", cls: "cyc-period" },
      { a: 45, text: "Summer", cls: "cyc-season" },
      { a: 90, text: "Fall", cls: "cyc-phase" },
      { a: 135, text: "Autumn", cls: "cyc-season" },
      { a: 180, text: "Dark Nights", cls: "cyc-period" },
      { a: 225, text: "Winter", cls: "cyc-season" },
      { a: 270, text: "Rise", cls: "cyc-phase" },
      { a: 315, text: "Spring", cls: "cyc-season" }
    ].forEach(function (l, i) {
      var ccw = l.a > 90 && l.a < 270; // keep text upright on the bottom half
      var id = "cyc-" + i;
      el("path", { id: id, d: arcPath(R_CYCLE, l.a + (ccw ? 60 : -60), l.a + (ccw ? -60 : 60), ccw), fill: "none" }, defs);
      var t = el("text", { class: "cyc " + l.cls, dy: "0.35em" }, svg);
      el("textPath", { href: "#" + id, startOffset: "50%" }, t).textContent = l.text;
    });

    // The rim: the snake's head runs from Blacksun to Nightfest
    var byKey = {};
    events.forEach(function (c) { byKey[c.key] = c; });
    var drawJaws = drawOuroboros(svg, C.angle(byKey.Blacksun.instant), C.angle(byKey.Nightfest.instant));

    // Celebrations, set on the gold
    var markers = el("g", { class: "markers" }, svg);
    // Moons are drawn last, so a full moon right next to a sun stays visible
    // (a Blacksun on the solstice sits in front of the sun, like an eclipse)
    var order = events.filter(function (c) { return c.type !== "lunar"; })
      .concat(events.filter(function (c) { return c.type === "lunar"; }));
    // Hit areas: generous, but never more than half the way to the nearest
    // neighbour, so that close celebrations can each be hovered
    var spots = order.map(function (c) { return polar(R, C.angle(c.instant)); });
    order.forEach(function (c, i) {
      var a = C.angle(c.instant);
      var nearest = Infinity;
      spots.forEach(function (q, j) {
        if (j !== i) nearest = Math.min(nearest, Math.hypot(q[0] - spots[i][0], q[1] - spots[i][1]));
      });
      var hitR = Math.max(12, Math.min(34, nearest / 2));
      var past = isCurrentYear && c.day < st.today;
      var isNext = st.next && st.next.key === c.key && st.next.year === c.year;
      var isToday = st.todays.some(function (t) { return t.key === c.key && t.year === c.year; });
      var g = el("g", {
        class: "marker " + c.type + (past ? " past" : "") + (isNext ? " next" : "") + (isToday ? " today" : ""),
        "data-key": c.key, tabindex: "0", role: "link",
        "aria-label": c.key + ", " + dayText(c.day, F.full)
      }, markers);

      var p = polar(R, a);
      if (isNext || isToday) el("circle", { cx: p[0], cy: p[1], r: 34, class: "pulse" }, g);
      // Set on the gold: a red sun for solar celebrations (larger, with twelve
      // rays, for the solstices and equinoxes), and a blue-violet crescent for
      // lunar ones, lying along the rim with its horns pointing clockwise
      var jewel = el("g", { class: "jewel" }, g);
      if (c.type === "heritage") {
        // A green enamel crown with pearls, for traditions kept on fixed dates,
        // its points turned towards the centre of the wheel
        var cr = crownShape(p[0], p[1], a + 180, 1.25);
        el("path", { d: cr.body, fill: "url(#enamel-heritage)", class: "crown-mark" }, jewel);
        el("path", { d: cr.band, class: "crown-band" }, jewel);
        cr.jewels.forEach(function (j) {
          el("circle", { cx: j[0], cy: j[1], r: cr.r, fill: "url(#pearl)", class: "crown-pearl" }, jewel);
        });
      } else if (c.type === "lunar") {
        el("path", { d: crescentPath(p[0], p[1], 15, a), fill: "url(#enamel-lunar)", class: "moon-mark" }, jewel);
      } else if (c.exact) {
        el("path", { d: sunRays(p[0], p[1], 12, 15.5, 33, 25, 11), fill: "url(#enamel-solar)", class: "sun-mark" }, jewel);
        el("circle", { cx: p[0], cy: p[1], r: 15, fill: "url(#enamel-solar-disc)", class: "sun-mark" }, jewel);
      } else {
        el("path", { d: sunRays(p[0], p[1], 8, 11.5, 23.5, 19, 16), fill: "url(#enamel-solar)", class: "sun-mark" }, jewel);
        el("circle", { cx: p[0], cy: p[1], r: 11, fill: "url(#enamel-solar-disc)", class: "sun-mark" }, jewel);
      }
      el("circle", { cx: p[0], cy: p[1], r: hitR, class: "hit" }, g);

      if (c.type !== "lunar") {
        // Solar and heritage celebrations: outside the rim, horizontal
        var lp = polar(R + 88, a);
        var anchor = Math.abs(lp[0]) < 60 ? "middle" : lp[0] > 0 ? "start" : "end";
        var dy = lp[1] < -300 ? -14 : lp[1] > 300 ? 18 : 2;
        el("text", { x: lp[0], y: lp[1] + dy, "text-anchor": anchor, class: "label solar-label" }, g).textContent = c.key;
        el("text", { x: lp[0], y: lp[1] + dy + 25, "text-anchor": anchor, class: "label-date" }, g)
          .textContent = dayText(c.day, F.dayMon);
      } else {
        // On the face, along the radius
        var lp2 = polar(R_FACE - 24, a);
        var rot = a - 90, flip = a > 180; // left half: flip so the text reads left to right
        el("text", {
          x: lp2[0], y: lp2[1], class: "label lunar-label",
          "text-anchor": flip ? "start" : "end",
          transform: "rotate(" + (flip ? rot + 180 : rot) + " " + lp2[0] + " " + lp2[1] + ")"
        }, g).textContent = c.key;
      }
    });

    // The snake's jaws close over the edges of Nightfest's sun
    drawJaws(svg, markers.querySelector('.marker[data-key="Nightfest"] .jewel'));

    // Centre: tonight's moon and today's date
    var centre = el("g", { class: "centre" }, svg);
    var moon = A.moonState(now);
    var mg = el("g", { class: "moon", transform: "translate(0,-52)" }, centre);
    el("circle", { r: 42, class: "moon-dark" }, mg);
    el("path", { d: moonPath(moon.phase, 42), fill: "url(#pearl)", class: "moon-lit" }, mg);
    el("circle", { r: 42, class: "moon-rim" }, mg);
    el("title", {}, mg).textContent = moonPhaseName(moon.phase) + ", " +
      Math.round(moon.illumination * 100) + "% illuminated";
    el("text", { x: 0, y: 30, class: "centre-date" }, centre).textContent = dayText(st.today, F.dayMonth);
    el("text", { x: 0, y: 62, class: "centre-sub" }, centre).textContent = moonPhaseName(moon.phase);
    var n = C.labDay(moon.next.date) - st.today;
    var nextName = moon.next.type === "full" ? "Full moon" : "New moon";
    el("text", { x: 0, y: 86, class: "centre-sub" }, centre).textContent =
      n <= 0 ? nextName + " today" : n === 1 ? nextName + " tomorrow" : nextName + " in " + n + " days";

    // Today: the hand, carrying a gilded sun round the year
    if (isCurrentYear) {
      var hand = el("g", { class: "hand" }, svg);
      var tip = -(R_FACE - 3), sunY = -(R - 84);
      el("path", {
        d: "M-5," + -R_HUB + "L-2," + (tip + 26) + "L0," + tip + "L2," + (tip + 26) + "L5," + -R_HUB + "Z",
        fill: "url(#gold-bar)", class: "hand-needle"
      }, hand);
      el("path", { d: sunRays(0, sunY, 16, 19, 38, 30, 7), fill: "url(#gold-bar)", class: "sun-rays" }, hand);
      el("circle", { cx: 0, cy: sunY, r: 20, fill: "url(#sun-disc)", class: "sun-disc" }, hand);
      el("circle", { cx: 0, cy: -R_HUB, r: 10, fill: "url(#sun-disc)", class: "hand-pivot" }, hand);

      var target = C.angle(now);
      var from = C.angle(C.dayToDate(first));
      if (target < from) target += 360;
      if (REDUCED_MOTION) {
        hand.style.transform = "rotate(" + target + "deg)";
      } else {
        hand.style.transform = "rotate(" + from + "deg)";
        hand.getBoundingClientRect(); // flush, so the transition runs
        requestAnimationFrame(function () {
          hand.classList.add("animate");
          hand.style.transform = "rotate(" + target + "deg)";
        });
      }
    }

    // Interactions: hover or keyboard focus shows the details box; click opens the card.
    // On touch screens (no hover), a tap goes straight to the card.
    Array.prototype.forEach.call(markers.querySelectorAll(".marker"), function (mk) {
      var key = mk.getAttribute("data-key");
      var c = events.filter(function (e) { return e.key === key; })[0];
      mk.addEventListener("click", function () { hideTip(); select(key, state.year); });
      mk.addEventListener("keydown", function (e) {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); hideTip(); select(key, state.year); }
        if (e.key === "Escape") hideTip();
      });
      mk.addEventListener("mouseenter", function () { hot(key, true); if (CAN_HOVER) showTip(c, mk); });
      mk.addEventListener("mouseleave", function () { hot(key, false); hideTip(); });
      mk.addEventListener("focus", function () { hot(key, true); if (mk.matches(":focus-visible")) showTip(c, mk); });
      mk.addEventListener("blur", function () { hot(key, false); hideTip(); });
    });
  }

  // ---------------------------------------------------------------------------
  // The list of celebrations
  // ---------------------------------------------------------------------------
  function renderList() {
    var year = state.year;
    document.getElementById("list-year").textContent = year;
    document.getElementById("nav-year").textContent = year;
    var list = document.getElementById("list");
    list.innerHTML = "";
    C.celebrations(year).forEach(function (c) {
      var info = INFO[c.key];
      var diff = c.day - st.today;
      var isNext = st.next.key === c.key && st.next.year === c.year;
      var li = document.createElement("li");
      li.id = c.key;
      li.className = "cel " + c.type + (diff < 0 ? " past" : "") + (isNext ? " next" : "") + (diff === 0 ? " today" : "");

      li.innerHTML =
        '<div class="cel-date">' +
        '<span class="cel-day">' + dayText(c.day, F.day) + "</span>" +
        '<span class="cel-mon">' + dayText(c.day, F.mon) + "</span>" +
        '<span class="cel-dow">' + dayText(c.day, F.weekday) + "</span>" +
        "</div>" +
        '<div class="cel-body">' +
        '<h3><span class="glyph" aria-hidden="true"></span>' + c.key +
        (info.alias ? ' <span class="alias">' + info.alias + "</span>" : "") +
        ' <span class="rel">' + relative(diff) + "</span></h3>" +
        '<p class="rule">' + ruleLine(c) + "</p>" +
        '<p class="desc">' + info.description + "</p>" +
        "</div>";
      li.addEventListener("mouseenter", function () { hot(c.key, true); });
      li.addEventListener("mouseleave", function () { hot(c.key, false); });
      list.appendChild(li);
    });
  }

  // "Winter solstice · 20:50 GMT", "Full moon before Rootday · full moon at 04:11 GMT"
  function ruleLine(c) {
    var when = c.exact ? (c.type === "lunar" ? "full moon at " : "") + F.time.format(c.instant) : "";
    return INFO[c.key].rule + (when ? " · " + when : "");
  }

  // ---------------------------------------------------------------------------
  // Details box, shown when hovering (or focusing) a celebration on the wheel
  // ---------------------------------------------------------------------------
  var tip = document.getElementById("tip");
  var CAN_HOVER = window.matchMedia("(hover: hover)").matches;

  function showTip(c, mk) {
    var info = INFO[c.key];
    tip.className = "tip " + c.type;
    tip.innerHTML =
      '<p class="tip-name"><span class="glyph" aria-hidden="true"></span>' + c.key +
      (info.alias ? ' <span class="alias">' + info.alias + "</span>" : "") + "</p>" +
      '<p class="tip-date">' + dayText(c.day, F.full) +
      ' <span class="tip-rel">' + relative(c.day - st.today) + "</span></p>" +
      '<p class="tip-rule">' + ruleLine(c) + "</p>" +
      '<p class="tip-desc">' + info.description + "</p>";

    // Open the box towards the centre of the wheel, just clear of the marker
    var wheel = tip.parentNode.getBoundingClientRect();
    var dial = document.getElementById("dial").getBoundingClientRect();
    var hit = mk.querySelector(".hit").getBoundingClientRect();
    var mx = hit.left + hit.width / 2 - wheel.left, my = hit.top + hit.height / 2 - wheel.top;
    var dx = dial.left + dial.width / 2 - wheel.left - mx, dy = dial.top + dial.height / 2 - wheel.top - my;
    var len = Math.hypot(dx, dy) || 1;
    dx /= len; dy /= len;
    var x = mx + dx * (hit.width / 2 + 6), y = my + dy * (hit.height / 2 + 6);
    var w = tip.offsetWidth, h = tip.offsetHeight;
    var left = dx > 0.35 ? x : dx < -0.35 ? x - w : x - w / 2;
    var top = dy > 0.35 ? y : dy < -0.35 ? y - h : y - h / 2;
    tip.style.left = Math.max(4, Math.min(left, wheel.width - w - 4)) + "px";
    tip.style.top = Math.max(4, Math.min(top, wheel.height - h - 4)) + "px";
    tip.classList.add("show");
  }

  function hideTip() { tip.classList.remove("show"); }

  function hot(key, on) {
    var m = document.querySelector('.marker[data-key="' + key + '"]');
    var li = document.getElementById(key);
    if (m) m.classList.toggle("hot", on);
    if (li) li.classList.toggle("hot", on);
  }

  function select(key, year) {
    if (year !== state.year) { state.year = year; render(); }
    var li = document.getElementById(key);
    if (!li) return;
    li.scrollIntoView({ behavior: REDUCED_MOTION ? "auto" : "smooth", block: "center" });
    li.classList.remove("flash");
    void li.offsetWidth;
    li.classList.add("flash");
    if (history.replaceState) history.replaceState(null, "", location.search + "#" + key);
  }

  function render() {
    renderDial();
    renderList();
    document.getElementById("nav-today").hidden = state.year === st.year;
  }

  // ---------------------------------------------------------------------------
  // Calendar file (.ics): all-day events for ten years
  // ---------------------------------------------------------------------------
  function icsEscape(s) { return s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\n/g, "\\n"); }
  function icsFold(line) {
    var out = [];
    while (line.length > 74) { out.push(line.slice(0, 74)); line = " " + line.slice(74); }
    out.push(line);
    return out.join("\r\n");
  }
  function icsDay(day) { return C.dayToDate(day).toISOString().slice(0, 10).replace(/-/g, ""); }
  function plain(html) { var d = document.createElement("div"); d.innerHTML = html; return d.textContent; }

  function downloadICS() {
    var from = state.year, years = 10;
    var stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+/, "");
    var lines = [
      "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Reality Bending Lab//Calendar//EN",
      "CALSCALE:GREGORIAN", "METHOD:PUBLISH", "X-WR-CALNAME:Reality Bending Lab"
    ];
    for (var y = from; y < from + years; y++) {
      C.celebrations(y).forEach(function (c) {
        var info = INFO[c.key];
        lines.push(
          "BEGIN:VEVENT",
          "UID:" + c.key.toLowerCase() + "-" + c.year + "@realitybending-calendar",
          "DTSTAMP:" + stamp,
          "DTSTART;VALUE=DATE:" + icsDay(c.day),
          "DTEND;VALUE=DATE:" + icsDay(c.day + 1),
          "SUMMARY:" + icsEscape(c.key),
          "DESCRIPTION:" + icsEscape(info.rule + ". " + plain(info.description)),
          "TRANSP:TRANSPARENT",
          "END:VEVENT"
        );
      });
    }
    lines.push("END:VCALENDAR");
    var blob = new Blob([lines.map(icsFold).join("\r\n") + "\r\n"], { type: "text/calendar" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "RealityBendingLab-Calendar-" + from + "-" + (from + years - 1) + ".ics";
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }

  // ---------------------------------------------------------------------------
  // Starry sky for the Dark Nights
  // ---------------------------------------------------------------------------
  function renderStars() {
    var svg = document.getElementById("stars");
    var seed = 7;
    function rand() { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }
    for (var i = 0; i < 140; i++) {
      el("circle", {
        cx: (rand() * 100).toFixed(2) + "%", cy: (rand() * 100).toFixed(2) + "%",
        r: (rand() * 1.1 + 0.3).toFixed(2), opacity: (rand() * 0.5 + 0.15).toFixed(2)
      }, svg);
    }
  }

  // ---------------------------------------------------------------------------
  // Wire up
  // ---------------------------------------------------------------------------
  document.getElementById("nav-prev").addEventListener("click", function () { state.year--; render(); });
  document.getElementById("nav-next").addEventListener("click", function () { state.year++; render(); });
  document.getElementById("nav-today").addEventListener("click", function () { state.year = st.year; render(); });
  document.getElementById("ics").addEventListener("click", downloadICS);
  document.getElementById("status").addEventListener("click", function (e) {
    var a = e.target.closest("a[data-key]");
    if (!a) return;
    e.preventDefault();
    select(a.getAttribute("data-key"), +a.getAttribute("data-year"));
  });

  renderStars();
  renderStatus();
  render();

  // Deep links such as #Nightfest open the next occurrence of that celebration
  var hash = decodeURIComponent(location.hash.slice(1));
  if (INFO[hash]) {
    var upcoming = C.celebrations(st.year).concat(C.celebrations(st.year + 1))
      .filter(function (c) { return c.key === hash && c.day >= st.today; })[0];
    if (upcoming) setTimeout(function () { select(hash, upcoming.year); }, 300);
  }
})();
