// Menu pictures: small original SVG drawings, so the menu works offline and needs no image files.
// art(item) picks a drawing from the item's name; unknown items get a plate with their first letter.
const circle = (x, y, r, fill, extra = "") => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" ${extra}/>`;
const oval = (x, y, rx, ry, fill, extra = "") => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}" ${extra}/>`;
const shape = (d, fill, extra = "") => `<path d="${d}" fill="${fill}" ${extra}/>`;
const line = (d, color, width = 2) => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round"/>`;
const rect = (x, y, w, h, fill, r = 0) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}"/>`;
const dots = (points, r, fill) => points.map(([x, y]) => circle(x, y, r, fill)).join("");

const plate = () => oval(60, 66, 50, 17, "#00000014") + oval(60, 63, 50, 17, "#fff") + oval(60, 62, 40, 12, "#eef2f6");
const dip = (x, y, color) => oval(x, y + 3, 12, 8, "#c9d3de") + oval(x, y, 12, 6, "#fff") + oval(x, y, 9, 4, color);
const steam = (x, y) => line(`M${x} ${y}q-5-6 0-11t0-10M${x + 13} ${y}q-5-6 0-11t0-10`, "#b8a99a", 2.5);

const dosa = () => plate() + shape("M14 62Q40 18 96 34Q108 40 100 52Q70 70 14 62Z", "#e3a03c") + shape("M22 59Q46 30 92 37Q70 55 22 59Z", "#f2bd5c") + line("M40 52Q60 40 84 40M34 56Q58 50 80 48", "#b9741f") + dip(92, 66, "#7cab3a") + dip(70, 73, "#d4572a");
const uttapam = (base) => () => plate() + oval(60, 58, 36, 15, "#b9741f") + oval(60, 55, 36, 15, base) + dots([[42, 52], [58, 47], [74, 52], [50, 61], [68, 60]], 3.5, "#d6455d") + dots([[50, 53], [66, 54], [80, 58], [40, 59], [60, 64]], 2.5, "#4e8a2c");
const idliOne = (x, y) => oval(x, y + 4, 17, 8, "#d9d2c2") + shape(`M${x - 17} ${y + 3}Q${x} ${y - 18} ${x + 17} ${y + 3}Q${x} ${y + 12} ${x - 17} ${y + 3}Z`, "#fffdf6", 'stroke="#e4dccb"');
const vadaOne = (x, y) => oval(x, y + 3, 17, 10, "#8f5314") + oval(x, y, 17, 10, "#cf862a") + oval(x, y - 1, 5, 3, "#7a4510") + dots([[x - 9, y - 2], [x + 8, y + 2], [x + 3, y - 6]], 1.3, "#f1b960");
const idli = () => plate() + idliOne(42, 55) + idliOne(72, 52) + idliOne(55, 64) + dip(96, 66, "#e08a2e");
const vada = () => plate() + vadaOne(42, 55) + vadaOne(70, 61) + dip(95, 50, "#7cab3a");
const combo = () => plate() + idliOne(40, 53) + idliOne(48, 66) + vadaOne(76, 56) + dip(99, 68, "#e08a2e");
const bonda = () => plate() + [[40, 58], [62, 52], [76, 64], [53, 67]].map(([x, y]) => circle(x, y, 12, "#c27a22") + circle(x - 3, y - 4, 4, "#e6a549")).join("") + dip(98, 55, "#7cab3a");
const burger = () => plate() + shape("M28 40Q30 14 60 14T92 40Z", "#e29a3b") + dots([[48, 24], [62, 21], [74, 29], [56, 31], [40, 33]], 1.6, "#fff1cf") + shape("M26 42q8 8 16 0t17 0 17 0 18 0v5H26Z", "#6fae35") + rect(28, 46, 64, 10, "#7a4424", 5) + shape("M34 54H86L70 62Z", "#ffc928") + rect(29, 57, 62, 11, "#d98d32", 5);
const samosaOne = (x, y) => shape(`M${x} ${y - 30}L${x + 28} ${y + 6}Q${x} ${y + 16} ${x - 26} ${y + 4}Z`, "#d68a28") + shape(`M${x} ${y - 30}L${x + 4} ${y + 11}Q${x - 14} ${y + 11} ${x - 26} ${y + 4}Z`, "#eaa944") + line(`M${x - 22} ${y + 5}Q${x} ${y + 15} ${x + 24} ${y + 7}`, "#a8651a", 2.5);
const samosa = () => plate() + samosaOne(42, 56) + samosaOne(72, 60) + dip(100, 68, "#7a2e1c");
const noodles = () => oval(60, 74, 36, 7, "#00000014") + shape("M18 44H102Q96 76 60 76T18 44Z", "#d6455d") + oval(60, 44, 42, 12, "#fbd96a") + line("M28 44q8-9 16 0t16 0 16 0 16 0M34 49q8-8 16 0t16 0 16 0M40 39q8-8 16 0t16 0", "#e7a91e", 2.5) + dots([[42, 42], [70, 47], [84, 43]], 3, "#4e8a2c") + dots([[54, 48], [66, 38]], 3, "#e2542c") + line("M76 40L108 10M84 42L114 18", "#8a5a2b", 3);
const roll = () => plate() + `<g transform="rotate(-22 60 48)">` + rect(24, 34, 72, 28, "#e8b565", 14) + rect(24, 34, 40, 28, "#f7f1e4", 8) + line("M34 36V60M46 36V60", "#d6455d", 3) + oval(94, 48, 10, 14, "#f6d9a4") + dots([[92, 42], [97, 50]], 4, "#fffaf0") + dots([[92, 53]], 4, "#4e8a2c") + dots([[96, 44]], 3, "#e2542c") + "</g>";
const glass = (drink, topping) => () => oval(60, 80, 24, 5, "#00000014") + line("M68 30L82 6", "#d6455d", 4) + shape("M38 18H82L76 78Q60 84 44 78Z", "#ffffffd9", 'stroke="#b7c4d3" stroke-width="2"') + shape("M41 32H79L74 75Q60 80 46 75Z", drink) + (topping ? oval(60, 32, 19, 6, topping) : "") + rect(48, 40, 11, 11, "#ffffff66", 3) + rect(62, 53, 10, 10, "#ffffff55", 3);
const cup = (drink, body) => () => oval(58, 74, 40, 9, "#00000014") + oval(58, 71, 40, 8, "#fff") + line("M80 40q20 0 14 14t-18 10", body, 6) + shape("M30 34H82Q82 70 56 70T30 34Z", body) + oval(56, 34, 26, 8, "#fff") + oval(56, 34, 22, 6, drink) + steam(48, 24);
const bowl = (food, bits) => () => oval(60, 76, 36, 6, "#00000014") + shape("M20 48H100Q94 78 60 78T20 48Z", "#2f6f9f") + oval(60, 48, 40, 11, "#fff") + shape("M26 48Q34 22 60 26T94 48Q60 62 26 48Z", food) + dots([[44, 42], [58, 34], [72, 40], [64, 48], [80, 46]], 2.8, bits);
const poori = () => plate() + [[38, 55], [66, 50]].map(([x, y]) => oval(x, y + 3, 22, 14, "#b9741f") + oval(x, y, 22, 14, "#e7a63e") + oval(x - 6, y - 5, 8, 4, "#f5c870")).join("") + dip(88, 68, "#e8b422");
const thali = () => oval(60, 54, 52, 32, "#aab6c4") + oval(60, 51, 52, 32, "#dbe3ec") + oval(52, 60, 22, 13, "#fffdf6") + dip(30, 40, "#e08a2e") + dip(58, 32, "#7cab3a") + dip(86, 40, "#d4572a") + dip(90, 60, "#fff3d6");
const sack = (body, grain) => () => oval(58, 82, 34, 5, "#00000014") + shape("M38 18H78L72 30Q96 44 90 70Q88 82 74 82H42Q28 82 26 70Q20 44 44 30Z", body) + line("M44 30H72", "#8a5a2b", 4) + oval(58, 57, 18, 15, "#ffffffe6") + dots([[51, 54], [59, 50], [66, 55], [55, 62], [64, 63]], 3.2, grain) + dots([[92, 76], [99, 80], [105, 74]], 3, grain);
const packet = (body, band, mark) => () => oval(60, 82, 28, 5, "#00000014") + shape("M34 14l6 4 7-4 7 4 6-4 7 4 6-4 7 4 6-4-3 66q-23 6-46 0Z", body) + rect(37, 38, 46, 22, band, 4) + circle(60, 49, 8, mark);
const bottle = () => oval(60, 83, 24, 5, "#00000014") + rect(52, 6, 16, 10, "#d6455d", 3) + shape("M52 16H68V24Q82 30 82 44V76Q82 82 74 82H46Q38 82 38 76V44Q38 30 52 24Z", "#f6c026") + rect(38, 46, 44, 22, "#fff", 2) + circle(60, 57, 7, "#f29f05") + line("M46 34V42", "#ffffffaa", 4);
const biscuits = () => plate() + [[38, 56], [66, 62], [60, 40], [86, 50]].map(([x, y]) => circle(x, y + 2, 15, "#a8691f") + circle(x, y, 15, "#dda24a") + dots([[x - 5, y - 4], [x + 5, y - 3], [x, y + 5], [x, y - 1]], 1.7, "#8a5214")).join("");
const soap = () => oval(60, 74, 36, 6, "#00000014") + rect(24, 44, 72, 28, "#3bb4a0", 14) + rect(24, 40, 72, 26, "#6fd3c1", 13) + oval(60, 53, 22, 8, "#a4e6da") + [[88, 26, 9], [72, 18, 6], [100, 42, 5], [34, 26, 7]].map(([x, y, r]) => circle(x, y, r, "#d8f3fb", 'stroke="#7cc6e0"')).join("");
const eggs = () => oval(60, 76, 46, 8, "#00000014") + [[36, 48, "#f3d3ad"], [84, 48, "#fff3e0"], [60, 54, "#e9bd8d"]].map(([x, y, c]) => shape(`M${x} ${y - 26}C${x + 22} ${y - 26} ${x + 24} ${y + 20} ${x} ${y + 20}S${x - 22} ${y - 26} ${x} ${y - 26}Z`, c) + oval(x - 6, y - 12, 4, 7, "#ffffff88")).join("") + rect(16, 62, 88, 16, "#b8946a", 8);
const onion = () => oval(62, 78, 38, 6, "#00000014") + [[44, 54], [78, 58]].map(([x, y]) => shape(`M${x} ${y - 30}Q${x + 4} ${y - 20} ${x + 20} ${y - 8}Q${x + 30} ${y + 22} ${x} ${y + 22}T${x - 20} ${y - 8}Q${x - 4} ${y - 20} ${x} ${y - 30}Z`, "#a8437a") + line(`M${x} ${y - 22}Q${x - 16} ${y} ${x - 4} ${y + 18}M${x} ${y - 22}Q${x + 16} ${y} ${x + 6} ${y + 18}`, "#d684ae")).join("");
const tomato = () => oval(62, 78, 38, 6, "#00000014") + [[44, 52, 23], [78, 58, 19]].map(([x, y, r]) => circle(x, y, r, "#e5432f") + circle(x - r / 3, y - r / 3, r / 4, "#ff8a75") + shape(`M${x} ${y - r - 6}l4 7 9 0-7 5 3 8-9-5-9 5 3-8-7-5 9 0Z`, "#4e8a2c")).join("");
const potato = () => oval(60, 78, 42, 6, "#00000014") + [[42, 56, -18], [76, 62, 14], [64, 40, 6]].map(([x, y, a]) => `<g transform="rotate(${a} ${x} ${y})">` + oval(x, y, 24, 17, "#c9995a") + dots([[x - 10, y - 4], [x + 8, y + 5], [x + 12, y - 6]], 1.6, "#8a6130") + "</g>").join("");
const generic = (name) => plate() + circle(60, 46, 28, "#012b72") + `<text x="60" y="57" text-anchor="middle" font-size="30" font-weight="700" fill="#fff">${esc(name.trim().charAt(0).toUpperCase() || "?")}</text>`;
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

