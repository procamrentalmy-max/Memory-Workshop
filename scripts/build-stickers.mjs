// Builds the sticker library for the photo strip designer (public/stickers/), from openly licensed sets:
//   • Microsoft Fluent Emoji, flat style (MIT)            → "fe.<group>" chunks
//   • Google Noto Emoji (Apache 2.0)                      → "noto.<group>" chunks
//   • Phosphor Icons, a picked set of doodles (MIT)       → "ph.doodles" (recolourable)
//   • flag-icons by Lipis, country flags (MIT)            → "flags.world"
// Skin-tone variants are left out (the default tone is kept). Groups follow Unicode's emoji groups.
//
// Run once after changing it (the output is committed, so the site doesn't need these packages):
//   npm i --no-save @iconify-json/fluent-emoji-flat @iconify-json/noto @iconify-json/ph @iconify-json/flag unicode-emoji-json
//   node scripts/build-stickers.mjs
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";

const require = createRequire(join(process.cwd(), "package.json"));
const OUT = join(process.cwd(), "public", "stickers");

const GROUPS = [
  ["Smileys & Emotion", "smileys", "Faces"],
  ["People & Body", "people", "People"],
  ["Animals & Nature", "animals", "Animals & nature"],
  ["Food & Drink", "food", "Food & drink"],
  ["Activities", "activities", "Celebrate & play"],
  ["Travel & Places", "travel", "Travel & places"],
  ["Objects", "objects", "Objects"],
  ["Symbols", "symbols", "Hearts & symbols"],
  ["Flags", "symbols", "Hearts & symbols"], // the few emoji flags (rainbow, pirate…); country flags are their own set
];
const groupId = Object.fromEntries(GROUPS.map(([g, id]) => [g, id]));
const GROUP_IDS = [...new Set(GROUPS.map(([, id]) => id))];

// Photo-strip favourites, shown first.
const POPULAR = (
  "red-heart pink-heart sparkling-heart heart-with-ribbon two-hearts revolving-hearts growing-heart beating-heart heart-with-arrow " +
  "white-heart purple-heart blue-heart yellow-heart orange-heart green-heart black-heart brown-heart light-blue-heart heart-exclamation " +
  "sparkles star glowing-star dizzy shooting-star ribbon wrapped-gift balloon party-popper confetti-ball birthday-cake " +
  "smiling-face-with-hearts smiling-face-with-heart-eyes face-blowing-a-kiss star-struck partying-face beaming-face-with-smiling-eyes " +
  "face-with-tongue winking-face-with-tongue smiling-face-with-sunglasses grinning-squinting-face loudly-crying-face pleading-face " +
  "cherry-blossom tulip rose sunflower hibiscus bouquet blossom four-leaf-clover butterfly cherries strawberry peach " +
  "rainbow cloud sun-with-face crescent-moon camera camera-with-flash film-frames movie-camera microphone musical-notes crown gem-stone " +
  "kiss-mark lipstick high-heeled-shoe teddy-bear cat-face dog-face rabbit-face bear panda hamster bubble-tea shortcake ice-cream " +
  "hundred-points love-letter cupid fire collision thought-balloon speech-balloon victory-hand heart-hands folded-hands flexed-biceps"
).split(" ");

const PH_DOODLES = (
  "heart heart-straight heart-half heart-break star star-four sparkle shooting-star crown crown-simple flower flower-lotus flower-tulip " +
  "butterfly cat dog rabbit bird fish paw-print sun moon moon-stars cloud rainbow rainbow-cloud lightning fire drop snowflake umbrella leaf " +
  "plant tree cactus clover music-note music-notes headphones microphone-stage guitar piano-keys camera aperture film-strip film-slate image " +
  "sticker smiley smiley-wink smiley-sticker smiley-melting smiley-blank smiley-x-eyes balloon gift cake confetti champagne wine coffee " +
  "ice-cream pizza hamburger cookie cherries orange-slice avocado popcorn ghost skull alien planet rocket airplane-tilt car-profile bicycle " +
  "map-pin globe-hemisphere-east house castle-turret tent ticket game-controller dice-five puzzle-piece palette paint-brush pencil-simple " +
  "scissors push-pin paperclip envelope-simple chat-circle chat-teardrop chat-centered-dots thumbs-up hand-heart hand-peace hands-clapping " +
  "eye eyes sunglasses baby t-shirt high-heel sneaker dress diamond diamonds-four spade club seal seal-check medal trophy flag-banner " +
  "lightbulb magic-wand key lock-key bell alarm hourglass calendar-heart calendar-star clock infinity peace yin-yang asterisk " +
  "fingerprint waves wave-sine circle-wavy shapes triangle hexagon"
).split(" ");

