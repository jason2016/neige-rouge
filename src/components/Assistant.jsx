import { tx } from "../i18n.js";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ASSISTANT_URL, ASSISTANT_VOIX } from "./assistantConfig";
import { suggerer } from "./suggestions";

// Assistant de commande (comptoir grand ecran). Absent tant que VITE_ASSISTANT_URL n'est pas defini :
// sans cette variable le composant n'est jamais rendu et aucune requete ne part.
// Il ne cree aucune commande : il remplit le panier, le personnel verifie puis confirme comme d'habitude.

const Reco = typeof window !== "undefined" ? (window.SpeechRecognition || window.webkitSpeechRecognition) : null;

const JOURNAL = import.meta.env.VITE_RECETTE === "1";
// Ecran tactile sans clavier physique : inutile d'y afficher la touche « Tab ».
const etroitTactile = typeof window !== "undefined" && !!window.matchMedia?.("(pointer: coarse)").matches;
// Enregistrement du son par le navigateur, transcrit par notre serveur (/dicte). Disponible sur iPhone, Android, ordinateur.
const ENREG = typeof window !== "undefined" && !!(navigator.mediaDevices?.getUserMedia && window.MediaRecorder);

const TX = {
  en: {
    saisie: "2 bo bun beef, 1 coke…",
    invite: "Say or type your order…", ajouter: "Add", ecoute: "Listening…", cherche: "Searching…",
    occupe: "Assistant busy. Try again in a moment, or tap the dishes.",
    quota: "Assistant unavailable for today. Tap the dishes.",
    panne: "Assistant unavailable. Tap the dishes.",
    vite: "Too many requests. Wait a minute.",
    micro: "Microphone refused or unavailable. Type your order.",
    silence: "I heard nothing. Tap 🎤 and speak, or type your order.",
    parlez: "Speak… then ■", transcrit: "Writing…", dictee: "Dictation unavailable for now. Type your order.",
    relire: "Check the text, then tap “Add”. 🎤 to continue the sentence.",
    rien: "No dish recognised.", ajoutes: (n) => `${n} added to the cart`,
    completer: (n) => `${n} to complete`, epuise: "Sold out", incompris: "Not recognised", verifier: "Check the cart before ordering.",
  },
  fr: {
    saisie: "2 bo bun boeuf, 1 coca…",
    invite: "Dictez ou tapez la commande…", ajouter: "Ajouter", ecoute: "J'écoute…", cherche: "Je cherche…",
    occupe: "Assistant occupé. Réessayez dans un instant, ou touchez les plats.",
    quota: "Assistant indisponible pour aujourd'hui. Touchez les plats.",
    panne: "Assistant indisponible. Touchez les plats.",
    vite: "Trop de demandes. Attendez une minute.",
    micro: "Micro refusé ou indisponible. Tapez la commande.",
    silence: "Je n'ai rien entendu. Touchez 🎤 et parlez, ou tapez la commande.",
    parlez: "Parlez… puis ■", transcrit: "J'écris…", dictee: "Dictée indisponible pour l'instant. Tapez la commande.",
    relire: "Vérifiez le texte, puis touchez « Ajouter ». 🎤 pour continuer la phrase.",
    rien: "Aucun plat reconnu.", ajoutes: (n) => `${n} ajouté${n > 1 ? "s" : ""} au panier`,
    completer: (n) => `${n} à compléter`, epuise: "Épuisé", incompris: "Non reconnu", verifier: "Vérifiez le panier avant de commander.",
  },
  zh: {
    saisie: "2 bo bun boeuf, 1 coca…",
    invite: "说出或输入要点的菜…", ajouter: "添加", ecoute: "正在听…", cherche: "正在识别…",
    occupe: "助手正忙，请稍后再试，或直接点菜。",
    quota: "助手今天不可用，请直接点菜。",
    panne: "助手不可用，请直接点菜。",
    vite: "请求太多，请等一分钟。",
    micro: "麦克风不可用，请输入文字。",
    silence: "没有听到声音。请按 🎤 再说一次，或直接输入。",
    parlez: "请说…说完按 ■", transcrit: "正在转写…", dictee: "语音暂时不可用，请直接输入。",
    relire: "请核对文字，然后按「添加」。按 🎤 可以接着说。",
    rien: "没有识别到菜品。", ajoutes: (n) => `已加入 ${n} 份`,
    completer: (n) => `${n} 项需要选择`, epuise: "售罄", incompris: "未识别", verifier: "下单前请核对购物车。",
  },
};

