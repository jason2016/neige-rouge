// Adresse de l'assistant de commande. Vide = fonction absente : rien n'est affiche, aucune requete ne part.
export const ASSISTANT_URL = (import.meta.env.VITE_ASSISTANT_URL || "").replace(/\/+$/, "");
export const ASSISTANT_ACTIF = !!ASSISTANT_URL;
