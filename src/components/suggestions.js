// Suggestions pendant la saisie dans l'assistant : on filtre TOUTE la carte avec ce qui est tape.
// Tout se passe dans le navigateur (aucun appel reseau) : la carte vient de App.jsx, les autres facons
// d'ecrire un plat viennent de la meme base de connaissances que le service (assistant/connaissances.json).
//
// On ne regarde que le DERNIER morceau de la phrase (apres une virgule, « et », « 和 »…) : « 2 bo bun boeuf, 1 co »
// propose des plats pour « co », avec la quantite 1. Un chiffre en tete du morceau est la quantite.
import conn from "../../assistant/connaissances.json";

const CJK = /([\u4e00-\u9fff])/g;
// Meme normalisation que assistant/rapprocher.py : minuscules, sans accents, un mot par sinogramme, pluriel en -s retire.
export const mots = (texte) => {
  let t = String(texte || "").toLowerCase().replace(/œ/g, "oe");
  t = t.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  t = t.replace(CJK, " $1 ").replace(/[^a-z0-9\u4e00-\u9fff]+/g, " ").trim();
  return t ? t.split(/\s+/).map(m => (m.length > 3 && m.endsWith("s") && /^[a-z]+$/.test(m) ? m.slice(0, -1) : m)) : [];
};

const QUANTITES = Object.fromEntries(Object.entries(conn.quantites).map(([k, v]) => [mots(k)[0], v]));
const MESURES = new Set(["个", "份", "杯", "瓶", "罐", "碗", "x", "fois", "foi"]);
const COUPE = /[,;，、。.]|\s+et\s+|\s+puis\s+|和|还有|再来/g;

const index = new WeakMap();
const indexer = (plats) => {
  if (!index.has(plats)) {
    index.set(plats, plats.map(p => {
      const ecritures = [p.name, p.zh, ...(conn.plats[p.id] || [])].map(mots).filter(m => m.length);
      for (const e of conn.plats_avec_option) if (e.id === p.id) for (const m of e.mots) ecritures.push(mots(m));
      return { plat: p, ecritures };
    }));
  }
  return index.get(plats);
};

// Un mot tape « va » avec un mot du plat s'il en est le debut (un sinogramme : s'il est identique).
const va = (tape, mot) => (tape.length === 1 && /[\u4e00-\u9fff]/.test(tape) ? tape === mot : mot.startsWith(tape));

/** -> { qte, avant, liste: [plat] } ; liste vide si rien a proposer. `avant` = la phrase sans le dernier morceau. */
export function suggerer(texte, plats, max = 6) {
  const brut = String(texte || "");
  let coupe = 0, m;
  COUPE.lastIndex = 0;
  while ((m = COUPE.exec(brut))) coupe = m.index + m[0].length;
  const avant = brut.slice(0, coupe);
  let tapes = mots(brut.slice(coupe));
  let qte = 1;
  if (tapes.length && (/^\d+$/.test(tapes[0]) || tapes[0] in QUANTITES)) {
    qte = /^\d+$/.test(tapes[0]) ? parseInt(tapes[0], 10) : QUANTITES[tapes[0]];
    tapes = tapes.slice(1);
    while (tapes.length && MESURES.has(tapes[0])) tapes = tapes.slice(1);
  }
  if (!tapes.length || tapes.join("").length < 2 && !/[\u4e00-\u9fff]/.test(tapes.join(""))) return { qte, avant, liste: [] };
  if (!(qte >= 1 && qte <= 20)) qte = 1;
  const notes = [];
  indexer(plats).forEach(({ plat, ecritures }, rang) => {
    let meilleure = 0;
    ecritures.forEach((e, i) => {
      if (!tapes.every(t => e.some(x => va(t, x)))) return;
      // Le nom affiche (francais ou chinois, les deux premieres ecritures) passe avant les autres facons d'ecrire :
      // « bo » doit proposer « Bò Bún » avant « Loc Lac », qui ne colle que par « boeuf loc lac ».
      // Dans chaque groupe : 3 = ce qui est tape est le debut, dans l'ordre ; 2 = le premier mot colle ; 1 = les mots y sont.
      const debut = tapes.every((t, k) => e[k] !== undefined && va(t, e[k]));
      meilleure = Math.max(meilleure, (i < 2 ? 3 : 0) + (debut ? 3 : va(tapes[0], e[0]) ? 2 : 1));
    });
    if (meilleure) notes.push([meilleure, rang, plat]);
  });
  notes.sort((a, b) => b[0] - a[0] || a[1] - b[1]);
  return { qte, avant, liste: notes.slice(0, max).map(n => n[2]) };
}