// etroit = telephone : invite courte, pour qu'elle ne soit pas coupee dans un champ de ~200 px.
export default function BarreAssistant({ lang, px, onLignes, etroit = false, focus = false, plats = null, epuise = null, onFermer = null, maxSug = 6 }) {
  const T = TX[lang] || TX.fr;
  const [texte, setTexte] = useState("");
  const [ecoute, setEcoute] = useState(false);
  const [attente, setAttente] = useState(false);
  const [bilan, setBilan] = useState(null);      // { ton: "ok" | "alerte", lignes: [string] }
  const [choix, setChoix] = useState(0);         // suggestion en surbrillance
  const champ = useRef(null);
  // Page de test seulement : ce que le moteur de reconnaissance du telephone a reellement emis, ecoute par ecoute.
  const [journal, setJournal] = useState([]);
  const numero = useRef(0);
  const enr = useRef(null);        // enregistrement en cours : { arreter }
  const [transcrit, setTranscrit] = useState(false);
  const reco = useRef(null);
  const finir = useRef(null);      // cloture de l'ecoute en cours (appelable par le garde-fou)
  const garde = useRef(null);
  useEffect(() => () => { enr.current?.abandonner?.(); clearTimeout(garde.current); try { reco.current?.abort(); } catch { /* deja arrete */ } }, []);

  const envoyer = async (phrase, force = false) => {
    const p = (phrase ?? texte).trim().slice(0, 400);
    if (!p || (attente && !force)) return;
    setAttente(true); setBilan(null);
    let d = null, http = 0;
    try {
      const ctl = new AbortController();
      const minuteur = setTimeout(() => ctl.abort(), 20000);
      const r = await fetch(`${ASSISTANT_URL}/commande`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ phrase: p }), signal: ctl.signal });
      clearTimeout(minuteur);
      http = r.status;
      d = await r.json();
    } catch { d = null; }
    setAttente(false);
    if (http === 429) return setBilan({ ton: "alerte", lignes: [T.vite] });
    if (!d || d.etat !== "ok" || !Array.isArray(d.lignes)) {
      const m = d?.etat === "occupe" ? T.occupe : d?.etat === "quota" ? T.quota : T.panne;
      return setBilan({ ton: "alerte", lignes: [m] });
    }
    const f = onLignes(d.lignes);
    const out = [];
    if (f.ajoutes) out.push(T.ajoutes(f.ajoutes));
    if (f.aCompleter) out.push(T.completer(f.aCompleter));
    if (f.epuises.length) out.push(`${T.epuise} : ${f.epuises.join(", ")}`);
    const inc = (d.incompris || []).filter(x => typeof x === "string" && x.trim());
    if (inc.length) out.push(`${T.incompris} : ${inc.join(" · ")}`);
    if (!f.ajoutes && !f.aCompleter) out.unshift(T.rien); else { out.push(T.verifier); setTexte(""); }
    setBilan({ ton: (f.ajoutes || f.aCompleter) && !inc.length && !f.epuises.length ? "ok" : "alerte", lignes: out });
  };

  // Ecoute continue : jusqu'a 3 s de silence, un appui sur ■, ou 30 s.
  // (JOURNAL : voir plus bas, page de test seulement.)
  // Le micro n'envoie rien tout seul : sur telephone la reconnaissance s'arretait au premier silence
  // (constate le 2026-12-28 : 7 caracteres envoyes, aucun plat). Le texte reste dans le champ, un nouvel
  // appui sur le micro continue la phrase, et c'est « Ajouter » qui envoie.
  // Toute fin d'ecoute laisse un message : jamais d'appui « sans reaction ».
  // Micro, voie normale : on enregistre, on arrete au silence (ou a l'appui sur ■, ou a 20 s), le serveur transcrit,
  // puis la phrase part comme si elle avait ete tapee. Le son n'est garde nulle part.
  const microServeur = async () => {
    if (ecoute) { enr.current?.arreter(); return; }
    if (enr.current) return;                      // autorisation du micro en cours de demande
    const no = ++numero.current;
    const note = (m) => { if (JOURNAL) setJournal(j => [...j.filter(x => x.no > no - 3 && x.no !== no), { no, t: ((j.find(x => x.no === no)?.t || "") + " " + m).trim() }]); };
    setBilan(null);
    enr.current = { arreter: () => {} };
    let flux;
    try { flux = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); }
    catch (e) { enr.current = null; note(`micro:${e?.name}`); return setBilan({ ton: "alerte", lignes: [`${T.micro} (${e?.name || "erreur"})`] }); }
    let rec;
    try { rec = new MediaRecorder(flux); }
    catch (e) { enr.current = null; flux.getTracks().forEach(t => t.stop()); note(`enreg:${e?.name}`); return setBilan({ ton: "alerte", lignes: [`${T.micro} (${e?.name || "erreur"})`] }); }
    const morceaux = [];
    const debut = Date.now();
    let fini = false, abandon = false, parole = false, mesure = false, dernierSon = debut, ctx = null, boucle = null;
    const arreter = () => { if (fini) return; fini = true; clearInterval(boucle); try { rec.stop(); } catch { /* deja arrete */ } };
    rec.ondataavailable = (e) => { if (e.data?.size) morceaux.push(e.data); };
    rec.onstop = async () => {
      flux.getTracks().forEach(t => t.stop());
      try { ctx?.close(); } catch { /* deja ferme */ }
      enr.current = null; setEcoute(false);
      if (abandon) return;
      const son = new Blob(morceaux, { type: (rec.mimeType || morceaux[0]?.type || "audio/mp4").split(";")[0] });
      note(`stop ${((Date.now() - debut) / 1000).toFixed(1)}s ${son.size}o ${son.type}${mesure ? (parole ? " parole" : " silence") : " sans-mesure"}`);
      if (!son.size || (mesure && !parole)) return setBilan({ ton: "alerte", lignes: [T.silence] });
      setAttente(true); setTranscrit(true);
      let d = null, http = 0; const t0 = Date.now();
      try {
        const ctl = new AbortController();
        const minuteur = setTimeout(() => ctl.abort(), 30000);
        const rep = await fetch(`${ASSISTANT_URL}/dicte${tx(lang, "", "?lang=zh")}`, { method: "POST", headers: { "Content-Type": son.type }, body: son, signal: ctl.signal });
        clearTimeout(minuteur);
        http = rep.status; d = await rep.json();
      } catch { d = null; }
      setTranscrit(false);
      note(`dicte http=${http} ${d?.etat || "-"} ${((Date.now() - t0) / 1000).toFixed(1)}s ${d?.texte ? d.texte.length + "car" : ""}`);
      if (http === 429) { setAttente(false); return setBilan({ ton: "alerte", lignes: [T.vite] }); }
      if (!d || d.etat !== "ok") { setAttente(false); return setBilan({ ton: "alerte", lignes: [d?.etat === "occupe" ? T.occupe : T.dictee] }); }
      if (!d.texte) { setAttente(false); return setBilan({ ton: "alerte", lignes: [T.silence] }); }
      setTexte(d.texte);
      await envoyer(d.texte, true);
    };
    // Arret au silence : 1,8 s sans voix apres avoir parle ; 6 s si personne ne parle ; 20 s au plus.
    // Si le niveau sonore n'est pas mesurable (contexte audio suspendu), on ne conclut jamais « silence » : ■ ou 12 s.
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      ctx = new AC(); ctx.resume?.().catch(() => {});
      const an = ctx.createAnalyser(); an.fftSize = 1024;
      ctx.createMediaStreamSource(flux).connect(an);
      const tampon = new Uint8Array(an.fftSize);
      boucle = setInterval(() => {
        const t = Date.now();
        if (ctx.state === "running") {
          an.getByteTimeDomainData(tampon);
          let somme = 0; for (const v of tampon) { const x = (v - 128) / 128; somme += x * x; }
          mesure = true;
          if (Math.sqrt(somme / tampon.length) > 0.03) { parole = true; dernierSon = t; }
          if ((parole && t - dernierSon > 1800) || (!parole && t - debut > 6000)) return arreter();
        } else if (t - debut > 12000) return arreter();
        if (t - debut > 20000) arreter();
      }, 100);
    } catch { ctx = null; boucle = setInterval(() => { if (Date.now() - debut > 12000) arreter(); }, 250); }
    enr.current = { arreter, abandonner: () => { abandon = true; arreter(); } };
    setTexte(""); setEcoute(true);
    try { rec.start(); note(`enreg ${rec.mimeType || "?"}`); } catch (e) { abandon = true; arreter(); flux.getTracks().forEach(t => t.stop()); enr.current = null; setEcoute(false); note(`start:${e?.name}`); setBilan({ ton: "alerte", lignes: [`${T.micro} (${e?.name || "erreur"})`] }); }
  };

  const micro = () => (ENREG ? microServeur() : microNavigateur());

  // Repli, pour un navigateur qui ne sait pas enregistrer : la reconnaissance vocale du navigateur.
  const microNavigateur = () => {
    if (ecoute) {
      try { reco.current?.stop(); } catch { /* deja arrete */ }
      setTimeout(() => finir.current?.(), 1200);      // si le navigateur n'emet pas « end »
      return;
    }
    // Seulement si l'ecoute precedente n'a jamais emis « end » : interrompre une ecoute deja terminee
    // peut, sur certains telephones, couper celle qu'on ouvre juste apres.
    const reste = !!reco.current;
    try { reco.current?.abort(); } catch { /* rien en cours */ }
    clearTimeout(garde.current);
    const no = ++numero.current;
    const note = (m) => { if (JOURNAL) setJournal(j => [...j.filter(x => x.no > no - 3 && x.no !== no), { no, t: ((j.find(x => x.no === no)?.t || "") + " " + m).trim() }]); };
    if (reste) note("abort-precedente");
    const base = texte.trim();
    let r;
    try {
      r = new Reco();
      r.lang = lang === "zh" ? "zh-CN" : "fr-FR";
      r.interimResults = true; r.continuous = true; r.maxAlternatives = 1;
    } catch (e) { return setBilan({ ton: "alerte", lignes: [`${T.micro} (${e?.name || "erreur"})`] }); }
    let dernier = "", clos = false, erreur = "", silence = null, nbResultats = 0;
    const arreter = () => { try { r.stop(); } catch { /* deja arrete */ } setTimeout(() => clore(), 1200); };
    const clore = () => {
      if (clos) return;
      clos = true; clearTimeout(garde.current); clearTimeout(silence); setEcoute(false);
      note(`clos(${nbResultats} res, ${dernier.length} car)`);
      if (finir.current === clore) finir.current = null;
      if (erreur) setBilan({ ton: "alerte", lignes: [erreur === "no-speech" ? T.silence : `${T.micro} (${erreur})`] });
      else if (dernier) setBilan({ ton: "info", lignes: [T.relire] });
      else setBilan({ ton: "alerte", lignes: [T.silence] });
    };
    r.onresult = (e) => {
      if (clos) return;
      nbResultats++;
      // Certains navigateurs redonnent a chaque resultat toute la phrase depuis le debut : on ne la garde qu'une fois.
      const morceaux = [];
      for (const x of Array.from(e.results)) {
        const t = (x[0]?.transcript || "").trim();
        if (!t) continue;
        const n = morceaux.length - 1;
        if (n >= 0 && t.toLowerCase().startsWith(morceaux[n].toLowerCase())) morceaux[n] = t; else morceaux.push(t);
      }
      dernier = morceaux.join(" ");
      clearTimeout(silence);
      silence = setTimeout(arreter, 3000);      // 3 s sans nouveau mot : on s'arrete
      setTexte((base ? base + " " : "") + dernier);
    };
    r.onerror = (e) => { note(`error:${e.error}`); if (e.error !== "aborted") erreur = e.error || "erreur"; };
    r.onend = () => { note("end"); if (reco.current === r) reco.current = null; clore(); };
    r.onstart = () => note("start");
    r.onaudiostart = () => note("audio");
    r.onspeechstart = () => note("parole");
    reco.current = r; finir.current = clore; setBilan(null); setEcoute(true);
    garde.current = setTimeout(arreter, 30000);
    try { r.start(); note("start()"); } catch (e) { erreur = e?.name || "erreur"; note(`exception:${erreur}`); clore(); }
  };

  const h = Math.max(52, px(52));
  // Suggestions pendant la saisie : toute la carte, filtree par le dernier morceau tape. Tab (ou un appui) complete le nom.
  const sug = plats && !attente && !ecoute && !transcrit ? suggerer(texte, plats, maxSug) : null;
  const propositions = sug ? sug.liste : [];
  const rang = Math.min(choix, Math.max(0, propositions.length - 1));
  const completer = (p) => {
    setTexte(`${sug.avant}${sug.avant && !/\s$/.test(sug.avant) ? " " : ""}${p.name}${sug.qte > 1 ? ` x${sug.qte}` : ""}, `);
    setChoix(0); setBilan(null);
    champ.current?.focus();
  };
  const touche = (e) => {
    if (propositions.length && (e.key === "Tab" || e.key === "ArrowDown" || e.key === "ArrowUp")) {
      e.preventDefault();
      if (e.key === "Tab") completer(propositions[rang]);
      else setChoix((rang + (e.key === "ArrowDown" ? 1 : propositions.length - 1)) % propositions.length);
      return;
    }
    if (e.key === "Enter") envoyer();
  };
  return (
    <div data-nr="assistant" style={{ padding: "12px 16px 0", flexShrink: 0 }}>
      <div style={{ display: "flex", gap: 8, alignItems: "stretch" }}>
        {onFermer && (
          <button data-nr="assistant-fermer" onClick={onFermer} aria-label={tx(lang, "Fermer", "关闭")}
            style={{ width: h, minHeight: h, flexShrink: 0, borderRadius: 999, border: "none", background: "#efe7df", color: "#3a2a22", fontSize: 22, lineHeight: 1, cursor: "pointer", fontFamily: "inherit" }}>×</button>
        )}
        {ASSISTANT_VOIX && (ENREG || Reco) && (
          <button data-nr="assistant-micro" onClick={micro} disabled={attente} aria-label="micro"
            className={ecoute ? "nr-pouls" : undefined}
            style={{ width: etroit ? h : h + 12, minHeight: h, borderRadius: etroit ? "50%" : 12, border: etroit ? "none" : "2px solid #8B0000", boxShadow: etroit ? "0 4px 12px rgba(200,16,46,0.28)" : "none", background: ecoute ? (etroit ? "linear-gradient(135deg, #b80f2a 0%, #ec3b24 100%)" : "#8B0000") : "#fff", color: ecoute ? "#fff" : "#8B0000", opacity: attente ? 0.45 : 1, fontSize: px(26), cursor: "pointer", flexShrink: 0 }}>
            {ecoute ? "■" : attente ? "…" : "🎤"}
          </button>
        )}
        <input data-nr="assistant-texte" ref={champ} autoFocus={focus} value={texte} onChange={e => { setTexte(e.target.value); setChoix(0); }} maxLength={400}
          onKeyDown={touche} autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false}
          placeholder={ecoute ? (ENREG ? T.parlez : T.ecoute) : transcrit ? T.transcrit : etroit ? (ASSISTANT_VOIX ? (tx(lang, "Dictez…", "说或输入…")) : T.saisie) : (ASSISTANT_VOIX ? T.invite : T.saisie)}
          style={{ flex: 1, minWidth: 0, minHeight: h, borderRadius: etroit ? h / 2 : 12, border: etroit ? "none" : "2px solid #c9bfb6", boxShadow: etroit ? "inset 0 0 0 1.5px #d9cdc3" : "none", outlineColor: "#3a2a22", padding: etroit ? "0 16px" : "0 14px", fontSize: px(19), fontFamily: "inherit", background: "#fff", color: "#1c1c1c" }} />
        <button data-nr="assistant-envoyer" onClick={() => envoyer()} disabled={attente || !texte.trim()}
          style={{ minHeight: h, padding: "0 18px", borderRadius: etroit ? h / 2 : 12, border: "none", background: attente || !texte.trim() ? (etroit ? "#d8cfc8" : "#bbb") : (etroit ? "#3a2a22" : "#8B0000"), color: "#fff", fontSize: px(18), fontWeight: 700, fontFamily: "inherit", cursor: "pointer", flexShrink: 0 }}>
          {transcrit ? T.transcrit : attente ? T.cherche : T.ajouter}
        </button>
      </div>
      {propositions.length > 0 && (
        <div data-nr="assistant-suggestions" role="listbox" style={{ marginTop: 8, borderRadius: 12, overflow: "hidden", background: "#fff", boxShadow: "inset 0 0 0 1.5px #ecdcd0" }}>
          {propositions.map((p, i) => {
            const vide = !!epuise?.(p.id);
            return (
              <button key={p.id} data-nr="assistant-suggestion" data-id={p.id} role="option" aria-selected={i === rang} disabled={vide}
                onMouseDown={e => e.preventDefault()} onClick={() => completer(p)}
                style={{ display: "flex", width: "100%", alignItems: "center", gap: 10, padding: "9px 14px", border: "none", borderTop: i ? "1px solid #f3e9e1" : "none", textAlign: "left", cursor: vide ? "default" : "pointer", fontFamily: "inherit", fontSize: px(17), lineHeight: 1.25, color: vide ? "#b5aca5" : "#2a1d17", background: i === rang ? "#f4eee8" : "#fff" }}>
                <span style={{ flex: 1, minWidth: 0, fontWeight: i === rang ? 700 : 500 }}>
                  {sug.qte > 1 ? `${sug.qte} × ` : ""}{p.name}{lang === "zh" && p.zh && !p.menu ? <span style={{ color: "#8a7d74", fontWeight: 400 }}> · {p.zh}</span> : null}
                </span>
                {vide ? <span style={{ fontSize: px(14) }}>{T.epuise}</span> : <span style={{ color: "#5a4a40", fontWeight: 700, whiteSpace: "nowrap" }}>{p.price.toFixed(2)}€</span>}
                {i === rang && !vide && !etroitTactile && <span style={{ fontSize: 11, color: "#8a7d74", border: "1px solid #d9cfc7", borderRadius: 5, padding: "1px 5px" }}>Tab</span>}
              </button>
            );
          })}
        </div>
      )}
      {JOURNAL && journal.length > 0 && (
        <div data-nr="assistant-journal" style={{ marginTop: 6, fontSize: 11, lineHeight: 1.35, color: "#6b625b", fontFamily: "ui-monospace, monospace", wordBreak: "break-word" }}>
          {journal.map(x => <div key={x.no}>#{x.no} {x.t}</div>)}
        </div>
      )}
      {bilan && (
        <div data-nr="assistant-bilan" data-ton={bilan.ton} role="status"
          style={{ marginTop: 8, padding: "10px 14px", borderRadius: 10, fontSize: px(17), lineHeight: 1.4, fontWeight: 600, background: bilan.ton === "ok" ? "#e8f5e9" : bilan.ton === "info" ? "#e8f0fe" : "#fff3cd", color: bilan.ton === "ok" ? "#1b5e20" : bilan.ton === "info" ? "#123a7a" : "#6b4e00", border: `1px solid ${bilan.ton === "ok" ? "#a5d6a7" : bilan.ton === "info" ? "#a9c1ee" : "#e0c36a"}` }}>
          {bilan.lignes.map((l, i) => <div key={i}>{l}</div>)}
        </div>
      )}
    </div>
  );
}

