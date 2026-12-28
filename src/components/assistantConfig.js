// Adresse de l'assistant de commande. Vide = fonction absente : rien n'est affiche, aucune requete ne part.
export const ASSISTANT_URL = (import.meta.env.VITE_ASSISTANT_URL || "").replace(/\/+$/, "");
export const ASSISTANT_ACTIF = !!ASSISTANT_URL;
// Dictee (micro) : retiree le 2026-12-28 apres essai sur telephone reel — trop lente, plats non reconnus.
// Le code reste pour de futurs essais : VITE_ASSISTANT_VOIX=1 au build, ou, sur la page de test seulement,
// ouvrir une fois la page avec ?voix=1 (?voix=0 pour l'eteindre). Sans cela : pas de bouton micro, saisie au clavier seule.
const essaiVoix = () => {
  if (import.meta.env.VITE_RECETTE !== "1" || typeof window === "undefined") return false;
  try {
    const v = new URLSearchParams(window.location.search).get("voix");
    if (v === "1" || v === "0") window.localStorage.setItem("nr_essai_voix", v);
    return window.localStorage.getItem("nr_essai_voix") === "1";
  } catch { return false; }
};
export const ASSISTANT_VOIX = ASSISTANT_ACTIF && (import.meta.env.VITE_ASSISTANT_VOIX === "1" || essaiVoix());
