// Genere assistant/carte.json a partir de src/App.jsx (lignes de donnees de la carte).
// Usage : node assistant/extraire_carte.cjs   (a relancer a chaque changement de carte)
const fs = require("fs"), path = require("path");
const src = fs.readFileSync(path.join(__dirname, "..", "src", "App.jsx"), "utf8").split("\n");
const debut = src.findIndex(l => l.startsWith("const SPICE_CHOICES"));
const fin = src.findIndex(l => l.startsWith("const orderTypeInfo"));
if (debut < 0 || fin < debut) throw new Error("bornes de la carte introuvables dans App.jsx");
const { MENU, MENU_OPTIONS } = new Function(src.slice(debut, fin).join("\n") + "\nreturn { MENU, MENU_OPTIONS };")();
const out = { plats: [], menus: {} };
for (const [rayon, liste] of Object.entries(MENU)) for (const p of liste) {
  const o = { id: p.id, fr: p.name, zh: p.descZh, rayon };
  if (p.options) o.options = p.options.map(x => ({ key: x.key, fr: x.fr, zh: x.zh, choix: (x.choices || []).map(c => ({ v: c.value, fr: c.fr, zh: c.zh })) }));
  out.plats.push(o);
}
for (const [k, m] of Object.entries(MENU_OPTIONS)) out.menus[k] = { etapes: m.steps.map(s => ({ key: s.key, fr: s.fr, zh: s.zh, choix: s.opts.map(o => ({ fr: o[0], zh: o[1] })) })) };
if (out.plats.some(p => (p.options || []).some(o => o.choix.some(c => !c.v)))) throw new Error("un choix sans valeur");
fs.writeFileSync(path.join(__dirname, "carte.json"), JSON.stringify(out, null, 1) + "\n");
console.log("plats", out.plats.length, "| menus", Object.keys(out.menus).join(","));