const TONE = /-(light|medium-light|medium|medium-dark|dark)(-skin-tone)?(-|$)|-tone\d|skin-tone/;
const emojiData = require("unicode-emoji-json/data-by-emoji.json");
const order = new Map(); // emoji slug -> [group id, position]
Object.values(emojiData).forEach((d, i) => order.set(d.slug.replace(/_/g, "-"), [groupId[d.group] ?? "symbols", i]));

/** Group for names Unicode's list doesn't know (other spellings in the icon sets). */
function guessGroup(name) {
  if (/^(person|man|woman|men|women|people|family|bald|curly|red-haired|white-haired|blond|breast|baby)/.test(name)) return "people";
  if (/face|smil|grin|kiss|tear|sweat/.test(name)) return "smileys";
  if (/oclock|clock|helmet|shoe|room/.test(name)) return name.includes("clock") ? "travel" : "objects";
  if (/bird|phoenix|blackbird/.test(name)) return "animals";
  if (/pinata|piata|wrestling|dance/.test(name)) return "activities";
  return "symbols";
}

const sizeOf = (set, icon) => [icon.width ?? set.width ?? 16, icon.height ?? set.height ?? 16];

function emojiChunks(pkg, prefix) {
  const set = require(`${pkg}/icons.json`);
  const [W, H] = [set.width ?? 16, set.height ?? 16];
  const groups = new Map(GROUP_IDS.map((id) => [id, []]));
  for (const [name, icon] of Object.entries(set.icons)) {
    if (TONE.test(name)) continue;
    const known = order.get(name);
    groups.get(known ? known[0] : guessGroup(name)).push({ name, icon, pos: known ? known[1] : 1e6 });
  }
  const chunks = {};
  for (const [id, list] of groups) {
    list.sort((a, b) => a.pos - b.pos || a.name.localeCompare(b.name));
    chunks[`${prefix}.${id}`] = list;
  }
  const byName = new Map(Object.values(chunks).flat().map((x) => [x.name, x]));
  chunks[`${prefix}.popular`] = POPULAR.flatMap((n) => (byName.has(n) ? [byName.get(n)] : []));
  return { chunks, W, H, set };
}

function writeChunk(id, list, W, H, set) {
  const items = {};
  const sizes = {};
  for (const { name, icon } of list) {
    items[name] = icon.body;
    const [w, h] = sizeOf(set, icon);
    if (w !== W || h !== H) sizes[name] = [w, h];
  }
  const json = JSON.stringify({ w: W, h: H, items, ...(Object.keys(sizes).length ? { sizes } : {}) });
  writeFileSync(join(OUT, `${id}.json`), json);
  return { id, count: list.length, bytes: json.length, names: list.map((x) => x.name) };
}

rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });

const index = { sets: [], names: {} };
const label = Object.fromEntries([["popular", "Popular"], ...GROUPS.map(([, id, l]) => [id, l])]);
for (const [pkg, prefix, setLabel, licence] of [
  ["@iconify-json/fluent-emoji-flat", "fe", "Fluent emoji", "MIT · © Microsoft Corporation"],
  ["@iconify-json/noto", "noto", "Noto emoji", "Apache 2.0 · © Google"],
]) {
  const { chunks, W, H, set } = emojiChunks(pkg, prefix);
  const groups = [];
  for (const gid of ["popular", ...GROUP_IDS]) {
    const r = writeChunk(`${prefix}.${gid}`, chunks[`${prefix}.${gid}`], W, H, set);
    if (!r.count) continue;
    groups.push({ id: r.id, label: label[gid], count: r.count });
    if (gid !== "popular") index.names[r.id] = r.names;
  }
  index.sets.push({ id: prefix, label: setLabel, licence, groups });
}

