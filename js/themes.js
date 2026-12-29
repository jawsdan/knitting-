// Color themes. The colors live in css/style.css; here are the names and the yarn balls that go with each.
// To rename a theme, change only the second word. [id, name, hue and strength for the colored yarn balls]
export const THEMES = [['beige', 'Beige', 34, 0.55], ['turquoise', 'Turquoise'], ['rose', 'Rose', 350, 1], ['sky', 'Sky', 208, 1], ['lavender', 'Lavender', 266, 0.9], ['night', 'Night', 32, 0.7]];
const root = document.documentElement;

// The drawings have turquoise and green yarn; turn those into the theme's own color and leave the browns.
function dye(svg, hue, strength) {
  return svg.replace(/#[0-9a-f]{6}\b/gi, (hex) => {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255), hi = Math.max(r, g, b), lo = Math.min(r, g, b), d = hi - lo, l = (hi + lo) / 2;
    if (d < 0.03 || r === hi) return hex; const s = d / (1 - Math.abs(2 * l - 1));
    return `hsl(${hue} ${Math.round(s * strength * 100)}% ${Math.round(l * 100)}%)`;
  });
}
export async function setTheme(id) {
  const t = THEMES.find((x) => x[0] === id) || THEMES[0]; root.dataset.theme = t[0];
  try { localStorage.setItem('knitnook.theme', t[0]); } catch { /* the saved data still has it */ }
  document.querySelector('meta[name="theme-color"]').content = getComputedStyle(root).getPropertyValue('--bg').trim();
  for (const [name, file] of [['--pile', 'img/yarn-pile.svg'], ['--balls', 'img/yarn-card.svg']]) {
    if (t[2] === undefined) { root.style.removeProperty(name); continue; }
    try { const svg = dye(await (await fetch(file)).text(), t[2], t[3]); if (root.dataset.theme === t[0]) root.style.setProperty(name, `url("data:image/svg+xml,${encodeURIComponent(svg)}")`); } catch { /* keep the drawing as it is */ }
  }
}
