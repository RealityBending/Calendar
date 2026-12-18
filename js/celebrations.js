/*
 * The celebrations of the Reality Bending Lab.
 *
 * Edit the text here: names, descriptions and links. The dates of solar and
 * lunar celebrations are computed in js/calendar.js from the rules below;
 * heritage celebrations fall on a fixed date, given as [month, day].
 *
 * type: "solar"    (solstices, equinoxes and the days midway between them)
 *       "lunar"    (full moons)
 *       "heritage" (cultural traditions, on fixed calendar dates)
 */
var CELEBRATIONS = {
  Kingsday: {
    type: "heritage",
    date: [1, 6],
    alias: "Fête des Rois",
    rule: "6 January, Epiphany",
    description:
      'We share a <i>galette des rois</i>, a puff-pastry and frangipane cake hiding a <i>fève</i>: ' +
      'whoever finds it is crowned king or queen for the day. Marks the end of the Nightfest season, ' +
      'when the trees come down. (See <a href="https://en.wikipedia.org/wiki/King_cake">King cake</a> and ' +
      '<a href="https://en.wikipedia.org/wiki/Epiphany_(holiday)">Epiphany</a>.)'
  },
  Winenight: {
    type: "lunar",
    rule: "Full moon before Preparationday",
    description:
      'Wine drinking. (See <a href="https://en.wikipedia.org/wiki/Anthesteria">Anthesteria</a>.)'
  },
  Preparationday: {
    type: "solar",
    rule: "Midway between Nightfest and Risefest",
    description:
      'Ploughing and sowing. Team building and planning of the work roadmap for the year. ' +
      '(See <a href="https://en.wikipedia.org/wiki/Imbolc">Imbolc</a>.)'
  },
  Innocentnight: {
    type: "lunar",
    alias: "Festival of the Innocents",
    rule: "Full moon before Risefest",
    description:
      'Masked party. Anonymity and roles. Wolves and sheep. Winter retreat. ' +
      '(See <a href="https://en.wikipedia.org/wiki/Lupercalia">Lupercalia</a> and the ' +
      '<a href="https://en.wikipedia.org/wiki/Carnival_of_Venice">Carnival of Venice</a>.)'
  },
  Risefest: {
    type: "solar",
    rule: "Spring equinox",
    description:
      'Coming of the <b>Bright Days</b> and <b>Spring</b>. Drowning of the <i>Winter Woman</i> ' +
      '(see <a href="https://wpna.fm/polish-traditions-the-drowning-of-marzanna/">Marzanna</a>). ' +
      'Eating eggs and water pranks.'
  },
  Loversnight: {
    type: "lunar",
    rule: "Full moon closest to Flowerday",
    description:
      'Celebration of partners and loved ones. (See ' +
      '<a href="https://en.wikipedia.org/wiki/Walpurgis_Night">Walpurgis Night</a> and ' +
      '<a href="https://en.wikipedia.org/wiki/Beltane">Beltane</a>.)'
  },
  Flowerday: {
    type: "solar",
    rule: "Midway between Risefest and Sunfest",
    description:
      'Celebration of life, youth and growth. Flowers in bloom and celebrations around the tree. ' +
      '(See <a href="https://en.wikipedia.org/wiki/Floralia">Floralia</a> and ' +
      '<a href="https://en.wikipedia.org/wiki/May_Day">May Day</a>.)'
  },
  Sunfest: {
    type: "solar",
    rule: "Summer solstice",
    description:
      'Crackers and fireworks at sunset. Popcorn made in fires in the night. ' +
      '(See <a href="https://en.wikipedia.org/wiki/Kupala_Night">Kupala Night</a>.)'
  },
  Harvestday: {
    type: "solar",
    rule: "Midway between Sunfest and Fallfest",
    description:
      'We harvest the fruits of our work and relax. Work superiors treat to dinner. ' +
      'Rewards and vacations. Start of summer break. ' +
      '(See <a href="https://en.wikipedia.org/wiki/Lughnasadh">Lughnasadh</a>.)'
  },
  Fallfest: {
    type: "solar",
    rule: "Autumn equinox",
    description:
      'Coming of the <b>Dark Nights</b> and <b>Autumn</b>. Beginning of the school year. ' +
      'Fires are lit (no electricity). <a href="https://en.wikipedia.org/wiki/Do%C5%BCynki">Wreaths</a> ' +
      'symbolizing the successful readiness for the year to come. (See ' +
      '<a href="https://en.wikipedia.org/wiki/Oktoberfest">Oktoberfest</a> and ' +
      '<a href="https://en.wikipedia.org/wiki/Thanksgiving">Thanksgiving</a>.)'
  },
  Deadsnight: {
    type: "lunar",
    rule: "Full moon before Rootday",
    description:
      'We go on a walk and collect materials to create along the way the <i>Winter Woman</i> doll, ' +
      'that will stay in the lab until Risefest. Followed by a <i>spooky hackathon</i>. (See ' +
      '<a href="https://en.wikipedia.org/wiki/Samhain">Samhain</a> and ' +
      '<a href="https://en.wikipedia.org/wiki/Halloween">Halloween</a>.)'
  },
  Rootday: {
    type: "solar",
    rule: "Midway between Fallfest and Nightfest",
    description:
      'Nature is withering, and we prepare for the cold. Celebrate our roots and ancestors. ' +
      'Cultural and historical activities.'
  },
  Blacksun: {
    type: "lunar",
    rule: "Full moon before Nightfest",
    description:
      'When darkness is winning: chaos and mischief. Elect a "Lord of Misrule". Inverted hierarchy. ' +
      '(See <a href="https://en.wikipedia.org/wiki/Saturnalia">Saturnalia</a>.)'
  },
  Nightfest: {
    type: "solar",
    rule: "Winter solstice",
    description:
      'From that date until the 6th of January, people keep a tree inside of their houses. ' +
      'On the solstice, it is decorated with garlands, and people drink snake wine.'
  }
};