// first match wins, so the specific names come before the general ones
const RULES = [
  [/idli.*vada/, combo, "#fdf0d5"], [/idli/, idli, "#e3f2e1"], [/vada\b/, vada, "#fdf0d5"], [/bonda/, bonda, "#fdf0d5"],
  [/pesarattu/, uttapam("#9cbc4a"), "#eaf4d6"], [/uttapam/, uttapam("#f1c36a"), "#fdecd6"], [/dosa/, dosa, "#fdecd6"],
  [/burger/, burger, "#ffe9d6"], [/samosa/, samosa, "#fff0cf"], [/chow ?mein|noodle|maggi packet/, noodles, "#ffe3e3"],
  [/maggi/, packet("#ffcc1f", "#d6322f", "#fff"), "#fff2c2"], [/roll|wrap/, roll, "#fbe6dc"],
  [/cold coffee/, glass("#a9744c", "#e8d3bd"), "#efe2d6"], [/badam/, glass("#f4cd62", "#fbe6a8"), "#fff3cf"], [/buttermilk|lassi/, glass("#f3f6ee", "#fff"), "#dff0e8"],
  [/juice|soda|drink|shake/, glass("#f79a2d"), "#ffe8cc"], [/tea powder|coffee powder/, packet("#a8322d", "#f4d28c", "#4e8a2c"), "#f8e0d8"],
  [/coffee/, cup("#7a4a2b", "#b8c4d2"), "#e9e1da"], [/\b(chai|tea)\b/, cup("#c88a4a", "#d6455d"), "#fbe3d3"],
  [/upma/, bowl("#f3dfa6", "#4e8a2c"), "#fdf3d8"], [/pongal/, bowl("#f1d277", "#7a5a2a"), "#fdf0cc"], [/lemon rice/, bowl("#ffd93b", "#a8691f"), "#fff6c7"], [/curd rice/, bowl("#fbfaf2", "#4e8a2c"), "#e4eef8"],
  [/meals|thali/, thali, "#e6edf5"], [/poori|puri/, poori, "#fdecd2"], [/biryani|fried rice|pulao/, bowl("#e79a35", "#4e8a2c"), "#fde7cc"],
  [/\brice\b/, sack("#d9b77c", "#f4ead2"), "#f6eddb"], [/atta|flour/, sack("#e0a55c", "#f1d7a4"), "#faead3"], [/sugar/, sack("#8fb8de", "#ffffff"), "#e3eefa"], [/dal\b|pulse/, sack("#c58a4e", "#f5b81f"), "#fbeccb"],
  [/oil|ghee/, bottle, "#fff3c4"], [/milk/, packet("#3d8bd4", "#fff", "#3d8bd4"), "#ddeefc"], [/salt/, packet("#e8edf3", "#3d8bd4", "#fff"), "#dde8f3"],
  [/biscuit|cookie/, biscuits, "#fbe9cf"], [/soap/, soap, "#dcf4ef"], [/egg/, eggs, "#fbeedc"], [/onion/, onion, "#f6e0ec"], [/tomato/, tomato, "#fde1dc"], [/potato|aloo/, potato, "#f3e8d6"],
];

export function art(item) {
  const name = String(item.name || ""), key = name.toLowerCase(), hit = RULES.find(([re]) => re.test(key));
  const [, draw, back] = hit || [null, () => generic(name), "#e8f1f8"];
  return `<svg class="art" viewBox="0 0 120 90" aria-hidden="true"><rect width="120" height="90" fill="${back}"/>${draw()}</svg>`;
}