// Assistant flottant : un petit bouton neutre dans un coin, qui ne prend aucune place dans la page.
// Deux facons d'ouvrir la saisie :
//  - comptoir (pas de `fente`) : un panneau au-dessus du bouton ; un second appui (×) le referme ;
//  - telephone (`fente` = un element de l'en-tete fixe) : la saisie s'ancre SOUS LES ONGLETS. L'en-tete grandit et pousse
//    la carte : rien n'est recouvert, et le clavier du telephone ne deplace pas la saisie au milieu de l'ecran.
//    Le bouton flottant disparait tant qu'elle est ouverte ; on referme avec le × de la rangee.
export function AssistantFlottant({ lang, px, onLignes, style, largeur = 400, plats = null, epuise = null, fente }) {
  const [ouvert, setOuvert] = useState(false);
  const ancre = fente !== undefined;
  return (
    <div data-nr="assistant-flottant" style={{ zIndex: 110, display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 8, pointerEvents: "none", ...style }}>
      {ouvert && ancre && fente && createPortal(
        <div data-nr="assistant-panneau" data-ancre="1" style={{ background: "#fbf6f1", borderTop: "1px solid #ecdcd0", paddingBottom: 10 }}>
          <div style={{ maxWidth: 520, margin: "0 auto" }}>
            <BarreAssistant etroit focus lang={lang} px={px} onLignes={onLignes} plats={plats} epuise={epuise} onFermer={() => setOuvert(false)} maxSug={4} />
          </div>
        </div>, fente)}
      {ouvert && !ancre && (
        <div data-nr="assistant-panneau" style={{ pointerEvents: "auto", width: `min(calc(100vw - 24px), ${largeur}px)`, background: "#fffaf5", borderRadius: 18, boxShadow: "0 12px 32px rgba(60,20,10,0.30)", paddingBottom: 12 }}>
          <BarreAssistant etroit focus lang={lang} px={px} onLignes={onLignes} plats={plats} epuise={epuise} />
        </div>
      )}
      {!(ancre && ouvert) && (
        <button data-nr="assistant-bouton" onClick={() => setOuvert(o => !o)} className="nr-press"
          aria-expanded={ouvert} aria-label={tx(lang, "Assistant : taper la commande", "打字点餐助手")}
          style={{ pointerEvents: "auto", minWidth: 46, height: 46, padding: ouvert ? 0 : "0 13px", whiteSpace: "nowrap", borderRadius: 23, cursor: "pointer", fontFamily: "inherit", fontSize: ouvert ? 24 : 15, fontWeight: 800, lineHeight: 1, display: "flex", alignItems: "center", justifyContent: "center", gap: 6,
            color: ouvert ? "#fff" : "#3a2a22", background: ouvert ? "#3a2a22" : "#ffffff", border: ouvert ? "none" : "1.5px solid #d9cdc3", boxShadow: "0 3px 0 rgba(60,30,15,0.12)" }}>
          {ouvert ? "×" : tx(lang, "Assistant", "助手")}
        </button>
      )}
    </div>
  );
}
