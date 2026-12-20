import opentype from 'opentype.js';
import fs from 'fs';
const buf = fs.readFileSync('node_modules/@fontsource/bricolage-grotesque/files/bricolage-grotesque-latin-800-normal.woff');
const font = opentype.parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
const upm = font.unitsPerEm, k = 1000 / upm;
const r = (n) => Math.round(n * k);
const glyphs = {};
for (const ch of 'PALECX ') {
  const g = font.charToGlyph(ch);
  let o = '';
  for (const c of g.path.commands) {
    if (c.type === 'M') o += `m ${r(c.x)} ${r(c.y)} `;
    else if (c.type === 'L') o += `l ${r(c.x)} ${r(c.y)} `;
    else if (c.type === 'Q') o += `q ${r(c.x)} ${r(c.y)} ${r(c.x1)} ${r(c.y1)} `;
    else if (c.type === 'C') o += `b ${r(c.x)} ${r(c.y)} ${r(c.x1)} ${r(c.y1)} ${r(c.x2)} ${r(c.y2)} `;
  }
  glyphs[ch] = { ha: r(g.advanceWidth), x_min: 0, x_max: r(g.advanceWidth), o: o.trim() };
}
// kerning between pairs
const kern = {};
const s = 'PALECX';
for (let i = 0; i < s.length - 1; i++) kern[s[i] + s[i+1]] = r(font.getKerningValue(font.charToGlyph(s[i]), font.charToGlyph(s[i+1])));
const out = { glyphs, familyName: 'Bricolage Grotesque', ascender: r(font.ascender), descender: r(font.descender),
  underlinePosition: -100, underlineThickness: 50, boundingBox: { yMin: -250, xMin: 0, yMax: 1000, xMax: 1000 }, resolution: 1000, kern };
fs.writeFileSync('title-font.json', JSON.stringify(out));
console.log(Object.keys(glyphs), kern, out.ascender, glyphs.P.o.slice(0,120));
