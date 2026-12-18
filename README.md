# Reality Bending Lab's Calendar

**→ [realitybending.github.io/Calendar](https://realitybending.github.io/Calendar/)**

In the Reality Bending Lab, we follow an astronomical calendar. The year turns on two
overlapping cycles: the **Rise** and **Fall** of the sun (from the winter solstice to the
summer solstice and back), and the **Bright Days** and **Dark Nights** (from the spring
equinox to the autumn equinox and back). Eight solar celebrations mark the solstices, the
equinoxes and the days midway between them; five lunar celebrations fall on full moons; and
heritage celebrations keep cultural traditions on fixed dates.

The page shows where we are in the year as a wheel, the next celebration, and the dates of
all celebrations for any year. Celebrations can be added to your calendar app (`.ics`).

## The celebrations

| Celebration    | Type     | Rule                                  |
| -------------- | -------- | ------------------------------------- |
| Kingsday       | Heritage | 6 January (Epiphany, Fête des Rois)   |
| Winenight      | Lunar    | Full moon before Preparationday       |
| Preparationday | Solar    | Midway between Nightfest and Risefest |
| Innocentnight  | Lunar    | Full moon before Risefest             |
| Risefest       | Solar    | Spring equinox                        |
| Loversnight    | Lunar    | Full moon closest to Flowerday        |
| Flowerday      | Solar    | Midway between Risefest and Sunfest   |
| Sunfest        | Solar    | Summer solstice                       |
| Harvestday     | Solar    | Midway between Sunfest and Fallfest   |
| Fallfest       | Solar    | Autumn equinox                        |
| Deadsnight     | Lunar    | Full moon before Rootday              |
| Rootday        | Solar    | Midway between Fallfest and Nightfest |
| Blacksun       | Lunar    | Full moon before Nightfest            |
| Nightfest      | Solar    | Winter solstice                       |

Dates are calendar days in UK time (the lab is in Brighton).

## How it works

A static page with no build step and no server: everything is computed in the visitor's
browser, so it is always up to date.

- [`js/astro.js`](js/astro.js): equinoxes, solstices and moon phases, using the algorithms
  of Jean Meeus (*Astronomical Algorithms*, 2nd ed., chapters 27 and 49). Checked against
  the US Naval Observatory for 2024–2040: within ~1 minute.
- [`js/calendar.js`](js/calendar.js): the rules above, and where we are in the year.
- [`js/celebrations.js`](js/celebrations.js): names and descriptions. **Edit this file to
  change the text of a celebration**, or to add a heritage celebration (a fixed `date`).
- [`js/app.js`](js/app.js), [`css/style.css`](css/style.css): the page. The theme follows
  the period: a night sky during the Dark Nights, parchment during the Bright Days.

Links to a celebration (e.g. `…/Calendar/#Nightfest`) open its next occurrence.

## Working on the page

Serve the folder locally, for example with Python:

```sh
python -m http.server 8000
```

then open <http://localhost:8000>. Add `?date=2027-06-21` to the address to see the page
as it will look on another day.

## Discord reminders

The lab's Discord gets a message two weeks before each celebration ("Time to plan
something!") and on the day itself. [`discord/notify.js`](discord/notify.js) works out the
reminders from the same code as the page, and a GitHub Actions workflow
([`.github/workflows/discord.yml`](.github/workflows/discord.yml)) runs it every morning and
posts through a Discord webhook. To change the messages or when they are sent, edit
`REMINDERS` at the top of the script.

Setting it up:

1. In Discord: *Server Settings → Integrations → Webhooks → New Webhook*. Pick the channel,
   give it a name and a picture ([`discord/avatar.png`](discord/avatar.png): the lab's
   logo in the calendar's wheel), and *Copy Webhook URL*. Keep that URL private: anyone
   who has it can post in the channel.
2. On GitHub: *Settings → Secrets and variables → Actions → New repository secret*, named
   `DISCORD_WEBHOOK_URL`, with the URL as its value.
3. To test: *Actions → Discord reminders → Run workflow*, with a date such as `2026-12-07`
   (two weeks before Nightfest). The log shows what would be sent; untick *dry run* to send
   it for real.

Locally, with [Node.js](https://nodejs.org) (or [Bun](https://bun.sh)):

```sh
node discord/notify.js --date 2026-12-07 --dry-run
```

GitHub pauses scheduled workflows in public repositories after 60 days without activity.
The workflow re-enables itself to prevent this; if it is ever paused anyway, GitHub sends an
email, and the *Actions* tab has a button to turn it back on.

## Publishing

The page is served by GitHub Pages: *Settings → Pages → Build and deployment → Deploy from a
branch → `main`, `/ (root)`*. Pushing to `main` updates the site.
