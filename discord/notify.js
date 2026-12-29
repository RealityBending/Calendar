/*
 * Celebration reminders for the lab's Discord, sent through a webhook.
 *
 * Meant to run once a day (see .github/workflows/discord.yml). Each run announces
 * the celebrations falling today, and those falling in exactly two weeks. Dates
 * come from the page's own code in js/, so they always match the site.
 *
 *   node discord/notify.js                                post today's reminders
 *   node discord/notify.js --dry-run                      print them instead
 *   node discord/notify.js --date 2026-12-07 --dry-run    as if it were that day
 *
 * The webhook URL is read from the DISCORD_WEBHOOK_URL environment variable
 * (never put it in this file: anyone who has it can post in the channel).
 * REMINDER_DATE and DRY_RUN=true can stand in for --date and --dry-run.
 * The webhook's name and picture are set in Discord, not here.
 */
"use strict";

var fs = require("fs");
var path = require("path");
var vm = require("vm");

// Load the page's scripts as the browser does: as plain scripts, run with the
// global object as `this`. They define Astro, CELEBRATIONS and Calendar.
["astro.js", "celebrations.js", "calendar.js"].forEach(function (name) {
  var file = path.join(__dirname, "..", "js", name);
  vm.runInThisContext(fs.readFileSync(file, "utf8"), { filename: file });
});

var SITE = "https://realitybending.github.io/Calendar/";

// When to announce a celebration (days before it), and what to say.
var REMINDERS = [
  {
    days: 0,
    text: function (c) { return "🎉 **Today is " + c.key + "!** Happy celebrations!"; }
  },
  {
    days: 14,
    text: function (c) {
      return "📅 **Celebration: " + c.key + "** is in 2 weeks (" + dayText(c.day) + "). " +
        "Time to plan something!";
    }
  },
  // TEMPORARY, to test the webhook on 29 December 2026, 8 days before Kingsday.
  // Remove together with the push trigger in .github/workflows/discord.yml.
  {
    days: 8,
    text: function (c) {
      return "📅 **Celebration: " + c.key + "** is in 8 days (" + dayText(c.day) + "). " +
        "Time to plan something!";
    }
  }
];

// The page's colours for each kind of celebration (css/style.css, night theme)
var COLORS = { solar: 0xff4f3e, lunar: 0xa9a2ff, heritage: 0x4fd08a };

// ---------------------------------------------------------------------------
// Formatting
// ---------------------------------------------------------------------------
// Spelled out rather than left to Intl, whose en-GB output varies a little
// between runtimes ("Monday 21 December" vs "Monday, 21 December").
var WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
var MONTHS = ["January", "February", "March", "April", "May", "June", "July",
  "August", "September", "October", "November", "December"];

// Lab calendar day (integer) -> "Monday 21 December" (with the year if asked)
function dayText(day, withYear) {
  var d = Calendar.dayToDate(day);
  return WEEKDAYS[d.getUTCDay()] + " " + d.getUTCDate() + " " + MONTHS[d.getUTCMonth()] +
    (withYear ? " " + d.getUTCFullYear() : "");
}

function isoDay(day) { return Calendar.dayToDate(day).toISOString().slice(0, 10); }

// The descriptions in js/celebrations.js are HTML; Discord reads Markdown.
function toMarkdown(html) {
  return html
    .replace(/<a\s[^>]*href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/g, function (_, url, text) {
      // Brackets in a URL would end a Markdown link early, e.g. Epiphany_(holiday)
      return "[" + text + "](" + url.replace(/\(/g, "%28").replace(/\)/g, "%29") + ")";
    })
    .replace(/<\/?(b|strong)>/g, "**")
    .replace(/<\/?(i|em)>/g, "*")
    .replace(/<[^>]+>/g, "")
    .replace(/&quot;/g, '"').replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
}

function capitalize(s) { return s.charAt(0).toUpperCase() + s.slice(1); }

// One Discord message: the reminder as text (it shows in notifications), and a
// card with the celebration's description and a link to it on the page.
function message(c, reminder) {
  var info = CELEBRATIONS[c.key] || {};
  return {
    content: reminder.text(c),
    embeds: [{
      title: c.key + (info.alias ? " · " + info.alias : ""),
      url: SITE + "#" + c.key,
      description: toMarkdown(info.description || ""),
      color: COLORS[c.type],
      footer: {
        text: [c.type && capitalize(c.type), info.rule, dayText(c.day, true)]
          .filter(Boolean).join(" · ")
      }
    }]
  };
}

// ---------------------------------------------------------------------------
// Run
// ---------------------------------------------------------------------------
function option(name) {
  var args = process.argv.slice(2);
  for (var i = 0; i < args.length; i++) {
    if (args[i] === name) return args[i + 1] || "";
    if (args[i].indexOf(name + "=") === 0) return args[i].slice(name.length + 1);
  }
  return undefined;
}

function today() {
  var date = option("--date") || process.env.REMINDER_DATE;
  if (!date) return Calendar.labDay(new Date());
  var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date.trim());
  var day = m && Calendar.dayFromYMD(+m[1], +m[2], +m[3]);
  if (!m || isoDay(day) !== m[0]) {
    throw new Error("The date should be a real day written like 2026-12-07, not \"" + date + "\".");
  }
  return day;
}

async function post(url, payload) {
  var res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });
  // The error shows Discord's answer, never the webhook URL (a secret)
  if (!res.ok) throw new Error("Discord refused the message (" + res.status + "): " + await res.text());
}

async function main() {
  var dryRun = process.argv.indexOf("--dry-run") >= 0 || process.env.DRY_RUN === "true";
  // Checked every day, so a missing secret shows up at once, not on the next celebration
  var url = process.env.DISCORD_WEBHOOK_URL;
  if (!dryRun && !url) throw new Error("Set DISCORD_WEBHOOK_URL to the webhook's URL, or use --dry-run.");
  var day = today();
  var year = Calendar.dayToDate(day).getUTCFullYear();

  // This year and next: a reminder two weeks ahead can fall in January
  var celebrations = Calendar.celebrations(year).concat(Calendar.celebrations(year + 1));
  var messages = [];
  REMINDERS.forEach(function (r) {
    celebrations.forEach(function (c) {
      if (c.day === day + r.days) messages.push(message(c, r));
    });
  });

  console.log(isoDay(day) + ": " + messages.length + " reminder" + (messages.length === 1 ? "" : "s") +
    (dryRun ? " (dry run, nothing sent)" : ""));

  if (dryRun) {
    messages.forEach(function (m) { console.log(JSON.stringify(m, null, 2)); });
    return;
  }
  for (var i = 0; i < messages.length; i++) {
    await post(url, messages[i]);
    console.log("Sent: " + messages[i].content);
  }
}

main().catch(function (err) {
  console.error(err.message);
  process.exit(1);
});
