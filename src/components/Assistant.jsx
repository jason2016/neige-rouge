import { useEffect, useRef, useState } from "react";
import { ASSISTANT_URL } from "./assistantConfig";

// Assistant de commande (comptoir grand ecran). Absent tant que VITE_ASSISTANT_URL n'est pas defini :
// sans cette variable le composant n'est jamais rendu et aucune requete ne part.
// Il ne cree aucune commande : il remplit le panier, le personnel verifie puis confirme comme d'habitude.

const Reco = typeof window !== "undefined" ? (window.SpeechRecognition || window.webkitSpeechRecognition) : null;

const TX = {
  fr: {
    invite: "Dictez ou tapez la commande…", ajouter: "Ajouter", ecoute: "J'écoute…", cherche: "Je cherche…",
    occupe: "Assistant occupé. Réessayez dans un instant, ou touchez les plats.",
    quota: "Assistant indisponible pour aujourd'hui. Touchez les plats.",
    panne: "Assistant indisponible. Touchez les plats.",
    vite: "Trop de demandes. Attendez une minute.",
    micro: "Micro refusé ou indisponible. Tapez la commande.",
    rien: "Aucun plat reconnu.", ajoutes: (n) => `${n} ajouté${n > 1 ? "s" : ""} au panier`,
    completer: (n) => `${n} à compléter`, epuise: "Épuisé", incompris: "Non reconnu", verifier: "Vérifiez le panier avant de commander.",
  },
  zh: {
    invite: "说出或输入要点的菜…", ajouter: "添加", ecoute: "正在听…", cherche: "正在识别…",
    occupe: "助手正忙，请稍后再试，或直接点菜。",
    quota: "助手今天不可用，请直接点菜。",
    panne: "助手不可用，请直接点菜。",
    vite: "请求太多，请等一分钟。",
    micro: "麦克风不可用，请输入文字。",
    rien: "没有识别到菜品。", ajoutes: (n) => `已加入 ${n} 份`,
    completer: (n) => `${n} 项需要选择`, epuise: "售罄", incompris: "未识别", verifier: "下单前请核对购物车。",
  },
};

// etroit = telephone : invite courte, pour qu'elle ne soit pas coupee dans un champ de ~200 px.
export default function BarreAssistant({ lang, px, onLignes, etroit = false }) {
  const T = TX[lang] || TX.fr;
  const [texte, setTexte] = useState("");
  const [ecoute, setEcoute] = useState(false);
  const [attente, setAttente] = useState(false);
  const [bilan, setBilan] = useState(null);      // { ton: "ok" | "alerte", lignes: [string] }
  const reco = useRef(null);
  useEffect(() => () => { try { reco.current?.abort(); } catch { /* deja arrete */ } }, []);

  const envoyer = async (phrase) => {
    const p = (phrase ?? texte).trim().slice(0, 400);
    if (!p || attente) return;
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

  const micro = () => {
    if (ecoute) { try { reco.current?.stop(); } catch { /* deja arrete */ } return; }
    let r;
    try {
      r = new Reco();
      r.lang = lang === "zh" ? "zh-CN" : "fr-FR";
      r.interimResults = true; r.continuous = false; r.maxAlternatives = 1;
    } catch { return setBilan({ ton: "alerte", lignes: [T.micro] }); }
    let dernier = "", fini = false;
    r.onresult = (e) => {
      dernier = Array.from(e.results).map(x => x[0].transcript).join(" ").trim();
      setTexte(dernier);
      fini = e.results[e.results.length - 1].isFinal;
    };
    r.onerror = (e) => { if (e.error !== "no-speech" && e.error !== "aborted") setBilan({ ton: "alerte", lignes: [T.micro] }); };
    r.onend = () => { setEcoute(false); if (fini && dernier) envoyer(dernier); };
    reco.current = r; setBilan(null); setTexte(""); setEcoute(true);
    try { r.start(); } catch { setEcoute(false); setBilan({ ton: "alerte", lignes: [T.micro] }); }
  };

  const h = Math.max(52, px(52));
  return (
    <div data-nr="assistant" style={{ padding: "12px 16px 0", flexShrink: 0 }}>
      <div style={{ display: "flex", gap: 8, alignItems: "stretch" }}>
        {Reco && (
          <button data-nr="assistant-micro" onClick={micro} disabled={attente} aria-label="micro"
            style={{ width: h + 12, minHeight: h, borderRadius: 12, border: "2px solid #8B0000", background: ecoute ? "#8B0000" : "#fff", color: ecoute ? "#fff" : "#8B0000", fontSize: px(26), cursor: "pointer", flexShrink: 0 }}>
            {ecoute ? "■" : "🎤"}
          </button>
        )}
        <input data-nr="assistant-texte" value={texte} onChange={e => setTexte(e.target.value)} maxLength={400}
          onKeyDown={e => { if (e.key === "Enter") envoyer(); }}
          placeholder={ecoute ? T.ecoute : etroit ? (lang === "zh" ? "说或输入…" : "Dictez…") : T.invite}
          style={{ flex: 1, minWidth: 0, minHeight: h, borderRadius: 12, border: "2px solid #c9bfb6", padding: "0 14px", fontSize: px(19), fontFamily: "inherit", background: "#fff", color: "#1c1c1c" }} />
        <button data-nr="assistant-envoyer" onClick={() => envoyer()} disabled={attente || !texte.trim()}
          style={{ minHeight: h, padding: "0 18px", borderRadius: 12, border: "none", background: attente || !texte.trim() ? "#bbb" : "#8B0000", color: "#fff", fontSize: px(18), fontWeight: 700, fontFamily: "inherit", cursor: "pointer", flexShrink: 0 }}>
          {attente ? T.cherche : T.ajouter}
        </button>
      </div>
      {bilan && (
        <div data-nr="assistant-bilan" data-ton={bilan.ton} role="status"
          style={{ marginTop: 8, padding: "10px 14px", borderRadius: 10, fontSize: px(17), lineHeight: 1.4, fontWeight: 600, background: bilan.ton === "ok" ? "#e8f5e9" : "#fff3cd", color: bilan.ton === "ok" ? "#1b5e20" : "#6b4e00", border: `1px solid ${bilan.ton === "ok" ? "#a5d6a7" : "#e0c36a"}` }}>
          {bilan.lignes.map((l, i) => <div key={i}>{l}</div>)}
        </div>
      )}
    </div>
  );
}