const ph = require("@iconify-json/ph/icons.json");
const phList = [];
for (const n of PH_DOODLES) {
  for (const style of ["", "-fill", "-duotone"]) if (ph.icons[n + style]) phList.push({ name: n + style, icon: ph.icons[n + style] });
}
const phr = writeChunk("ph.doodles", phList, ph.width ?? 256, ph.height ?? 256, ph);
index.names[phr.id] = phr.names;
index.sets.push({ id: "ph", label: "Doodle icons", licence: "MIT · © Phosphor Icons", recolour: true, groups: [{ id: phr.id, label: "Doodle icons", count: phr.count }] });

// Country flags, named in English (Malaysia and its neighbours first).
const flagSet = require("@iconify-json/flag/icons.json");
const regionName = new Intl.DisplayNames(["en"], { type: "region" });
const SPECIAL = {
  arab: "Arab League", asean: "ASEAN", cefta: "CEFTA", eac: "East African Community", "es-ct": "Catalonia", "es-ga": "Galicia",
  "es-pv": "Basque Country", "gb-eng": "England", "gb-nir": "Northern Ireland", "gb-sct": "Scotland", "gb-wls": "Wales",
  pc: "Pacific Community", "sh-ac": "Ascension Island", "sh-hl": "Saint Helena", "sh-ta": "Tristan da Cunha", un: "United Nations", eu: "European Union",
};
const FIRST = ["my", "sg", "id", "bn", "th", "ph", "vn", "kh", "la", "mm", "cn", "hk", "mo", "tw", "jp", "kr", "in", "au", "nz", "gb", "us"];
const flags = Object.keys(flagSet.icons)
  .filter((n) => n.endsWith("-4x3") && n !== "xx-4x3")
  .map((n) => {
    const code = n.slice(0, -4);
    let title = SPECIAL[code];
    if (!title) try { title = regionName.of(code.toUpperCase()); } catch { title = code; }
    const slug = title.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    return { name: slug, icon: flagSet.icons[n], code };
  })
  .sort((a, b) => {
    const ia = FIRST.indexOf(a.code), ib = FIRST.indexOf(b.code);
    return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib) || a.name.localeCompare(b.name);
  })
  .filter((f, i, all) => all.findIndex((g) => g.name === f.name) === i);
const fr = writeChunk("flags.world", flags, flagSet.width ?? 512, flagSet.height ?? 512, flagSet);
index.names[fr.id] = fr.names;
index.sets.push({ id: "flags", label: "Flags", licence: "MIT · © Panayiotis Lipiridis (flag-icons)", groups: [{ id: fr.id, label: "Country flags", count: fr.count }] });

writeFileSync(join(OUT, "index.json"), JSON.stringify(index));
writeFileSync(
  join(OUT, "LICENSES.txt"),
  [
    "Stickers in this folder come from openly licensed sets:",
    "",
    "Fluent Emoji (flat) — https://github.com/microsoft/fluentui-emoji",
    "MIT License. Copyright (c) Microsoft Corporation.",
    "",
    "Noto Emoji — https://github.com/googlefonts/noto-emoji",
    "Apache License 2.0 (https://www.apache.org/licenses/LICENSE-2.0). Copyright Google Inc.",
    "Flag images are in the public domain or otherwise exempt from copyright.",
    "",
    "Phosphor Icons — https://github.com/phosphor-icons/core",
    "MIT License. Copyright (c) 2023 Phosphor Icons.",
    "",
    "flag-icons — https://github.com/lipis/flag-icons",
    "MIT License. Copyright (c) 2013 Panayiotis Lipiridis.",
    "",
    "MIT License text:",
    "Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files",
    '(the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge,',
    "publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so,",
    "subject to the following conditions: The above copyright notice and this permission notice shall be included in all copies or",
    "substantial portions of the Software.",
    'THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF',
    "MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE",
    "FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION",
    "WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.",
    "",
  ].join("\n"),
);
const total = index.sets.reduce((n, s) => n + s.groups.filter((g) => !g.id.endsWith(".popular")).reduce((m, g) => m + g.count, 0), 0);
console.log(`${total} stickers in ${index.sets.reduce((n, s) => n + s.groups.length, 0)} chunks`);
